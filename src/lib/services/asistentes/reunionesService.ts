/**
 * OBRAPRO CHILE — Servicio del Asistente 02 «Secretario de reuniones».
 *
 * Orquesta dominio puro + persistencia + modelo. NO importa Firebase: recibe el
 * repositorio y las fuentes de la obra por inyección (`crearServicioReuniones`),
 * así se prueba con un repositorio en memoria y un LLM simulado. La instancia
 * real se arma en `reunionesServicioReal.ts`.
 *
 * Reglas que este servicio hace cumplir (todas en servidor):
 *  - el PPC se calcula SIEMPRE aquí, desde las tarjetas; el cliente solo envía
 *    qué causa confirma para cada tarjeta incumplida;
 *  - las citas del acta se verifican contra los segmentos guardados, en cada
 *    generación y en cada edición (el cliente no puede declarar `verificada`);
 *  - estados borrador → revisado → emitido; un acta emitida no se edita;
 *  - los compromisos del acta solo pasan a seguimiento (y a la agenda de la
 *    próxima reunión) cuando una persona marca el acta como «revisada»;
 *  - nada se envía por correo sin `confirmado: true`.
 */

import {
  armarMensajeUsuario,
  construirSistema,
  esquemaGeminiDesdeZod,
  generarJSON,
  hashContenido,
  validarTamano,
} from "@/lib/ai/asistentes";
import {
  ErrorAsistente,
  transicionValida,
  type EstadoAsistente,
  type MetadatosTrazabilidad,
} from "@/lib/ai/asistentes/tipos";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  actaDesdeEdicion,
  armarContextoTranscripcion,
  INSTRUCCIONES_ACTA,
  mapearSalidaIA,
  resumenCitasActa,
  reverificarActa,
  SalidaActaIA,
  segmentosAPaginas,
  VERSION_PROMPT_ACTA,
  type ActaEdicion,
} from "@/lib/domain/asistentes/reuniones/acta";
import { fusionarAgenda, generarAgenda } from "@/lib/domain/asistentes/reuniones/agenda";
import {
  compromisosDesdeActa,
  conEstado,
  contarPorEstado,
  marcarCumplido,
  ordenarCompromisos,
  reabrir,
} from "@/lib/domain/asistentes/reuniones/compromisos";
import { redactarCorreoSeguimiento, esCorreoValido, type BorradorCorreo } from "@/lib/domain/asistentes/reuniones/correo";
import type {
  CompromisoCrearEntrada,
  CompromisoEditarEntrada,
  ReunionCrear,
  ReunionEditar,
} from "@/lib/domain/asistentes/reuniones/entradas";
import {
  calcularPpc,
  incumplidas,
  paretoCausas,
  semanaLean,
  semanaPorDefecto,
  validarCausas,
} from "@/lib/domain/asistentes/reuniones/ppc";
import type {
  DetalleReunion,
  ListaReuniones,
  RespuestaActa,
  RespuestaCompromisos,
  RespuestaConfirmarPpc,
  RespuestaPpc,
  ResumenReunion,
} from "@/lib/domain/asistentes/reuniones/respuestas";
import { parsearTranscripcion } from "@/lib/domain/asistentes/reuniones/transcripcion";
import {
  ETIQUETA_TIPO_REUNION,
  type Compromiso,
  type FormatoTranscripcion,
  type ItemAgenda,
  type PpcConfirmado,
  type Reunion,
} from "@/lib/domain/asistentes/reuniones/tipos";
import type { FuentesObra, RepositorioReuniones } from "@/lib/repositories/asistentes/ReunionesAdminRepository";
import type { RestriccionExterna } from "@/lib/domain/asistentes/reuniones/agenda";

export interface DepsReuniones {
  repo: RepositorioReuniones;
  fuentes: FuentesObra;
  /** Restricciones de otras fuentes (p. ej. el lookahead). Opcional. */
  restriccionesExternas?: (ctx: CtxProyecto) => Promise<RestriccionExterna[]>;
  ahora?: () => Date;
  uuid?: () => string;
}

export interface CtxProyecto {
  proyectoId: string;
  organizationId: string;
  uid: string;
}

export interface EntradaTranscripcion {
  texto: string;
  formato?: FormatoTranscripcion;
  nombreArchivo?: string;
}

export interface ResultadoEnvio {
  ok: boolean;
  error?: string;
  messageId?: string;
}
export type EnviadorCorreo = (p: {
  destinatarios: string[];
  asunto: string;
  cuerpo: string;
  /** Nombre de la empresa, para el pie del correo. */
  organizacion: string;
}) => Promise<ResultadoEnvio>;

const noEncontrada = () => new ErrorAsistente("proyecto_no_encontrado", "Reunión no encontrada.");
const invalida = (m: string) => new ErrorAsistente("solicitud_invalida", m);

/** Techo de segmentos guardados: más allá no hay forma útil de citar. */
const MAX_SEGMENTOS = 3000;
/** Tarjetas incumplidas que se le pasan al modelo como opciones de causa. */
const MAX_TARJETAS_AL_MODELO = 60;

export function crearServicioReuniones(deps: DepsReuniones) {
  const { repo, fuentes } = deps;
  const ahora = deps.ahora ?? (() => new Date());
  const uuid = deps.uuid ?? (() => globalThis.crypto.randomUUID());
  const ahoraISO = () => ahora().toISOString();
  const hoyChile = () => fechaISOChile(ahora());

  async function cargar(ctx: CtxProyecto, id: string): Promise<Reunion> {
    const r = await repo.obtenerReunion(ctx.proyectoId, id);
    // Mismo mensaje exista o no: el id no revela nada.
    if (!r || r.organizationId !== ctx.organizationId) throw noEncontrada();
    return r;
  }

  function exigirEditable(r: Reunion, accion: string) {
    if (r.estado === "emitido") throw invalida(`El acta ya fue emitida: no se puede ${accion}.`);
  }

  async function guardar(ctx: CtxProyecto, r: Reunion): Promise<Reunion> {
    const actualizada = { ...r, actualizadoEn: ahoraISO() };
    await repo.guardarReunion(ctx.proyectoId, actualizada);
    return actualizada;
  }

  // ── Agenda ─────────────────────────────────────────────────────────────────

  async function armarAgenda(ctx: CtxProyecto, reunionId: string, fecha: string): Promise<ItemAgenda[]> {
    const [compromisos, tarjetas, tareas, reuniones, externas] = await Promise.all([
      repo.listarCompromisos(ctx.proyectoId),
      fuentes.leerTarjetas(ctx.proyectoId),
      fuentes.leerTareas(ctx.proyectoId),
      repo.listarReuniones(ctx.proyectoId),
      deps.restriccionesExternas ? deps.restriccionesExternas(ctx).catch(() => []) : Promise.resolve([]),
    ]);
    const hoy = hoyChile();
    const previa = reuniones
      .filter((r) => r.id !== reunionId && r.ppc && r.fecha <= fecha)
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn))[0];
    return generarAgenda({
      // Una reunión futura se prepara pensando en cómo estarán las cosas ese día.
      hoyISO: fecha > hoy ? fecha : hoy,
      compromisos,
      tarjetas,
      tareas,
      ppcAnterior: previa?.ppc ?? null,
      restriccionesExternas: externas,
      reunionId,
    });
  }

  // ── Compromisos ligados al acta ────────────────────────────────────────────

  async function sincronizarCompromisos(ctx: CtxProyecto, r: Reunion) {
    if (!r.acta) return;
    const existentes = (await repo.listarCompromisos(ctx.proyectoId)).filter(
      (c) => c.reunionId === r.id && c.origen === "acta",
    );
    const nuevos = compromisosDesdeActa(r.id, r.acta.compromisos, new Map(existentes.map((c) => [c.id, c])), {
      uid: ctx.uid,
      ahoraISO: ahoraISO(),
    });
    const ids = new Set(nuevos.map((c) => c.id));
    // Lo que ya se cumplió no se borra aunque el acta cambie: es un hecho.
    const sobrantes = existentes.filter((c) => !ids.has(c.id) && c.estado === "abierto").map((c) => c.id);
    if (nuevos.length) await repo.guardarCompromisos(ctx.proyectoId, nuevos);
    if (sobrantes.length) await repo.eliminarCompromisos(ctx.proyectoId, sobrantes);
  }

  /** Al volver a borrador, los compromisos del acta dejan de alimentar la agenda (los cumplidos quedan). */
  async function retirarCompromisosAbiertos(ctx: CtxProyecto, reunionId: string) {
    const abiertos = (await repo.listarCompromisos(ctx.proyectoId)).filter(
      (c) => c.reunionId === reunionId && c.origen === "acta" && c.estado === "abierto",
    );
    if (abiertos.length) await repo.eliminarCompromisos(ctx.proyectoId, abiertos.map((c) => c.id));
  }

  // ── Resúmenes ──────────────────────────────────────────────────────────────

  function resumen(r: Reunion, compromisos: Compromiso[], hoy: string): ResumenReunion {
    const propios = compromisos.filter((c) => c.reunionId === r.id).map((c) => conEstado(c, hoy));
    return {
      id: r.id,
      titulo: r.titulo,
      fecha: r.fecha,
      hora: r.hora,
      tipo: r.tipo,
      estado: r.estado,
      asistentes: r.asistentes.length,
      tieneTranscripcion: !!r.transcripcion,
      tieneActa: !!r.acta,
      ppc: r.ppc?.ppc ?? null,
      ppcSemana: r.ppc?.semana.inicio ?? null,
      compromisos: contarPorEstado(propios),
    };
  }

  return {
    // ── Reuniones ────────────────────────────────────────────────────────────

    async listar(ctx: CtxProyecto): Promise<ListaReuniones> {
      const [reuniones, compromisos] = await Promise.all([
        repo.listarReuniones(ctx.proyectoId),
        repo.listarCompromisos(ctx.proyectoId),
      ]);
      const hoy = hoyChile();
      return {
        reuniones: reuniones
          .filter((r) => r.organizationId === ctx.organizationId)
          .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn))
          .map((r) => resumen(r, compromisos, hoy)),
        compromisos: contarPorEstado(compromisos.map((c) => conEstado(c, hoy))),
      };
    },

    async crear(ctx: CtxProyecto, entrada: ReunionCrear): Promise<Reunion> {
      const id = repo.nuevoId(ctx.proyectoId, "reuniones");
      const t = ahoraISO();
      const agenda = await armarAgenda(ctx, id, entrada.fecha);
      const reunion: Reunion = {
        id,
        proyectoId: ctx.proyectoId,
        organizationId: ctx.organizationId,
        titulo: entrada.titulo?.trim() || ETIQUETA_TIPO_REUNION[entrada.tipo],
        fecha: entrada.fecha,
        hora: entrada.hora ?? null,
        lugar: entrada.lugar?.trim() || null,
        tipo: entrada.tipo,
        asistentes: (entrada.asistentes ?? []).map((a) => ({
          nombre: a.nombre,
          ...(a.cargo ? { cargo: a.cargo } : {}),
          ...(a.empresa ? { empresa: a.empresa } : {}),
          ...(a.email ? { email: a.email.toLowerCase() } : {}),
          presente: a.presente,
        })),
        agenda,
        agendaGeneradaEn: t,
        transcripcion: null,
        acta: null,
        ppc: null,
        estado: "borrador",
        trazabilidad: null,
        envios: [],
        creadoPor: ctx.uid,
        creadoEn: t,
        actualizadoEn: t,
        revisadoEn: null,
        emitidoEn: null,
        emitidoPor: null,
      };
      await repo.guardarReunion(ctx.proyectoId, reunion);
      return reunion;
    },

    async detalle(ctx: CtxProyecto, id: string): Promise<DetalleReunion> {
      const reunion = await cargar(ctx, id);
      const [segmentos, compromisos] = await Promise.all([
        repo.obtenerSegmentos(ctx.proyectoId, id),
        repo.listarCompromisos(ctx.proyectoId),
      ]);
      const hoy = hoyChile();
      return {
        reunion,
        segmentos: segmentos ?? [],
        compromisos: ordenarCompromisos(compromisos.filter((c) => c.reunionId === id).map((c) => conEstado(c, hoy))),
      };
    },

    async editar(ctx: CtxProyecto, id: string, cambios: ReunionEditar): Promise<Reunion> {
      const r = await cargar(ctx, id);
      exigirEditable(r, "modificar la reunión");
      const siguiente: Reunion = { ...r };
      if (cambios.titulo !== undefined) siguiente.titulo = cambios.titulo.trim() || ETIQUETA_TIPO_REUNION[cambios.tipo ?? r.tipo];
      if (cambios.fecha !== undefined) siguiente.fecha = cambios.fecha;
      if (cambios.hora !== undefined) siguiente.hora = cambios.hora;
      if (cambios.lugar !== undefined) siguiente.lugar = cambios.lugar?.trim() || null;
      if (cambios.tipo !== undefined) siguiente.tipo = cambios.tipo;
      if (cambios.asistentes !== undefined) {
        siguiente.asistentes = cambios.asistentes.map((a) => ({
          nombre: a.nombre,
          ...(a.cargo ? { cargo: a.cargo } : {}),
          ...(a.empresa ? { empresa: a.empresa } : {}),
          ...(a.email ? { email: a.email.toLowerCase() } : {}),
          presente: a.presente,
        }));
      }
      if (cambios.agendaManual !== undefined) {
        const generados = r.agenda.filter((i) => i.tipo !== "manual");
        const manuales: ItemAgenda[] = cambios.agendaManual.map((m) => ({
          id: m.id && /^manual:[A-Za-z0-9-]{1,40}$/.test(m.id) ? m.id : `manual:${uuid()}`,
          tipo: "manual",
          titulo: m.titulo.trim(),
          detalle: m.detalle?.trim() || null,
          responsable: m.responsable?.trim() || null,
          prioridad: "media",
          fecha: null,
          diasAtraso: null,
          refId: null,
        }));
        siguiente.agenda = [...generados, ...manuales];
      }
      return guardar(ctx, siguiente);
    },

    async eliminar(ctx: CtxProyecto, id: string): Promise<void> {
      const r = await cargar(ctx, id);
      if (r.estado !== "borrador") throw invalida("Solo se puede eliminar una reunión en borrador.");
      await retirarCompromisosAbiertos(ctx, id);
      await repo.eliminarReunion(ctx.proyectoId, id);
    },

    async regenerarAgenda(ctx: CtxProyecto, id: string): Promise<Reunion> {
      const r = await cargar(ctx, id);
      exigirEditable(r, "regenerar la agenda");
      const nueva = await armarAgenda(ctx, id, r.fecha);
      return guardar(ctx, { ...r, agenda: fusionarAgenda(nueva, r.agenda), agendaGeneradaEn: ahoraISO() });
    },

    // ── Transcripción ────────────────────────────────────────────────────────

    async cargarTranscripcion(ctx: CtxProyecto, id: string, entrada: EntradaTranscripcion): Promise<Reunion> {
      const r = await cargar(ctx, id);
      if (r.estado !== "borrador") {
        throw invalida("El acta ya fue revisada: vuelve a borrador para reemplazar la transcripción.");
      }
      const parsed = parsearTranscripcion(entrada.texto, { formato: entrada.formato, nombreArchivo: entrada.nombreArchivo });
      if (parsed.segmentos.length === 0) {
        throw invalida("No se encontró texto en la transcripción. Revisa el archivo o pega el texto directamente.");
      }
      if (parsed.segmentos.length > MAX_SEGMENTOS) {
        throw new ErrorAsistente("entrada_muy_grande", "La transcripción tiene demasiados segmentos. Divídela en partes.");
      }
      // Debe caber en una sola llamada: se rechaza en vez de truncar en silencio.
      validarTamano(armarContextoTranscripcion(parsed.segmentos), undefined, "La transcripción");

      await repo.guardarSegmentos(ctx.proyectoId, id, parsed.segmentos);
      let acta = r.acta;
      // Si ya había acta, sus citas se vuelven a verificar contra el texto nuevo.
      if (acta) acta = reverificarActa(acta, parsed.segmentos);
      return guardar(ctx, {
        ...r,
        acta,
        transcripcion: {
          formato: parsed.formato,
          ...(entrada.nombreArchivo ? { nombreArchivo: entrada.nombreArchivo.slice(0, 200) } : {}),
          segmentos: parsed.segmentos.length,
          caracteres: parsed.caracteres,
          hablantes: parsed.hablantes,
          hash: hashContenido(segmentosAPaginas(parsed.segmentos)),
          cargadaEn: ahoraISO(),
          cargadaPor: ctx.uid,
          advertencias: parsed.advertencias,
        },
      });
    },

    // ── Acta ─────────────────────────────────────────────────────────────────

    /**
     * Genera el acta con el modelo. `consumirCuota` se invoca SOLO si hay que
     * llamar al modelo: con las mismas entradas se devuelve el acta ya generada.
     */
    async generarActa(
      ctx: CtxProyecto,
      id: string,
      opciones: { reemplazar?: boolean; semana?: string; consumirCuota: () => Promise<unknown> },
    ): Promise<RespuestaActa> {
      const r = await cargar(ctx, id);
      if (r.estado !== "borrador") {
        throw invalida("El acta ya fue revisada: vuelve a borrador para generarla de nuevo.");
      }
      const segmentos = await repo.obtenerSegmentos(ctx.proyectoId, id);
      if (!segmentos || segmentos.length === 0 || !r.transcripcion) {
        throw invalida("Primero sube o pega la transcripción de la reunión.");
      }
      if (r.acta?.editadaPorPersona && !opciones.reemplazar) {
        throw invalida("El acta tiene ediciones tuyas. Confirma que quieres reemplazarla para generarla de nuevo.");
      }

      // El código calcula el PPC y entrega al modelo las tarjetas incumplidas:
      // el modelo solo propone una causa para cada una.
      const semana = opciones.semana ? semanaLean(opciones.semana) : semanaPorDefecto(r.fecha);
      const tarjetas = await fuentes.leerTarjetas(ctx.proyectoId);
      const calculo = calcularPpc(tarjetas, semana);
      const pendientes = incumplidas(calculo).slice(0, MAX_TARJETAS_AL_MODELO);

      const entradasHash = hashContenido(
        segmentosAPaginas(segmentos),
        VERSION_PROMPT_ACTA,
        r.fecha,
        pendientes.map((t) => t.id).join(","),
      );
      if (r.acta?.generadaConIA && !r.acta.editadaPorPersona && r.trazabilidad?.entradasHash === entradasHash) {
        return { reunion: r, desdeCache: true };
      }

      const contexto = armarContextoTranscripcion(segmentos);
      validarTamano(contexto, undefined, "La transcripción");
      await opciones.consumirCuota();

      const { datos, modelo } = await generarJSON({
        sistema: construirSistema(INSTRUCCIONES_ACTA),
        usuario: armarMensajeUsuario({
          consulta: "Elabora el acta de esta reunión de obra a partir de la transcripción.",
          datosCalculados: {
            fechaReunion: r.fecha,
            tipoReunion: ETIQUETA_TIPO_REUNION[r.tipo],
            hablantesDetectados: r.transcripcion.hablantes,
            semanaPlanSemanal: { inicio: semana.inicio, fin: semana.fin },
            tarjetasIncumplidasDeLaSemana: pendientes.map((t) => ({
              id: t.id,
              actividad: t.nombre,
              cuadrilla: t.cuadrilla ?? null,
              restriccionesRegistradas: t.restricciones,
            })),
          },
          documentos: [{ etiqueta: "TRANSCRIPCION", texto: contexto }],
        }),
        esquemaGemini: esquemaGeminiDesdeZod(SalidaActaIA),
        zodSchema: SalidaActaIA,
      });

      const acta = mapearSalidaIA(datos, {
        segmentos,
        fechaReunion: r.fecha,
        tarjetasIncumplidas: new Set(pendientes.map((t) => t.id)),
      });
      const trazabilidad: MetadatosTrazabilidad = {
        modelo,
        versionPrompt: VERSION_PROMPT_ACTA,
        creadoPor: ctx.uid,
        creadoEn: ahoraISO(),
        entradasHash,
      };
      const reunion = await guardar(ctx, { ...r, acta, trazabilidad });
      return { reunion, desdeCache: false };
    },

    async guardarActa(ctx: CtxProyecto, id: string, edicion: ActaEdicion): Promise<Reunion> {
      const r = await cargar(ctx, id);
      exigirEditable(r, "editar el acta");
      const segmentos = (await repo.obtenerSegmentos(ctx.proyectoId, id)) ?? [];
      const acta = actaDesdeEdicion(edicion, segmentos, r.acta);
      const eraRevisado = r.estado === "revisado";
      const guardada = await guardar(ctx, { ...r, acta, estado: "borrador", revisadoEn: null });
      // Editar un acta revisada la devuelve a borrador (transición válida) y
      // retira sus compromisos del seguimiento hasta que se vuelva a revisar.
      if (eraRevisado) await retirarCompromisosAbiertos(ctx, id);
      return guardada;
    },

    async cambiarEstado(
      ctx: CtxProyecto,
      id: string,
      destino: EstadoAsistente,
      opciones: { confirmarNoVerificadas?: boolean } = {},
    ): Promise<Reunion> {
      const r = await cargar(ctx, id);
      if (r.estado === destino) return r;
      if (!transicionValida(r.estado, destino)) {
        throw invalida(`No se puede pasar de «${r.estado}» a «${destino}».`);
      }
      if (destino === "revisado") {
        if (!r.acta) throw invalida("No hay acta que revisar: genérala o escríbela primero.");
        const c = resumenCitasActa(r.acta);
        if (c.noVerificadas > 0 && !opciones.confirmarNoVerificadas) {
          throw invalida(
            `El acta tiene ${c.noVerificadas} cita(s) «No verificada(s)». Revísalas, corrígelas o confirma que quieres continuar.`,
          );
        }
        const revisada = await guardar(ctx, { ...r, estado: "revisado", revisadoEn: ahoraISO() });
        await sincronizarCompromisos(ctx, revisada);
        return revisada;
      }
      if (destino === "emitido") {
        const emitida = await guardar(ctx, { ...r, estado: "emitido", emitidoEn: ahoraISO(), emitidoPor: ctx.uid });
        return emitida;
      }
      // revisado → borrador
      const borrador = await guardar(ctx, { ...r, estado: "borrador", revisadoEn: null });
      await retirarCompromisosAbiertos(ctx, id);
      return borrador;
    },

    // ── PPC ──────────────────────────────────────────────────────────────────

    async ppc(ctx: CtxProyecto, id: string, semanaRef?: string): Promise<RespuestaPpc> {
      const r = await cargar(ctx, id);
      const semana = semanaRef ? semanaLean(semanaRef) : (r.ppc?.semana ?? semanaPorDefecto(r.fecha));
      const calculo = calcularPpc(await fuentes.leerTarjetas(ctx.proyectoId), semana);
      return { calculo, confirmado: r.ppc && r.ppc.semana.inicio === semana.inicio ? r.ppc : null };
    },

    async confirmarPpc(
      ctx: CtxProyecto,
      id: string,
      entrada: { semana: string; causas: { tarjetaId: string; causa: string; nota?: string | null; origen?: string }[] },
    ): Promise<RespuestaConfirmarPpc> {
      const r = await cargar(ctx, id);
      exigirEditable(r, "confirmar el PPC");
      const calculo = calcularPpc(await fuentes.leerTarjetas(ctx.proyectoId), semanaLean(entrada.semana));
      const { validas, descartadas } = validarCausas(entrada.causas, calculo);
      const ppc: PpcConfirmado = {
        semana: calculo.semana,
        planificadas: calculo.planificadas,
        cumplidas: calculo.cumplidas,
        ppc: calculo.ppc,
        tarjetas: calculo.tarjetas,
        causas: validas,
        pareto: paretoCausas(validas),
        confirmadoPor: ctx.uid,
        confirmadoEn: ahoraISO(),
      };
      return { reunion: await guardar(ctx, { ...r, ppc }), descartadas };
    },

    // ── Compromisos ──────────────────────────────────────────────────────────

    async listarCompromisos(
      ctx: CtxProyecto,
      filtro: { reunionId?: string; estado?: "abierto" | "cumplido" | "vencido" } = {},
    ): Promise<RespuestaCompromisos> {
      const hoy = hoyChile();
      let lista = (await repo.listarCompromisos(ctx.proyectoId)).map((c) => conEstado(c, hoy));
      if (filtro.reunionId) lista = lista.filter((c) => c.reunionId === filtro.reunionId);
      const resumenEstados = contarPorEstado(lista);
      if (filtro.estado) lista = lista.filter((c) => c.estadoEfectivo === filtro.estado);
      return { compromisos: ordenarCompromisos(lista), resumen: resumenEstados };
    },

    async crearCompromiso(ctx: CtxProyecto, e: CompromisoCrearEntrada) {
      if (e.reunionId) await cargar(ctx, e.reunionId);
      const t = ahoraISO();
      const c: Compromiso = {
        id: repo.nuevoId(ctx.proyectoId, "compromisos"),
        reunionId: e.reunionId ?? null,
        descripcion: e.descripcion.trim(),
        responsable: e.responsable.trim(),
        fechaCompromiso: e.fechaCompromiso ?? null,
        estado: "abierto",
        cumplidoEn: null,
        cumplidoPor: null,
        nota: e.nota?.trim() || null,
        origen: "manual",
        actaItemId: null,
        cita: null,
        creadoPor: ctx.uid,
        creadoEn: t,
        actualizadoEn: t,
      };
      await repo.guardarCompromisos(ctx.proyectoId, [c]);
      return conEstado(c, hoyChile());
    },

    async editarCompromiso(ctx: CtxProyecto, compromisoId: string, e: CompromisoEditarEntrada) {
      const c = await repo.obtenerCompromiso(ctx.proyectoId, compromisoId);
      if (!c) throw new ErrorAsistente("proyecto_no_encontrado", "Compromiso no encontrado.");
      let siguiente: Compromiso = { ...c };
      if (e.descripcion !== undefined) siguiente.descripcion = e.descripcion.trim();
      if (e.responsable !== undefined) siguiente.responsable = e.responsable.trim();
      if (e.fechaCompromiso !== undefined) siguiente.fechaCompromiso = e.fechaCompromiso;
      if (e.nota !== undefined) siguiente.nota = e.nota?.trim() || null;
      siguiente.actualizadoEn = ahoraISO();
      if (e.estado === "cumplido" && c.estado !== "cumplido") siguiente = marcarCumplido(siguiente, ahoraISO(), ctx.uid);
      if (e.estado === "abierto" && c.estado === "cumplido") siguiente = reabrir(siguiente, ahoraISO());
      await repo.guardarCompromisos(ctx.proyectoId, [siguiente]);
      return conEstado(siguiente, hoyChile());
    },

    async eliminarCompromiso(ctx: CtxProyecto, compromisoId: string): Promise<void> {
      const c = await repo.obtenerCompromiso(ctx.proyectoId, compromisoId);
      if (!c) throw new ErrorAsistente("proyecto_no_encontrado", "Compromiso no encontrado.");
      if (c.origen === "acta") {
        throw invalida("Este compromiso viene de un acta: para quitarlo, edita el acta de su reunión.");
      }
      await repo.eliminarCompromisos(ctx.proyectoId, [compromisoId]);
    },

    // ── Correo ───────────────────────────────────────────────────────────────

    async borradorCorreo(ctx: CtxProyecto, id: string, autorNombre?: string): Promise<BorradorCorreo> {
      const r = await cargar(ctx, id);
      if (!r.acta) throw invalida("No hay acta: genera o escribe el acta antes de redactar el correo.");
      const obraNombre = (await fuentes.leerNombreProyecto(ctx.proyectoId)) ?? undefined;
      return redactarCorreoSeguimiento({ reunion: r, acta: r.acta, obraNombre, autorNombre });
    },

    /** Envía SOLO si la persona confirmó (el esquema exige `confirmado: true`) y el acta está revisada. */
    async enviarCorreo(
      ctx: CtxProyecto,
      id: string,
      entrada: { destinatarios: string[]; asunto: string; cuerpo: string; confirmado: true },
      enviar: EnviadorCorreo,
    ): Promise<{ reunion: Reunion; envio: ResultadoEnvio }> {
      if (entrada.confirmado !== true) throw invalida("Falta la confirmación explícita para enviar el correo.");
      const r = await cargar(ctx, id);
      if (!r.acta) throw invalida("No hay acta que enviar.");
      if (r.estado === "borrador") {
        throw invalida("Revisa el acta (estado «revisado») antes de enviar el correo de seguimiento.");
      }
      const destinatarios = [...new Set(entrada.destinatarios.map((d) => d.trim().toLowerCase()))];
      const malos = destinatarios.filter((d) => !esCorreoValido(d));
      if (malos.length > 0) throw invalida(`Correo(s) inválido(s): ${malos.slice(0, 3).join(", ")}.`);
      const org = await fuentes.leerOrganizacion(ctx.organizationId);
      const nombreOrg =
        (typeof org?.razonSocial === "string" && org.razonSocial) || (typeof org?.nombre === "string" && org.nombre) || "ObraPro";
      const envio = await enviar({ destinatarios, asunto: entrada.asunto, cuerpo: entrada.cuerpo, organizacion: nombreOrg });
      if (!envio.ok) return { reunion: r, envio };
      const reunion = await guardar(ctx, {
        ...r,
        envios: [...r.envios, { enviadoPor: ctx.uid, enviadoEn: ahoraISO(), destinatarios, asunto: entrada.asunto }].slice(-20),
      });
      return { reunion, envio };
    },

    // Para el PDF
    async datosParaPdf(ctx: CtxProyecto, id: string) {
      const d = await this.detalle(ctx, id);
      if (!d.reunion.acta) throw invalida("No hay acta para exportar: genera o escribe el acta primero.");
      const obraNombre = await fuentes.leerNombreProyecto(ctx.proyectoId);
      const org = await fuentes.leerOrganizacion(ctx.organizationId);
      return { ...d, obraNombre, org };
    },
  };
}

export type ServicioReuniones = ReturnType<typeof crearServicioReuniones>;
