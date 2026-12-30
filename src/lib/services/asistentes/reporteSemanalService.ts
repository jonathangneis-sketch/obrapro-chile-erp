/**
 * OBRAPRO CHILE — Asistente 03 «Reporte del domingo»: servicio.
 *
 * SERVER-ONLY. Orquesta, sin tocar Firebase directamente (habla con puertos):
 *
 *   fuentes ──▶ armarCifras (código) ──▶ resumen (IA validada o plantilla)
 *            ──▶ documento `borrador` ──▶ persistencia ──▶ (envío, solo si procede)
 *
 * Principios (SPEC-ASISTENTES):
 *  1. El código calcula, la IA redacta: el modelo recibe SOLO el JSON de cifras
 *     ya calculadas y su texto se VALIDA en código (todo número debe existir en
 *     esas cifras); si falla, se descarta y se usa la plantilla determinista.
 *  6. Humano en el circuito: todo nace `borrador`. El correo NO sale solo:
 *       - manual: botón "Enviar" sobre un reporte revisado y con el envío
 *         habilitado en la configuración;
 *       - cron: solo si una persona dejó guardado `envioAutomatico` (más
 *         `envioHabilitado` y destinatarios) — apagado por defecto.
 *  La IA es opcional: sin plan, sin cuota o con el proveedor caído, el reporte se
 *  genera igual con la plantilla (y se registra por qué).
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { generarJSON, esquemaGeminiDesdeZod } from "@/lib/ai/asistentes/gemini";
import type { RetryOptions } from "@/lib/infrastructure/retry";
import { armarMensajeUsuario, construirSistema } from "@/lib/ai/asistentes/seguridad";
import { ErrorAsistente, type MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";
import {
  MAX_CHARS_PUNTO,
  MAX_CHARS_RESUMEN,
  MAX_PUNTOS_ATENCION,
  VERSION_PROMPT_RESUMEN,
  aplicarCambioReporte,
  armarCifras,
  cifrasClave,
  cifrasParaPrompt,
  congelar,
  cronPuedeEnviar,
  decidirEjecucionCron,
  envioManualHabilitado,
  etiquetaSemana,
  extraerNumerosPermitidos,
  fechaHoraChile,
  resumenPlantilla,
  reporteEnviable,
  semanaAnterior,
  semanaDeFecha,
  textoCanonicoCifras,
  validarResumenGenerado,
  verificarIntegridad,
  ErrorReporte,
  type CifrasSemanales,
  type ConfigReporte,
  type DecisionCron,
  type EnvioReporte,
  type MotivoIaNoUsada,
  type PuertoCorreo,
  type PuertoFuentes,
  type PuertoIA,
  type PuertoReportes,
  type ReporteSemanalDoc,
  type ResumenReporte,
  type SemanaReporte,
} from "@/lib/domain/asistentes/reporteSemanal";

export const ASISTENTE_REPORTE_SEMANAL = "reporte-semanal";
export const RUTA_UI_REPORTE = (proyectoId: string) => `/dashboard/proyectos/${proyectoId}/asistentes/reporte-semanal`;

// ── Tiempos de la IA ────────────────────────────────────────────────────────
// Presupuesto (6-dic-2026: `ia_timeout: timeout 25000 ms`). Rutas que generan:
//   - manual `/api/asistentes/reporte-semanal`: maxDuration = 60 s
//   - cron `/api/cron/reporte-semanal`:          maxDuration = 300 s
// Por llamada al modelo se esperan 25 s (un resumen corto responde en pocos
// segundos; subirlo no rescata nada y le quita tiempo al resto). Pero esa
// espera se multiplica: reintento transitorio (x2) y reintento por salida
// inválida (x2) podían sumar >100 s y reventar el maxDuration. Por eso TODO el
// bloque de IA (todos los intentos y modelos) tiene un tope total de 40 s:
// 60 s - 40 s deja 20 s para leer fuentes, armar cifras y guardar. Si se agota,
// el reporte sale igual con la plantilla y las cifras reales.
export const TIMEOUT_IA_LLAMADA_MS = 25_000;
export const TOPE_IA_TOTAL_MS = 40_000;
/** Tiempo para armar cifras, guardar y enviar los correos de UNA obra, sin IA. */
const RESERVA_ARMAR_Y_ENVIAR_MS = 30_000;
/** Lo que puede tardar una obra en el peor caso: IA al tope + armar y enviar. */
export const DURACION_MAX_OBRA_MS = TOPE_IA_TOTAL_MS + RESERVA_ARMAR_Y_ENVIAR_MS;

/**
 * Hasta cuándo el cron puede EMPEZAR obras nuevas: se deja la duración máxima de
 * una obra (hasta 4 corren a la vez) antes del presupuesto total, para que la
 * última en curso termine antes del corte y no se pierda la respuesta ni el aviso.
 * Ej.: maxDuration 300 s -> presupuesto 270 s -> no empieza obras después de 200 s.
 */
export function presupuestoInicioObrasMs(presupuestoCronMs: number): number {
  return Math.max(0, presupuestoCronMs - DURACION_MAX_OBRA_MS);
}

export interface DependenciasReporte {
  fuentes: PuertoFuentes;
  reportes: PuertoReportes;
  correo: PuertoCorreo;
  /** Origen público de la app (para el enlace del correo). */
  appOrigin: string;
  nombreOrganizacion(organizationId: string): Promise<string>;
  /** SHA-256 hex; inyectable para pruebas deterministas. */
  sha256?: (texto: string) => string;
  /** Reintentos ante fallas del proveedor de IA (acotados: una generación manual debe terminar dentro de `maxDuration`). */
  retryIA?: RetryOptions;
}

const sha = (d: DependenciasReporte) => d.sha256 ?? ((t: string) => createHash("sha256").update(t).digest("hex"));

// ── Resumen ─────────────────────────────────────────────────────────────────

const SalidaResumen = z.object({
  resumen: z.string().min(20).max(MAX_CHARS_RESUMEN).describe("Resumen de la semana para el residente de obra: 3 a 5 oraciones. Solo con cifras de los datos."),
  puntosAtencion: z
    .array(z.string().min(3).max(MAX_CHARS_PUNTO))
    .max(MAX_PUNTOS_ATENCION)
    .describe("Hasta 5 frases cortas con lo que el residente debe mirar primero. Solo hechos de los datos."),
});

const INSTRUCCIONES_RESUMEN = [
  "Eres el asistente de reportes semanales de una obra de construcción en Chile. Redactas, para el residente de obra, un resumen breve de la semana (3 a 5 oraciones) a partir de las cifras que el sistema ya calculó.",
  "",
  "REGLAS ESTRICTAS DE ESTE ENCARGO",
  "- Usa EXCLUSIVAMENTE las cifras del bloque DATOS CALCULADOS POR EL SISTEMA. Cada número que escribas (porcentajes, SPI, días, conteos, fechas) debe aparecer tal cual en esos datos. No añadas ningún número que no esté en los datos: no redondees, no sumes, no restes, no estimes, no compares con otras semanas ni con plazos de contrato.",
  "- Escribe los números con dígitos y coma decimal (por ejemplo 42,5 %). No uses números escritos con letras ni expresiones como la mitad, el doble o un par.",
  "- Si un dato es null o aparece en datosFaltantes, dilo con claridad (por ejemplo: no hay Carta Gantt cargada) y no lo reemplaces por una suposición.",
  "- No inventes causas, responsables, compromisos ni recomendaciones que no estén en los datos. No emitas asesoría legal.",
  "- Orden sugerido: avance real frente a programado y SPI; PPC; partidas más atrasadas; terreno e incidencias.",
  "- puntosAtencion: hasta 5 frases cortas, solo hechos de los datos.",
].join("\n");

interface ResultadoResumen {
  resumen: ResumenReporte;
  /** Modelo que redactó el texto GUARDADO (null si es plantilla). */
  modelo: string | null;
}

function resumenBase(cifras: CifrasSemanales, motivo: MotivoIaNoUsada, extra?: { numerosNoVerificados?: string[]; modeloIntentado?: string }): ResumenReporte {
  const p = resumenPlantilla(cifras);
  return { ...p, origen: "plantilla", editado: false, iaNoUsada: { motivo, ...extra } };
}

/** Corta la espera de `trabajo` al llegar a `topeMs` (la promesa abandonada se silencia). */
async function conTopeTotal<T>(trabajo: Promise<T>, topeMs: number): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<never>((_, reject) => {
    temporizador = setTimeout(
      () => reject(new ErrorAsistente("ia_timeout", "El asistente tardó demasiado en responder.", { detalleInterno: `tope total de IA ${topeMs} ms` })),
      topeMs,
    );
  });
  trabajo.catch(() => {});
  try {
    return await Promise.race([trabajo, vencido]);
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

/**
 * Redacta el resumen con IA si hay puerta; valida; si algo falla (incluido agotar
 * el tiempo), plantilla con las cifras reales. Nunca lanza por la IA.
 */
export async function redactarResumen(cifras: CifrasSemanales, ia: PuertoIA | null, retryIA?: RetryOptions, topeIaMs: number = TOPE_IA_TOTAL_MS): Promise<ResultadoResumen> {
  if (!ia) return { resumen: resumenBase(cifras, "no_solicitada"), modelo: null };

  let mes: string;
  try {
    ({ mes } = await ia.consumir());
  } catch (err) {
    const codigo = err instanceof ErrorAsistente ? err.codigo : null;
    const motivo: MotivoIaNoUsada = codigo === "cuota_agotada" ? "cuota_agotada" : codigo === "plan_sin_ia" ? "plan_sin_ia" : "ia_no_disponible";
    if (motivo === "ia_no_disponible") console.error("[reporte-semanal] No se pudo consumir cuota de IA:", err);
    return { resumen: resumenBase(cifras, motivo), modelo: null };
  }

  const paraModelo = cifrasParaPrompt(cifras);
  try {
    const { datos, modelo } = await conTopeTotal(
      generarJSON({
        sistema: construirSistema(INSTRUCCIONES_RESUMEN),
        usuario: armarMensajeUsuario({
          consulta: "Redacta el resumen de la semana y los puntos de atención.",
          datosCalculados: paraModelo,
        }),
        esquemaGemini: esquemaGeminiDesdeZod(SalidaResumen),
        zodSchema: SalidaResumen,
        temperatura: 0.1,
        timeoutMs: TIMEOUT_IA_LLAMADA_MS,
        retry: retryIA ?? { retries: 1, baseDelayMs: 500, maxDelayMs: 2_000 },
      }),
      topeIaMs,
    );
    const generado = {
      texto: datos.resumen.trim(),
      puntosAtencion: datos.puntosAtencion.map((p) => p.trim()).filter(Boolean).slice(0, MAX_PUNTOS_ATENCION),
    };
    // Control en código: todo número del texto debe existir en las cifras entregadas.
    const v = validarResumenGenerado(generado, extraerNumerosPermitidos(paraModelo));
    if (!v.valido) {
      // La llamada se hizo y costó: no se devuelve la cuota. Se deja constancia.
      return {
        resumen: resumenBase(cifras, "numeros_no_verificados", { numerosNoVerificados: v.noVerificados.slice(0, 10), modeloIntentado: modelo }),
        modelo: null,
      };
    }
    return {
      resumen: { ...generado, origen: "ia", editado: false, iaNoUsada: null },
      modelo,
    };
  } catch (err) {
    // El usuario no recibió texto de la IA: se devuelve la cuota (best-effort).
    if (!(err instanceof ErrorAsistente) || err.reembolsaCuota) await ia.devolver(mes);
    if (err instanceof ErrorAsistente && err.detalleInterno) console.error(`[reporte-semanal] ${err.codigo}: ${err.detalleInterno}`);
    else if (!(err instanceof ErrorAsistente)) console.error("[reporte-semanal] Error inesperado al redactar:", err);
    return { resumen: resumenBase(cifras, "ia_no_disponible"), modelo: null };
  }
}

// ── Generación ──────────────────────────────────────────────────────────────

export interface ParametrosGenerar {
  organizationId: string;
  proyectoId: string;
  /** uid de quien pulsa "Generar ahora", o `"cron"`. */
  uid: string;
  origen: "manual" | "cron";
  /** Semana a reportar; por defecto la que contiene "ahora" en Chile. */
  semana?: SemanaReporte;
  ahora?: Date;
  /** Manual: permite reemplazar un reporte existente que no esté emitido. */
  reemplazar?: boolean;
  /** `null` = no usar IA (plantilla directa). */
  ia: PuertoIA | null;
}

export interface ResultadoGenerar {
  doc: ReporteSemanalDoc;
  /** `false` si ya existía (cron: otro proceso o ejecución previa llegó primero). */
  creado: boolean;
  envio?: EnvioReporte;
}

export async function generarReporteSemanal(deps: DependenciasReporte, p: ParametrosGenerar): Promise<ResultadoGenerar> {
  const ahora = p.ahora ?? new Date();
  const semana = p.semana ?? semanaDeFecha(fechaHoraChile(ahora).fecha);
  const clave = semana.clave;

  // 1. ¿Ya existe? (antes de gastar IA)
  const previo = await deps.reportes.leer(p.proyectoId, clave);
  if (previo) {
    if (p.origen === "cron") return { doc: previo, creado: false };
    if (previo.estado === "emitido") {
      throw new ErrorAsistente("solicitud_invalida", `El reporte de la semana ${semana.semana}/${semana.anio} ya está emitido y no se puede regenerar.`);
    }
    if (!p.reemplazar) {
      throw new ErrorAsistente(
        "solicitud_invalida",
        `Ya existe el reporte de la semana ${semana.semana}/${semana.anio}. Si lo generas de nuevo se reemplazan sus cifras y su resumen (incluidas tus ediciones).`,
      );
    }
  }

  // 2. Fuentes y cifras (código)
  const f = await deps.fuentes.leer({ organizationId: p.organizationId, proyectoId: p.proyectoId, semana: { inicio: semana.inicio, fin: semana.fin } });
  if (!f) throw new ErrorAsistente("proyecto_no_encontrado", "Proyecto no encontrado.");

  const anterior = await deps.reportes.leer(p.proyectoId, semanaAnterior(semana).clave);
  const realPrevio =
    anterior && anterior.cifras.indicadores.fuenteReal !== "sin_datos" && anterior.cifras.indicadores.realAcumulado !== null ? anterior.cifras.indicadores.realAcumulado : null;

  const cifras = congelar(
    armarCifras({
      proyecto: { id: p.proyectoId, nombre: f.proyectoNombre },
      semana,
      generadoEn: ahora,
      partidas: f.partidas,
      tareas: f.tareas,
      curvaProgramada: f.curvaProgramada,
      idsProgramadas: f.idsProgramadas,
      semanaLaboral: f.semanaLaboral,
      partes: f.partes,
      tarjetas: f.tarjetas,
      incidencias: f.incidencias,
      realCierreSemanaAnterior: realPrevio,
    }),
  );
  const hash = sha(deps);
  const cifrasHash = hash(textoCanonicoCifras(cifras));

  // 3. Resumen (IA validada o plantilla)
  const { resumen, modelo } = await redactarResumen(cifras, p.ia, deps.retryIA);

  const trazabilidad: MetadatosTrazabilidad = {
    modelo,
    versionPrompt: modelo ? VERSION_PROMPT_RESUMEN : null,
    creadoPor: p.uid,
    creadoEn: ahora.toISOString(),
    entradasHash: hash(`${cifrasHash}|${VERSION_PROMPT_RESUMEN}`),
  };

  const nuevo = (prev: ReporteSemanalDoc | null): ReporteSemanalDoc => {
    if (prev?.estado === "emitido") throw new ErrorAsistente("solicitud_invalida", "El reporte ya fue emitido y no se puede regenerar.");
    // Carrera con otro proceso (p. ej. el cron): nunca se pisa lo que no se confirmó reemplazar.
    if (prev && (p.origen === "cron" || !p.reemplazar)) throw new ErrorAsistente("solicitud_invalida", "El reporte ya existe.");
    return {
      clave,
      proyectoId: p.proyectoId,
      organizationId: p.organizationId,
      semana,
      estado: "borrador",
      origen: p.origen,
      version: (prev?.version ?? 0) + 1,
      cifras,
      cifrasHash,
      resumen,
      trazabilidad,
      envios: prev?.envios ?? [],
      creadoEn: prev?.creadoEn ?? ahora.toISOString(),
      actualizadoEn: ahora.toISOString(),
    };
  };

  // 4. Persistencia
  let doc: ReporteSemanalDoc;
  if (p.origen === "cron") {
    doc = nuevo(null);
    const creado = await deps.reportes.crear(doc);
    if (!creado) {
      // Otro proceso lo creó entre la lectura y la escritura: no se pisa.
      const existente = await deps.reportes.leer(p.proyectoId, clave);
      return { doc: existente ?? doc, creado: false };
    }
  } else {
    doc = await deps.reportes.reemplazar(p.proyectoId, clave, nuevo);
  }

  // 5. Envío automático: solo con activación explícita guardada por una persona.
  let envio: EnvioReporte | undefined;
  if (p.origen === "cron") {
    const config = await deps.reportes.leerConfig(p.proyectoId);
    if (cronPuedeEnviar(config)) {
      const r = await enviarCorreoReporte(deps, { doc, config: config as ConfigReporte, uid: "cron", automatico: true });
      envio = r.envio;
      doc = r.doc;
    }
  }
  return { doc, creado: true, envio };
}

// ── Edición ─────────────────────────────────────────────────────────────────

export async function modificarReporte(
  deps: DependenciasReporte,
  p: { proyectoId: string; clave: string; uid: string; ahora?: Date; cambio: { resumenTexto?: string; puntosAtencion?: string[]; estado?: "borrador" | "revisado" | "emitido" } },
): Promise<ReporteSemanalDoc> {
  const ahora = (p.ahora ?? new Date()).toISOString();
  return deps.reportes.modificar(p.proyectoId, p.clave, (doc) => aplicarCambioReporte(doc, p.cambio, p.uid, ahora));
}

// ── Lectura ─────────────────────────────────────────────────────────────────

export interface ReporteConIntegridad extends ReporteSemanalDoc {
  /** `false` si las cifras guardadas no coinciden con su hash (alteradas fuera del sistema). */
  integridadOk: boolean;
}

export async function leerReporte(deps: DependenciasReporte, proyectoId: string, clave: string): Promise<ReporteConIntegridad | null> {
  const doc = await deps.reportes.leer(proyectoId, clave);
  if (!doc) return null;
  return { ...doc, integridadOk: verificarIntegridad(doc.cifras, doc.cifrasHash, sha(deps)) };
}

// ── Correo ──────────────────────────────────────────────────────────────────

/** Motivos por los que se esperaba texto del asistente y no llegó (no cuenta "no_solicitada" ni "plan_sin_ia": ahí nunca se esperó). */
const MOTIVOS_SIN_RESUMEN_AUTOMATICO: ReadonlySet<MotivoIaNoUsada> = new Set(["ia_no_disponible", "cuota_agotada", "numeros_no_verificados"]);

/** ¿Se intentó el resumen del asistente y se cayó a la plantilla? (un texto editado por una persona ya no es la plantilla). */
export function resumenAutomaticoNoDisponible(r: ResumenReporte): boolean {
  return r.origen === "plantilla" && !r.editado && r.iaNoUsada !== null && MOTIVOS_SIN_RESUMEN_AUTOMATICO.has(r.iaNoUsada.motivo);
}

export async function enviarCorreoReporte(
  deps: DependenciasReporte,
  p: { doc: ReporteSemanalDoc; config: ConfigReporte; uid: string; automatico: boolean; ahora?: Date },
): Promise<{ doc: ReporteSemanalDoc; envio: EnvioReporte }> {
  const { doc, config } = p;
  const ahora = (p.ahora ?? new Date()).toISOString();
  const organizacionNombre = await deps.nombreOrganizacion(doc.organizationId);
  const etiqueta = etiquetaSemana(doc.semana);
  const resultado = await deps.correo.enviar({
    destinatarios: config.destinatarios,
    asunto: `Reporte semanal — ${doc.cifras.proyecto.nombre} — ${etiqueta.split(" · ")[0]}`,
    organizacionNombre,
    obraNombre: doc.cifras.proyecto.nombre,
    semanaEtiqueta: etiqueta,
    texto: doc.resumen.texto,
    puntosAtencion: doc.resumen.puntosAtencion,
    cifras: cifrasClave(doc.cifras),
    enlace: `${deps.appOrigin}${RUTA_UI_REPORTE(doc.proyectoId)}?semana=${doc.clave}`,
    borradorSinRevisar: doc.estado === "borrador",
    conIA: doc.resumen.origen === "ia",
    resumenAutomaticoNoDisponible: resumenAutomaticoNoDisponible(doc.resumen),
  });
  const envio: EnvioReporte = {
    enviadoEn: ahora,
    enviadoPor: p.uid,
    automatico: p.automatico,
    destinatarios: config.destinatarios,
    ok: resultado.ok,
    ...(resultado.ok ? {} : { error: resultado.error ?? "No se pudo enviar el correo." }),
  };
  const guardado = await deps.reportes.modificar(doc.proyectoId, doc.clave, (actual) => {
    const conEnvio: ReporteSemanalDoc = { ...actual, envios: [...actual.envios, envio].slice(-20), actualizadoEn: ahora };
    // Un envío manual exitoso de un reporte revisado lo deja emitido.
    return !p.automatico && resultado.ok && conEnvio.estado === "revisado" ? aplicarCambioReporte(conEnvio, { estado: "emitido" }, p.uid, ahora) : conEnvio;
  });
  return { doc: guardado, envio };
}

/** Envío manual (botón "Enviar"): exige envío habilitado y reporte revisado. */
export async function enviarReporteManual(
  deps: DependenciasReporte,
  p: { proyectoId: string; clave: string; uid: string; ahora?: Date },
): Promise<{ doc: ReporteSemanalDoc; envio: EnvioReporte }> {
  const config = await deps.reportes.leerConfig(p.proyectoId);
  if (!envioManualHabilitado(config)) {
    throw new ErrorReporte("envio_no_habilitado", "El envío por correo no está habilitado para esta obra. Actívalo en la configuración del reporte.");
  }
  const doc = await deps.reportes.leer(p.proyectoId, p.clave);
  if (!doc) throw new ErrorReporte("no_existe", "No existe el reporte de esa semana.");
  if (!reporteEnviable(doc)) throw new ErrorReporte("estado_invalido", "Marca el reporte como revisado antes de enviarlo.");
  return enviarCorreoReporte(deps, { doc, config: config as ConfigReporte, uid: p.uid, automatico: false, ahora: p.ahora });
}

// ── Cron ────────────────────────────────────────────────────────────────────

export interface ObraParaCron {
  organizationId: string;
  proyectoId: string;
  plan: string;
}

export interface PuertoObrasCron {
  listar(): Promise<ObraParaCron[]>;
  /** Puerta de IA con la cuota de la organización (uid `"cron"`). */
  iaPara(o: ObraParaCron): PuertoIA;
}

export interface ResultadoCron {
  ejecutado: boolean;
  motivo: DecisionCron["motivo"];
  semana: string;
  horaLocal: string;
  obras: number;
  generados: number;
  yaExistian: number;
  conIA: number;
  /** Reportes generados con la plantilla porque el resumen del asistente no estuvo disponible (tiempo agotado, caída, cuota…). */
  sinIA: number;
  correosEnviados: number;
  pendientes: number;
  errores: string[];
}

/**
 * Corre una vez por semana (domingo 22:00 UTC; ver vercel.json). La función es
 * quien decide si corresponde: solo actúa si en hora de Chile es domingo y ya
 * son las 18:00 o más. Genera BORRADORES; no envía correo salvo activación
 * explícita guardada por obra (`cronPuedeEnviar`).
 */
export async function ejecutarCronReporteSemanal(
  deps: DependenciasReporte,
  obras: PuertoObrasCron,
  opciones: { ahora?: Date; presupuestoMs?: number; concurrencia?: number } = {},
): Promise<ResultadoCron> {
  const ahora = opciones.ahora ?? new Date();
  const inicio = Date.now();
  const presupuestoMs = opciones.presupuestoMs ?? 240_000;
  const decision = decidirEjecucionCron({ ahora, yaGenerado: false });
  const res: ResultadoCron = {
    ejecutado: false,
    motivo: decision.motivo,
    semana: decision.semana.clave,
    horaLocal: decision.horaLocal,
    obras: 0,
    generados: 0,
    yaExistian: 0,
    conIA: 0,
    sinIA: 0,
    correosEnviados: 0,
    pendientes: 0,
    errores: [],
  };
  if (!decision.ejecutar) return res;
  res.ejecutado = true;

  const lista = await obras.listar();
  res.obras = lista.length;
  const cola = [...lista];
  const concurrencia = Math.max(1, opciones.concurrencia ?? 4);

  const trabajador = async () => {
    for (;;) {
      if (Date.now() - inicio > presupuestoMs) return;
      const o = cola.shift();
      if (!o) return;
      try {
        const existente = await deps.reportes.leer(o.proyectoId, decision.semana.clave);
        // La decisión por obra: misma regla, con el dato de si ya existe.
        const d = decidirEjecucionCron({ ahora, yaGenerado: existente !== null });
        if (!d.ejecutar) {
          res.yaExistian++;
          continue;
        }
        const r = await generarReporteSemanal(deps, {
          organizationId: o.organizationId,
          proyectoId: o.proyectoId,
          uid: "cron",
          origen: "cron",
          semana: decision.semana,
          ahora,
          ia: obras.iaPara(o),
        });
        if (!r.creado) res.yaExistian++;
        else {
          res.generados++;
          if (r.doc.resumen.origen === "ia") res.conIA++;
          else if (resumenAutomaticoNoDisponible(r.doc.resumen)) res.sinIA++;
          if (r.envio?.ok) res.correosEnviados++;
          if (r.envio && !r.envio.ok) res.errores.push(`obra ${o.proyectoId}: el correo no salió (${r.envio.error ?? "error"})`);
        }
      } catch (err) {
        // Un mensaje por obra, sin trazas ni datos de otras organizaciones.
        const msg = err instanceof Error ? err.message.slice(0, 160) : "error desconocido";
        res.errores.push(`obra ${o.proyectoId}: ${msg}`);
        console.error(`[cron/reporte-semanal] obra ${o.proyectoId}:`, err);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrencia }, trabajador));
  res.pendientes = cola.length;
  return res;
}

// ── Errores ─────────────────────────────────────────────────────────────────

/** Traduce los errores del dominio a los homogéneos de los asistentes (mensajes aptos para el usuario). */
export function aErrorAsistente(err: unknown): unknown {
  if (!(err instanceof ErrorReporte)) return err;
  if (err.codigo === "no_existe") return new ErrorAsistente("proyecto_no_encontrado", err.message);
  return new ErrorAsistente("solicitud_invalida", err.message);
}

// ── Lista ───────────────────────────────────────────────────────────────────

export interface ResumenListaReporte {
  clave: string;
  semana: SemanaReporte;
  estado: ReporteSemanalDoc["estado"];
  origen: ReporteSemanalDoc["origen"];
  version: number;
  resumenOrigen: ResumenReporte["origen"];
  actualizadoEn: string;
  indicadores: Pick<CifrasSemanales["indicadores"], "realAcumulado" | "programadoAcumulado" | "spiAcumulado" | "spiSemanal">;
  ppc: number | null;
  /** Generado por el cron y nadie lo ha revisado todavía. */
  nuevoSinRevisar: boolean;
}

export function resumirParaLista(d: ReporteSemanalDoc): ResumenListaReporte {
  const i = d.cifras.indicadores;
  return {
    clave: d.clave,
    semana: d.semana,
    estado: d.estado,
    origen: d.origen,
    version: d.version,
    resumenOrigen: d.resumen.origen,
    actualizadoEn: d.actualizadoEn,
    indicadores: { realAcumulado: i.realAcumulado, programadoAcumulado: i.programadoAcumulado, spiAcumulado: i.spiAcumulado, spiSemanal: i.spiSemanal },
    ppc: d.cifras.ppc.ppc,
    nuevoSinRevisar: d.origen === "cron" && d.estado === "borrador" && !d.resumen.editado,
  };
}
