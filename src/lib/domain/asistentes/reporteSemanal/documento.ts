/**
 * Reporte del domingo — documento persistido, configuración y reglas de edición.
 *
 * Colección (solo servidor, ver DATA_MODEL.md):
 *   proyectos/{proyectoId}/asistente_reportes/{yyyy-Www}   un reporte por semana
 *   proyectos/{proyectoId}/asistente_reportes/_config      configuración de la obra
 *
 * Reglas que viven aquí (puras, con tests):
 *  - Las CIFRAS nunca se editan. Se puede editar el texto del resumen mientras el
 *    reporte no esté emitido; editar un reporte revisado lo devuelve a borrador.
 *  - El envío por correo está APAGADO por defecto y solo lo enciende una persona,
 *    quedando registrado quién y cuándo. El envío automático desde el cron exige
 *    además su propia activación explícita.
 */
import { transicionValida, type EstadoAsistente, type MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";
import { MAX_CHARS_PUNTO, MAX_CHARS_RESUMEN, MAX_PUNTOS_ATENCION } from "./resumen";
import type { CifrasSemanales } from "./tipos";
import type { SemanaReporte } from "./semana";

export const COLECCION_REPORTES = "asistente_reportes";
export const ID_CONFIG = "_config";
export const MAX_DESTINATARIOS = 10;

export type MotivoIaNoUsada =
  | "no_solicitada"
  | "cuota_agotada"
  | "plan_sin_ia"
  | "ia_no_disponible"
  | "numeros_no_verificados";

export interface ResumenReporte {
  texto: string;
  puntosAtencion: string[];
  /** `ia` solo si el texto lo redactó el asistente y pasó la validación de números. */
  origen: "ia" | "plantilla";
  editado: boolean;
  editadoPor?: string;
  editadoEn?: string;
  /** Por qué no se usó la IA (null si se usó). */
  iaNoUsada: { motivo: MotivoIaNoUsada; numerosNoVerificados?: string[]; modeloIntentado?: string } | null;
}

export interface EnvioReporte {
  enviadoEn: string;
  enviadoPor: string;
  automatico: boolean;
  destinatarios: string[];
  ok: boolean;
  error?: string;
}

export interface ReporteSemanalDoc {
  clave: string;
  proyectoId: string;
  organizationId: string;
  semana: SemanaReporte;
  estado: EstadoAsistente;
  origen: "manual" | "cron";
  /** Sube cada vez que se regenera la misma semana. */
  version: number;
  /** Snapshot inmutable. */
  cifras: CifrasSemanales;
  /** SHA-256 del texto canónico de `cifras`. */
  cifrasHash: string;
  resumen: ResumenReporte;
  trazabilidad: MetadatosTrazabilidad;
  revisadoPor?: string;
  revisadoEn?: string;
  emitidoPor?: string;
  emitidoEn?: string;
  envios: EnvioReporte[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface ConfigReporte {
  /** Permite el botón "Enviar" (manual). Apagado por defecto. */
  envioHabilitado: boolean;
  /** Permite que el cron envíe el borrador al terminar de generarlo. Apagado por defecto. */
  envioAutomatico: boolean;
  destinatarios: string[];
  actualizadoPor: string | null;
  actualizadoEn: string | null;
  habilitadoPor: string | null;
  habilitadoEn: string | null;
  automaticoPor: string | null;
  automaticoEn: string | null;
}

export const CONFIG_POR_DEFECTO: ConfigReporte = Object.freeze({
  envioHabilitado: false,
  envioAutomatico: false,
  destinatarios: [],
  actualizadoPor: null,
  actualizadoEn: null,
  habilitadoPor: null,
  habilitadoEn: null,
  automaticoPor: null,
  automaticoEn: null,
}) as ConfigReporte;

export class ErrorReporte extends Error {
  constructor(
    readonly codigo: "solicitud_invalida" | "estado_invalido" | "emitido" | "no_existe" | "envio_no_habilitado",
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorReporte";
  }
}

// ── Destinatarios ───────────────────────────────────────────────────────────

const RE_EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export function esEmailValido(email: string): boolean {
  return email.length <= 254 && RE_EMAIL.test(email) && !/\.\./.test(email);
}

/** Separa válidos (minúsculas, sin duplicados) e inválidos. No acepta saltos de línea dentro de una dirección. */
export function validarDestinatarios(entrada: unknown): { validos: string[]; invalidos: string[] } {
  const lista = Array.isArray(entrada) ? entrada : typeof entrada === "string" ? entrada.split(/[\s,;]+/) : [];
  const validos: string[] = [];
  const invalidos: string[] = [];
  for (const crudo of lista) {
    if (typeof crudo !== "string") continue;
    const e = crudo.trim().toLowerCase();
    if (!e) continue;
    if (esEmailValido(e)) {
      if (!validos.includes(e)) validos.push(e);
    } else invalidos.push(crudo.trim().slice(0, 80));
  }
  return { validos, invalidos };
}

// ── Configuración ───────────────────────────────────────────────────────────

export interface CambioConfig {
  envioHabilitado?: boolean;
  envioAutomatico?: boolean;
  destinatarios?: unknown;
}

/**
 * Aplica un cambio de configuración. Reglas:
 *  - sin destinatarios válidos no puede haber envío habilitado;
 *  - el envío automático requiere envío habilitado;
 *  - al ENCENDER algo se registra quién y cuándo; al apagarlo se limpia.
 */
export function aplicarConfig(previa: ConfigReporte | null, cambio: CambioConfig, uid: string, ahora: string): ConfigReporte {
  const base = previa ?? CONFIG_POR_DEFECTO;
  let destinatarios = base.destinatarios;
  if (cambio.destinatarios !== undefined) {
    const { validos, invalidos } = validarDestinatarios(cambio.destinatarios);
    if (invalidos.length > 0) throw new ErrorReporte("solicitud_invalida", `Estas direcciones no son válidas: ${invalidos.join(", ")}.`);
    if (validos.length > MAX_DESTINATARIOS) throw new ErrorReporte("solicitud_invalida", "Hay demasiados destinatarios para una obra.");
    destinatarios = validos;
  }
  const envioHabilitado = cambio.envioHabilitado ?? base.envioHabilitado;
  const envioAutomatico = cambio.envioAutomatico ?? base.envioAutomatico;
  if (envioHabilitado && destinatarios.length === 0) {
    throw new ErrorReporte("solicitud_invalida", "Para habilitar el envío agrega al menos un destinatario.");
  }
  if (envioAutomatico && !envioHabilitado) {
    throw new ErrorReporte("solicitud_invalida", "El envío automático requiere tener habilitado el envío por correo.");
  }
  return {
    envioHabilitado,
    envioAutomatico,
    destinatarios,
    actualizadoPor: uid,
    actualizadoEn: ahora,
    habilitadoPor: envioHabilitado ? (base.envioHabilitado ? base.habilitadoPor : uid) : null,
    habilitadoEn: envioHabilitado ? (base.envioHabilitado ? base.habilitadoEn : ahora) : null,
    automaticoPor: envioAutomatico ? (base.envioAutomatico ? base.automaticoPor : uid) : null,
    automaticoEn: envioAutomatico ? (base.envioAutomatico ? base.automaticoEn : ahora) : null,
  };
}

/** ¿Puede el cron enviar el borrador por correo al terminar? Solo con activación explícita guardada. */
export function cronPuedeEnviar(config: ConfigReporte | null | undefined): boolean {
  return !!config && config.envioHabilitado === true && config.envioAutomatico === true && config.destinatarios.length > 0 && !!config.automaticoPor;
}

/** ¿Está habilitado el envío manual? */
export function envioManualHabilitado(config: ConfigReporte | null | undefined): boolean {
  return !!config && config.envioHabilitado === true && config.destinatarios.length > 0;
}

// ── Edición del reporte ─────────────────────────────────────────────────────

export interface CambioReporte {
  resumenTexto?: string;
  puntosAtencion?: string[];
  estado?: EstadoAsistente;
}

/**
 * Aplica una edición del usuario sobre un reporte y devuelve el documento nuevo.
 * Nunca toca `cifras`, `cifrasHash` ni `trazabilidad`.
 */
export function aplicarCambioReporte(doc: ReporteSemanalDoc, cambio: CambioReporte, uid: string, ahora: string): ReporteSemanalDoc {
  const edita = cambio.resumenTexto !== undefined || cambio.puntosAtencion !== undefined;
  if (!edita && cambio.estado === undefined) throw new ErrorReporte("solicitud_invalida", "No hay nada que cambiar.");
  if (doc.estado === "emitido") throw new ErrorReporte("emitido", "El reporte ya está emitido y no se puede modificar.");

  let resumen = doc.resumen;
  let estado: EstadoAsistente = doc.estado;
  const extra: Partial<ReporteSemanalDoc> = {};

  if (edita) {
    const texto = cambio.resumenTexto !== undefined ? cambio.resumenTexto.trim() : doc.resumen.texto;
    const puntos = cambio.puntosAtencion !== undefined ? cambio.puntosAtencion.map((p) => p.trim()).filter(Boolean) : doc.resumen.puntosAtencion;
    if (texto.length === 0) throw new ErrorReporte("solicitud_invalida", "El resumen no puede quedar vacío.");
    if (texto.length > MAX_CHARS_RESUMEN) throw new ErrorReporte("solicitud_invalida", `El resumen supera los ${MAX_CHARS_RESUMEN} caracteres.`);
    if (puntos.length > MAX_PUNTOS_ATENCION) throw new ErrorReporte("solicitud_invalida", `Máximo ${MAX_PUNTOS_ATENCION} puntos de atención.`);
    if (puntos.some((p) => p.length > MAX_CHARS_PUNTO)) throw new ErrorReporte("solicitud_invalida", `Cada punto de atención admite hasta ${MAX_CHARS_PUNTO} caracteres.`);
    const cambioReal = texto !== doc.resumen.texto || JSON.stringify(puntos) !== JSON.stringify(doc.resumen.puntosAtencion);
    if (cambioReal) {
      resumen = { ...doc.resumen, texto, puntosAtencion: puntos, editado: true, editadoPor: uid, editadoEn: ahora };
      // Editar un reporte ya revisado invalida la revisión.
      if (doc.estado === "revisado") {
        estado = "borrador";
        extra.revisadoPor = undefined;
        extra.revisadoEn = undefined;
      }
    }
  }

  if (cambio.estado !== undefined && cambio.estado !== estado) {
    if (!transicionValida(estado, cambio.estado)) {
      throw new ErrorReporte("estado_invalido", `No se puede pasar de "${estado}" a "${cambio.estado}".`);
    }
    estado = cambio.estado;
    if (estado === "revisado") {
      extra.revisadoPor = uid;
      extra.revisadoEn = ahora;
    }
    if (estado === "emitido") {
      extra.emitidoPor = uid;
      extra.emitidoEn = ahora;
    }
    if (estado === "borrador") {
      extra.revisadoPor = undefined;
      extra.revisadoEn = undefined;
    }
  }

  const siguiente: ReporteSemanalDoc = { ...doc, ...extra, resumen, estado, actualizadoEn: ahora };
  // Firestore no admite `undefined`: se eliminan las claves vacías.
  for (const k of Object.keys(siguiente) as (keyof ReporteSemanalDoc)[]) if (siguiente[k] === undefined) delete siguiente[k];
  return siguiente;
}

/** Un reporte se puede enviar si fue revisado por una persona (o ya emitido). */
export function reporteEnviable(doc: ReporteSemanalDoc): boolean {
  return doc.estado === "revisado" || doc.estado === "emitido";
}
