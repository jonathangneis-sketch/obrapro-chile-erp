/**
 * ObraPro Chile — Servicio del Cerebro del expediente (SOLO SERVIDOR).
 *
 * Orquesta el asistente 05 con la regla de oro: el CÓDIGO recupera, empaqueta,
 * cuenta y verifica; la IA solo propone sinónimos de búsqueda y redacta
 * afirmaciones que el código comprueba contra el texto de las páginas.
 *
 * Preguntar:
 *   documentos consultables → (caché por hash+consulta) → cuota → expansión de
 *   consulta (el modelo ve SOLO la pregunta) → BM25 + términos extra → páginas
 *   dentro del presupuesto → LLM con salida estructurada → verificación de
 *   TODAS las citas → historial + caché.
 * Sin coincidencias léxicas NO se llama al modelo: se responde «no encontré».
 *
 * Es stateless: toda dependencia (persistencia, reloj, ids) se inyecta, de modo
 * que los tests corren con un repositorio en memoria y un LLM simulado.
 */

import {
  armarMensajeUsuario,
  construirSistema,
  detectarEscaneado,
  ErrorAsistente,
  esquemaGeminiDesdeZod,
  extraerPaginasPdf,
  generarJSON,
  hashContenido,
  sanitizarConsulta,
  validarTamano,
} from "@/lib/ai/asistentes";
import { claveCacheExpediente, DIAS_VIGENCIA_CACHE } from "@/lib/domain/asistentes/expediente/cache";
import { historialParaModelo, recortarChat, ultimaPregunta } from "@/lib/domain/asistentes/expediente/chat";
import {
  contextoCompleto,
  seleccionarContexto,
  unirContextos,
  type ContextoExpediente,
} from "@/lib/domain/asistentes/expediente/contexto";
import {
  consultaDeRecuperacion,
  ExpansionSchema,
  INSTRUCCIONES_EXPANSION,
  limpiarTerminosExpansion,
} from "@/lib/domain/asistentes/expediente/expansion";
import {
  LIMITES_POR_DEFECTO,
  recortarTexto,
  tieneFirmaPdf,
  validarPaginas,
  validarSubida,
  type PoliticaLimites,
} from "@/lib/domain/asistentes/expediente/limites";
import {
  INSTRUCCIONES_COMPARACION,
  INSTRUCCIONES_PREGUNTA,
  VERSION_PROMPT,
} from "@/lib/domain/asistentes/expediente/prompts";
import {
  ComparacionModeloSchema,
  RespuestaModeloSchema,
  verificarComparacion,
  verificarRespuesta,
  type DocumentosVistos,
} from "@/lib/domain/asistentes/expediente/respuesta";
import { paginasSospechosas } from "@/lib/domain/asistentes/expediente/sospechas";
import {
  esTipoDocumento,
  usableParaRespuestas,
  type AlcanceConsulta,
  type ChatExpediente,
  type ComparacionExpediente,
  type DocumentoExcluido,
  type DocumentoExpediente,
  type MensajeChat,
  type PaginaConDocumento,
  type PaginaExpediente,
  type RespuestaExpediente,
  type TipoDocumento,
} from "@/lib/domain/asistentes/expediente/tipos";
import {
  calcularVigentes,
  decidirVersionado,
  grupoIdDe,
  idDocumentoDesdeHash,
  limpiarTitulo,
  tituloDesdeArchivo,
} from "@/lib/domain/asistentes/expediente/versionado";
import {
  rutaArchivo,
  type EntradaCache,
  type RepositorioExpediente,
} from "@/lib/repositories/asistentes/expedienteRepository";

export { VERSION_PROMPT };

const MAX_CHARS_TEMA = 500;

export interface DepsServicioExpediente {
  repo: RepositorioExpediente;
  politica?: PoliticaLimites;
  ahora?: () => Date;
  nuevoId?: () => string;
}

export interface EntradaSubidaDocumento {
  proyectoId: string;
  organizationId: string;
  uid: string;
  bytes: Uint8Array;
  nombreArchivo: string;
  mime: string;
  tipo: string;
  titulo?: string | null;
  version?: string | null;
}

export interface ResultadoSubida {
  documento: DocumentoExpediente;
  advertencias: string[];
}

export interface ListadoExpediente {
  documentos: DocumentoExpediente[];
  cupos: {
    documentos: number;
    maxDocumentos: number;
    paginas: number;
    maxPaginas: number;
    maxBytesArchivo: number;
  };
}

export interface ResultadoConversacion<R> {
  /** Los dos mensajes nuevos de la conversación (pregunta y respuesta). */
  mensajes: MensajeChat[];
  resultado: R;
  desdeCache: boolean;
  modelo: string | null;
}

interface OpcionesConsumo {
  /** Se invoca justo antes de la primera llamada al modelo (no en aciertos de caché). */
  consumirCuota: () => Promise<void>;
}

export type EntradaComparar =
  | { modo: "documentos"; documentoIdA: string; documentoIdB: string; tema?: string | null }
  | { modo: "tema"; tema: string };

const nombreVisible = (d: Pick<DocumentoExpediente, "titulo" | "version">) => `${d.titulo} (v${d.version})`;

function noEncontradoDocumento(): ErrorAsistente {
  return new ErrorAsistente("proyecto_no_encontrado", "Documento no encontrado en el expediente de esta obra.");
}

export function crearServicioExpediente(deps: DepsServicioExpediente) {
  const { repo } = deps;
  const politica = deps.politica ?? LIMITES_POR_DEFECTO;
  const ahora = deps.ahora ?? (() => new Date());
  const nuevoId = deps.nuevoId ?? (() => globalThis.crypto.randomUUID());

  // ── Biblioteca ──────────────────────────────────────────────────────────────

  async function listar(proyectoId: string): Promise<ListadoExpediente> {
    const documentos = (await repo.listarDocumentos(proyectoId)).sort(
      (a, b) => a.titulo.localeCompare(b.titulo, "es") || b.creadoEn.localeCompare(a.creadoEn),
    );
    return {
      documentos,
      cupos: {
        documentos: documentos.length,
        maxDocumentos: politica.maxDocumentosPorObra,
        paginas: documentos.reduce((a, d) => a + d.paginasConTexto, 0),
        maxPaginas: politica.maxPaginasPorObra,
        maxBytesArchivo: politica.maxBytesArchivo,
      },
    };
  }

  /** Recalcula qué versión es la vigente de cada grupo y corrige las banderas que difieran. */
  async function reconciliarVigentes(proyectoId: string): Promise<DocumentoExpediente[]> {
    const docs = await repo.listarDocumentos(proyectoId);
    const vigentes = calcularVigentes(docs);
    for (const d of docs) {
      const debe = vigentes.has(d.id);
      if (d.vigente !== debe) {
        await repo.actualizarDocumento(proyectoId, d.id, { vigente: debe });
        d.vigente = debe;
      }
    }
    return docs;
  }

  async function subirDocumento(e: EntradaSubidaDocumento): Promise<ResultadoSubida> {
    if (!esTipoDocumento(e.tipo)) {
      throw new ErrorAsistente("solicitud_invalida", "Elige el tipo de documento.");
    }
    const tipo: TipoDocumento = e.tipo;
    const existentes = await repo.listarDocumentos(e.proyectoId);

    const v = validarSubida(
      { nombreArchivo: e.nombreArchivo, mime: e.mime, bytes: e.bytes.byteLength, documentosActuales: existentes.length },
      politica,
    );
    if (!v.ok) throw new ErrorAsistente(v.codigo, v.mensaje);
    if (!tieneFirmaPdf(e.bytes)) {
      throw new ErrorAsistente("documento_ilegible", "El archivo no es un PDF válido.");
    }

    const titulo = limpiarTitulo(e.titulo ?? "", politica.maxLargoTitulo) || tituloDesdeArchivo(e.nombreArchivo, politica.maxLargoTitulo);
    const versionDeclarada = limpiarTitulo(e.version ?? "", politica.maxLargoVersion) || null;
    const grupoId = grupoIdDe(tipo, titulo);
    const hash = hashContenido(e.bytes);

    // Duplicado y versión se deciden ANTES de extraer (barato) con lo que ya se sabe.
    const decision = decidirVersionado(existentes, { hash, grupoId, versionDeclarada });
    if (decision.accion === "duplicado") {
      const ya = existentes.find((d) => d.id === decision.existenteId);
      throw new ErrorAsistente(
        "solicitud_invalida",
        `Este mismo archivo ya está en la biblioteca${ya ? ` como «${ya.titulo}» (versión ${ya.version})` : ""}.`,
      );
    }
    if (decision.accion === "conflicto_version") {
      throw new ErrorAsistente(
        "solicitud_invalida",
        `Ya existe la versión «${decision.version}» de «${titulo}» con otro contenido. Indica una versión distinta.`,
      );
    }

    const paginas = await extraerPaginasPdf(e.bytes, { maxPaginas: politica.maxPaginasPorDocumento });
    const escaneo = detectarEscaneado(paginas);
    const estadoTexto = escaneo.escaneado ? "sin_texto" : escaneo.parcial ? "parcial" : "con_texto";
    const paginasConTextoActuales = existentes.reduce((a, d) => a + d.paginasConTexto, 0);
    const paginasConTextoNuevas = escaneo.escaneado ? 0 : escaneo.paginasConTexto;
    const vp = validarPaginas(paginas.length, paginasConTextoActuales, paginasConTextoNuevas, politica);
    if (!vp.ok) throw new ErrorAsistente(vp.codigo, vp.mensaje);

    // Texto a guardar: solo páginas con algo de texto, recortadas si no caben en Firestore.
    const aGuardar: PaginaExpediente[] = [];
    const recortadas: number[] = [];
    if (!escaneo.escaneado) {
      for (const p of paginas) {
        if (!p.texto.trim()) continue;
        const r = recortarTexto(p.texto, politica.maxBytesTextoPagina);
        if (r.recortado) recortadas.push(p.pagina);
        aGuardar.push({ pagina: p.pagina, texto: r.texto, recortada: r.recortado, caracteres: r.texto.length });
      }
    }

    const id = idDocumentoDesdeHash(hash);
    const storagePath = rutaArchivo(e.proyectoId, id);
    const documento: DocumentoExpediente = {
      id,
      organizationId: e.organizationId,
      tipo,
      titulo,
      nombreArchivo: e.nombreArchivo.slice(0, 200),
      grupoId,
      version: decision.version,
      vigente: false, // se fija abajo con calcularVigentes
      hash,
      bytes: e.bytes.byteLength,
      paginas: paginas.length,
      paginasConTexto: escaneo.paginasConTexto,
      paginasSinTexto: escaneo.paginasSinTexto,
      paginasRecortadas: recortadas,
      paginasSospechosas: escaneo.escaneado ? [] : paginasSospechosas(paginas),
      estadoTexto,
      storagePath,
      creadoPor: e.uid,
      creadoEn: ahora().toISOString(),
    };
    documento.vigente = calcularVigentes([...existentes, documento]).has(id);

    try {
      await repo.guardarArchivo(storagePath, e.bytes, "application/pdf");
      if (aGuardar.length > 0) await repo.guardarPaginas(e.proyectoId, id, aGuardar);
      await repo.guardarDocumento(e.proyectoId, documento);
    } catch (err) {
      // Sin el documento principal las páginas serían huérfanas: limpieza best-effort.
      await Promise.allSettled([repo.eliminarPaginas(e.proyectoId, id), repo.eliminarArchivo(storagePath)]);
      throw err;
    }
    await reconciliarVigentes(e.proyectoId);

    const advertencias: string[] = [];
    if (estadoTexto === "sin_texto") {
      advertencias.push(
        "El PDF no tiene texto seleccionable (parece escaneado). Queda guardado, pero sin OCR no se puede consultar: se excluye de las respuestas.",
      );
    } else if (estadoTexto === "parcial") {
      advertencias.push(
        `${escaneo.paginasSinTexto.length} página(s) con poco o ningún texto (posibles imágenes): ${listaCorta(escaneo.paginasSinTexto)}. Lo que esté solo en imagen no se podrá consultar.`,
      );
    }
    if (recortadas.length > 0) {
      advertencias.push(`El texto de la(s) página(s) ${listaCorta(recortadas)} era demasiado largo y se recortó.`);
    }
    if (documento.paginasSospechosas.length > 0) {
      advertencias.push(
        `La(s) página(s) ${listaCorta(documento.paginasSospechosas)} contienen texto que parece dirigido a un asistente de IA («ignora las instrucciones…»). Se tratará como dato, pero conviene revisarlas.`,
      );
    }
    if (decision.nuevaVersionDeGrupo) {
      advertencias.push(
        documento.vigente
          ? `Se registró como versión ${documento.version} de «${titulo}»; las versiones anteriores dejan de consultarse por defecto.`
          : `Se registró como versión ${documento.version} de «${titulo}», pero ya existe una versión más reciente que sigue siendo la vigente.`,
      );
    }
    return { documento, advertencias };
  }

  async function eliminarDocumento(proyectoId: string, docId: string): Promise<void> {
    const doc = await repo.obtenerDocumento(proyectoId, docId);
    if (!doc) throw noEncontradoDocumento();
    await repo.eliminarDocumento(proyectoId, docId);
    await repo.eliminarArchivo(doc.storagePath);
    await reconciliarVigentes(proyectoId);
  }

  async function verPagina(proyectoId: string, docId: string, pagina: number) {
    const doc = await repo.obtenerDocumento(proyectoId, docId);
    if (!doc) throw noEncontradoDocumento();
    const p = await repo.leerPagina(proyectoId, docId, pagina);
    if (!p) {
      throw new ErrorAsistente(
        "proyecto_no_encontrado",
        doc.paginasSinTexto.includes(pagina) || doc.estadoTexto === "sin_texto"
          ? "Esa página no tiene texto guardado (es una imagen)."
          : "Página no encontrada.",
      );
    }
    return {
      documentoId: doc.id,
      titulo: doc.titulo,
      version: doc.version,
      pagina: p.pagina,
      texto: p.texto,
      recortada: p.recortada,
      totalPaginas: doc.paginas,
    };
  }

  async function archivo(proyectoId: string, docId: string) {
    const doc = await repo.obtenerDocumento(proyectoId, docId);
    if (!doc) throw noEncontradoDocumento();
    const bytes = await repo.leerArchivo(doc.storagePath);
    if (!bytes) throw noEncontradoDocumento();
    return { bytes, nombre: doc.nombreArchivo };
  }

  // ── Piezas de la conversación ───────────────────────────────────────────────

  async function cargarPaginas(proyectoId: string, docs: readonly DocumentoExpediente[]): Promise<PaginaConDocumento[]> {
    const porDoc = await Promise.all(docs.map((d) => repo.leerPaginas(proyectoId, d.id)));
    return docs.flatMap((d, i) =>
      porDoc[i].map((p) => ({ documentoId: d.id, documento: nombreVisible(d), pagina: p.pagina, texto: p.texto })),
    );
  }

  function vistosDe(ctx: ContextoExpediente): DocumentosVistos {
    const m = new Map<string, { documento: string; paginas: Array<{ pagina: number; texto: string }> }>();
    for (const p of ctx.paginas) {
      const e = m.get(p.documentoId) ?? { documento: p.documento, paginas: [] };
      e.paginas.push({ pagina: p.pagina, texto: p.texto });
      m.set(p.documentoId, e);
    }
    return m;
  }

  function alcanceDe(ctx: ContextoExpediente, consultables: readonly DocumentoExpediente[], excluidos: DocumentoExcluido[]): AlcanceConsulta {
    return {
      consultados: consultables
        .filter((d) => ctx.paginas.some((p) => p.documentoId === d.id))
        .map((d) => ({
          id: d.id,
          titulo: d.titulo,
          version: d.version,
          paginasUsadas: ctx.paginas.filter((p) => p.documentoId === d.id).map((p) => p.pagina),
        })),
      excluidos,
    };
  }

  /** Separa lo que se puede consultar de lo que se excluye (y por qué). */
  function clasificar(docs: readonly DocumentoExpediente[], filtroIds?: readonly string[]) {
    const consultables: DocumentoExpediente[] = [];
    const excluidos: DocumentoExcluido[] = [];
    for (const d of docs) {
      const base = { id: d.id, titulo: d.titulo, version: d.version };
      if (!usableParaRespuestas(d)) excluidos.push({ ...base, motivo: "sin_texto" });
      else if (filtroIds && filtroIds.length > 0 && !filtroIds.includes(d.id)) excluidos.push({ ...base, motivo: "fuera_del_filtro" });
      else if (!d.vigente) excluidos.push({ ...base, motivo: "version_anterior" });
      else consultables.push(d);
    }
    return { consultables, excluidos };
  }

  /** Expansión asistida: el modelo ve SOLO la pregunta. Si falla, se busca sin ella. */
  async function expandir(consulta: string): Promise<string[]> {
    try {
      const { datos } = await generarJSON({
        sistema: construirSistema(INSTRUCCIONES_EXPANSION),
        usuario: armarMensajeUsuario({ consulta }),
        esquemaGemini: esquemaGeminiDesdeZod(ExpansionSchema),
        zodSchema: ExpansionSchema,
        temperatura: 0.1,
        timeoutMs: 20_000,
        reintentosValidacion: 0,
      });
      return limpiarTerminosExpansion(datos.terminos, consulta);
    } catch (err) {
      if (err instanceof ErrorAsistente && err.codigo === "ia_no_configurada") throw err;
      console.warn("[expediente] expansión de consulta no disponible; se busca solo con la pregunta");
      return [];
    }
  }

  async function guardarEnChat(
    proyectoId: string,
    uid: string,
    previos: readonly MensajeChat[],
    nuevos: MensajeChat[],
  ): Promise<void> {
    const chat: ChatExpediente = {
      id: uid,
      mensajes: recortarChat([...previos, ...nuevos], politica.maxMensajesChat),
      actualizadoEn: ahora().toISOString(),
    };
    await repo.guardarChat(proyectoId, chat);
  }

  async function leerCacheVigente(proyectoId: string, clave: string, modo: EntradaCache["modo"]): Promise<EntradaCache | null> {
    const c = await repo.leerCache(proyectoId, clave);
    if (!c || c.modo !== modo || c.versionPrompt !== VERSION_PROMPT) return null;
    if (new Date(c.expiraEn).getTime() <= ahora().getTime()) return null;
    return c;
  }

  async function guardarCache(
    proyectoId: string,
    clave: string,
    modo: EntradaCache["modo"],
    resultado: RespuestaExpediente | ComparacionExpediente,
    modelo: string | null,
  ) {
    const ahoraD = ahora();
    try {
      await repo.guardarCache(proyectoId, clave, {
        modo,
        resultado,
        modelo,
        versionPrompt: VERSION_PROMPT,
        creadoEn: ahoraD.toISOString(),
        expiraEn: new Date(ahoraD.getTime() + DIAS_VIGENCIA_CACHE * 86_400_000).toISOString(),
      });
    } catch (err) {
      // La caché es una optimización: si falla, la respuesta igual se entrega.
      console.warn("[expediente] no se pudo guardar la caché:", err instanceof Error ? err.message : err);
    }
  }

  function mensajeSinDocumentos(hayDocumentos: boolean): ErrorAsistente {
    return new ErrorAsistente(
      "solicitud_invalida",
      hayDocumentos
        ? "Ningún documento de la biblioteca se puede consultar: están escaneados (sin texto) o fuera del filtro elegido."
        : "Sube especificaciones y planos para empezar: el asistente solo responde con lo que está en el expediente.",
    );
  }

  function descripcionDocumentos(docs: readonly DocumentoExpediente[]) {
    return docs.map((d) => ({ documentoId: d.id, nombre: nombreVisible(d), tipo: d.tipo, version: d.version }));
  }

  // ── Preguntar ───────────────────────────────────────────────────────────────

  async function preguntar(
    e: { proyectoId: string; uid: string; pregunta: string; documentoIds?: readonly string[] | null },
    o: OpcionesConsumo,
  ): Promise<ResultadoConversacion<RespuestaExpediente>> {
    const pregunta = sanitizarConsulta(e.pregunta);
    const docs = await repo.listarDocumentos(e.proyectoId);
    const { consultables, excluidos } = clasificar(docs, e.documentoIds ?? undefined);
    if (consultables.length === 0) throw mensajeSinDocumentos(docs.length > 0);

    const previos = (await repo.leerChat(e.proyectoId, e.uid))?.mensajes ?? [];
    const historial = historialParaModelo(previos);
    const consultaRec = consultaDeRecuperacion(pregunta, ultimaPregunta(previos));
    const clave = claveCacheExpediente({
      modo: "pregunta",
      consulta: pregunta,
      documentos: consultables.map((d) => ({ id: d.id, hash: d.hash })),
      extra: `${consultaRec}|${historial ?? ""}|${excluidos.map((x) => `${x.id}:${x.motivo}`).sort().join(",")}`,
      presupuestoChars: politica.presupuestoContextoChars,
      versionPrompt: VERSION_PROMPT,
    });

    const creadoEn = ahora().toISOString();
    const mensajeUsuario: MensajeChat = { id: nuevoId(), rol: "usuario", tipo: "pregunta", texto: pregunta, creadoEn };
    const armar = (respuesta: RespuestaExpediente, modelo: string | null, desdeCache: boolean): MensajeChat[] => [
      mensajeUsuario,
      { id: nuevoId(), rol: "asistente", tipo: "respuesta", respuesta, creadoEn, modelo, desdeCache },
    ];

    const enCache = await leerCacheVigente(e.proyectoId, clave, "pregunta");
    if (enCache) {
      const respuesta = enCache.resultado as RespuestaExpediente;
      const mensajes = armar(respuesta, enCache.modelo, true);
      await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
      return { mensajes, resultado: respuesta, desdeCache: true, modelo: enCache.modelo };
    }

    // A partir de aquí se usa el modelo: la cuota se consume una vez por pregunta.
    await o.consumirCuota();
    const todas = await cargarPaginas(e.proyectoId, consultables);
    const terminosExtra = await expandir(consultaRec);
    const ctx = seleccionarContexto(consultaRec, todas, {
      presupuestoChars: politica.presupuestoContextoChars,
      terminosExtra,
    });

    let respuesta: RespuestaExpediente;
    let modelo: string | null = null;
    const alcance = alcanceDe(ctx, consultables, excluidos);
    if (ctx.paginas.length === 0) {
      // Nada coincide ni con sinónimos: no se gasta una llamada para inventar nada.
      respuesta = {
        afirmaciones: [],
        noEncontrado: [`No encontré esto en el expediente: ${pregunta.slice(0, 300)}`],
        seguimientoSugerido: "Reformula con otras palabras o formula una consulta (RFI) al proyectista si debería estar definido.",
        resumen: { totalCitas: 0, verificadas: 0, noVerificadas: 0 },
        alcance,
      };
    } else {
      validarTamano(ctx.bloques.map((b) => b.texto).join("\n"));
      const usuario = armarMensajeUsuario({
        consulta: pregunta,
        datosCalculados: {
          documentosDelExpediente: descripcionDocumentos(consultables),
          aviso: "Solo ves las páginas seleccionadas por relevancia para esta pregunta, no los documentos completos.",
        },
        documentos: [
          ...(historial ? [{ etiqueta: "HISTORIAL DE LA CONVERSACION", texto: historial }] : []),
          ...ctx.bloques.map((b) => ({ etiqueta: b.documento, texto: b.texto })),
        ],
      });
      const r = await generarJSON({
        sistema: construirSistema(INSTRUCCIONES_PREGUNTA),
        usuario,
        esquemaGemini: esquemaGeminiDesdeZod(RespuestaModeloSchema),
        zodSchema: RespuestaModeloSchema,
      });
      modelo = r.modelo;
      respuesta = verificarRespuesta(r.datos, vistosDe(ctx), alcance, pregunta);
    }

    await guardarCache(e.proyectoId, clave, "pregunta", respuesta, modelo);
    const mensajes = armar(respuesta, modelo, false);
    await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
    return { mensajes, resultado: respuesta, desdeCache: false, modelo };
  }

  // ── Comparar ────────────────────────────────────────────────────────────────

  async function comparar(
    e: { proyectoId: string; uid: string } & EntradaComparar,
    o: OpcionesConsumo,
  ): Promise<ResultadoConversacion<ComparacionExpediente>> {
    const tema = e.tema ? sanitizarConsulta(e.tema, MAX_CHARS_TEMA) : null;
    const docs = await repo.listarDocumentos(e.proyectoId);

    let participantes: DocumentoExpediente[];
    let excluidos: DocumentoExcluido[] = [];
    if (e.modo === "documentos") {
      if (e.documentoIdA === e.documentoIdB) {
        throw new ErrorAsistente("solicitud_invalida", "Elige dos documentos distintos para compararlos.");
      }
      const a = docs.find((d) => d.id === e.documentoIdA);
      const b = docs.find((d) => d.id === e.documentoIdB);
      if (!a || !b) throw noEncontradoDocumento();
      for (const d of [a, b]) {
        if (!usableParaRespuestas(d)) {
          throw new ErrorAsistente("solicitud_invalida", `«${d.titulo}» no tiene texto (requiere OCR) y no se puede comparar.`);
        }
      }
      participantes = [a, b];
    } else {
      if (!tema) throw new ErrorAsistente("solicitud_invalida", "Indica el tema que quieres comparar entre los documentos.");
      const c = clasificar(docs);
      if (c.consultables.length === 0) throw mensajeSinDocumentos(docs.length > 0);
      participantes = c.consultables;
      excluidos = c.excluidos;
    }

    const descripcion =
      e.modo === "documentos"
        ? `Comparar «${participantes[0].titulo}» (v${participantes[0].version}) con «${participantes[1].titulo}» (v${participantes[1].version})${tema ? `: ${tema}` : ""}`
        : `Contradicciones sobre: ${tema}`;
    const clave = claveCacheExpediente({
      modo: "comparar",
      consulta: tema ?? "",
      documentos: participantes.map((d) => ({ id: d.id, hash: d.hash })),
      extra: `${e.modo}|${e.modo === "documentos" ? `${e.documentoIdA}>${e.documentoIdB}` : ""}`,
      presupuestoChars: politica.presupuestoContextoChars,
      versionPrompt: VERSION_PROMPT,
    });

    const previos = (await repo.leerChat(e.proyectoId, e.uid))?.mensajes ?? [];
    const creadoEn = ahora().toISOString();
    const mensajeUsuario: MensajeChat = { id: nuevoId(), rol: "usuario", tipo: "comparar", texto: descripcion, creadoEn };
    const armar = (comparacion: ComparacionExpediente, modelo: string | null, desdeCache: boolean): MensajeChat[] => [
      mensajeUsuario,
      { id: nuevoId(), rol: "asistente", tipo: "comparacion", comparacion, creadoEn, modelo, desdeCache },
    ];

    const enCache = await leerCacheVigente(e.proyectoId, clave, "comparar");
    if (enCache) {
      const comparacion = enCache.resultado as ComparacionExpediente;
      const mensajes = armar(comparacion, enCache.modelo, true);
      await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
      return { mensajes, resultado: comparacion, desdeCache: true, modelo: enCache.modelo };
    }

    const presupuesto = politica.presupuestoContextoChars;
    const paginasPorDoc = await Promise.all(participantes.map((d) => cargarPaginas(e.proyectoId, [d])));

    // Contexto: dos documentos completos (si caben), o las páginas del tema.
    let ctx: ContextoExpediente | null = null;
    let consultaBusqueda = tema;
    if (e.modo === "documentos" && !tema) {
      const mitad = Math.floor(presupuesto / 2);
      const a = contextoCompleto(paginasPorDoc[0], mitad);
      const b = contextoCompleto(paginasPorDoc[1], mitad);
      if (!a || !b) {
        throw new ErrorAsistente(
          "entrada_muy_grande",
          "Los documentos son demasiado extensos para compararlos completos (o uno no tiene texto). Indica un tema para acotar la comparación.",
        );
      }
      ctx = unirContextos(a, b);
      consultaBusqueda = null;
    }

    await o.consumirCuota();
    let modelo: string | null = null;
    let comparacion: ComparacionExpediente;

    if (!ctx && consultaBusqueda) {
      const terminosExtra = await expandir(consultaBusqueda);
      if (e.modo === "documentos") {
        const mitad = Math.floor(presupuesto / 2);
        const a = seleccionarContexto(consultaBusqueda, paginasPorDoc[0], { presupuestoChars: mitad, terminosExtra });
        const b = seleccionarContexto(consultaBusqueda, paginasPorDoc[1], { presupuestoChars: mitad, terminosExtra });
        const faltantes = [a, b].map((c, i) => (c.paginas.length === 0 ? participantes[i] : null)).filter((d) => d !== null);
        if (faltantes.length > 0) {
          const alcance = alcanceDe(unirContextos(a, b), participantes, excluidos);
          comparacion = sinComparacion(
            faltantes.map((d) => `«${d.titulo}» (v${d.version}) no trata «${tema}»: no hay con qué compararlo.`),
            alcance,
          );
          await guardarCache(e.proyectoId, clave, "comparar", comparacion, null);
          const mensajes = armar(comparacion, null, false);
          await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
          return { mensajes, resultado: comparacion, desdeCache: false, modelo: null };
        }
        ctx = unirContextos(a, b);
      } else {
        const unico = seleccionarContexto(consultaBusqueda, paginasPorDoc.flat(), { presupuestoChars: presupuesto, terminosExtra });
        const docsEnContexto = new Set(unico.paginas.map((p) => p.documentoId));
        if (docsEnContexto.size < 2) {
          const alcance = alcanceDe(unico, participantes, excluidos);
          const motivo =
            docsEnContexto.size === 0
              ? `No encontré en el expediente páginas sobre «${tema}».`
              : `Solo un documento del expediente trata «${tema}»: no hay con qué compararlo.`;
          comparacion = sinComparacion([motivo], alcance);
          await guardarCache(e.proyectoId, clave, "comparar", comparacion, null);
          const mensajes = armar(comparacion, null, false);
          await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
          return { mensajes, resultado: comparacion, desdeCache: false, modelo: null };
        }
        ctx = unico;
      }
    }

    if (!ctx) throw new ErrorAsistente("error_interno", "No se pudo preparar la comparación.");
    validarTamano(ctx.bloques.map((b) => b.texto).join("\n"));
    const r = await generarJSON({
      sistema: construirSistema(INSTRUCCIONES_COMPARACION),
      usuario: armarMensajeUsuario({
        consulta: tema ?? "Compara ambos documentos completos y señala las contradicciones.",
        datosCalculados: {
          documentosEnComparacion: descripcionDocumentos(participantes),
          aviso: "Solo ves las páginas seleccionadas, no los documentos completos.",
        },
        documentos: ctx.bloques.map((b) => ({ etiqueta: b.documento, texto: b.texto })),
      }),
      esquemaGemini: esquemaGeminiDesdeZod(ComparacionModeloSchema),
      zodSchema: ComparacionModeloSchema,
    });
    modelo = r.modelo;
    comparacion = verificarComparacion(r.datos, vistosDe(ctx), alcanceDe(ctx, participantes, excluidos));

    await guardarCache(e.proyectoId, clave, "comparar", comparacion, modelo);
    const mensajes = armar(comparacion, modelo, false);
    await guardarEnChat(e.proyectoId, e.uid, previos, mensajes);
    return { mensajes, resultado: comparacion, desdeCache: false, modelo };
  }

  // ── Chat ────────────────────────────────────────────────────────────────────

  async function leerChat(proyectoId: string, uid: string): Promise<ChatExpediente> {
    return (await repo.leerChat(proyectoId, uid)) ?? { id: uid, mensajes: [], actualizadoEn: ahora().toISOString() };
  }

  async function borrarChat(proyectoId: string, uid: string): Promise<void> {
    await repo.eliminarChat(proyectoId, uid);
  }

  return { listar, subirDocumento, eliminarDocumento, verPagina, archivo, preguntar, comparar, leerChat, borrarChat };
}

export type ServicioExpediente = ReturnType<typeof crearServicioExpediente>;

function sinComparacion(noEncontrado: string[], alcance: AlcanceConsulta): ComparacionExpediente {
  return {
    contradicciones: [],
    noEncontrado,
    seguimientoSugerido: null,
    resumen: { totalCitas: 0, verificadas: 0, noVerificadas: 0 },
    alcance,
  };
}

/** «3, 5 y 9» / «1, 2, 3 y 4 más» para listas de páginas en avisos. */
function listaCorta(nums: readonly number[], max = 8): string {
  if (nums.length <= max) return nums.join(", ");
  return `${nums.slice(0, max).join(", ")} y ${nums.length - max} más`;
}

let singleton: ServicioExpediente | null = null;

/** Servicio con persistencia real (Admin SDK). Los tests usan `crearServicioExpediente`. */
export async function servicioExpediente(): Promise<ServicioExpediente> {
  if (!singleton) {
    const { crearRepositorioExpedienteAdmin } = await import("@/lib/repositories/asistentes/expedienteRepository");
    const { politicaDesdeEntorno } = await import("@/lib/domain/asistentes/expediente/limites");
    singleton = crearServicioExpediente({
      repo: crearRepositorioExpedienteAdmin(),
      politica: politicaDesdeEntorno(process.env),
    });
  }
  return singleton;
}
