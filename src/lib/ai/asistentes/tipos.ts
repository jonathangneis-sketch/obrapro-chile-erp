/**
 * ObraPro Chile — Asistentes de obra: tipos compartidos.
 *
 * Todo lo que cruza más de un módulo de `src/lib/ai/asistentes/` (y todo lo
 * que los 5 asistentes persisten) vive aquí, para que ninguno redefina su
 * propia versión del estado, de la trazabilidad o del error homogéneo.
 */

/** Página de un documento: `pagina` empieza en 1. */
export interface PaginaTexto {
  pagina: number;
  texto: string;
}

/**
 * Ciclo de vida de TODO resultado generado por un asistente (principio 6):
 * la IA produce un `borrador`; una persona lo revisa y edita (`revisado`) y,
 * solo si lo aprueba, queda `emitido`. Nada se envía solo.
 */
export const ESTADOS_ASISTENTE = ["borrador", "revisado", "emitido"] as const;
export type EstadoAsistente = (typeof ESTADOS_ASISTENTE)[number];

/** Transiciones válidas: solo hacia adelante, y se puede volver a `borrador` al editar. */
const TRANSICIONES: Record<EstadoAsistente, readonly EstadoAsistente[]> = {
  borrador: ["revisado"],
  revisado: ["borrador", "emitido"],
  emitido: [],
};

export function transicionValida(
  desde: EstadoAsistente,
  hacia: EstadoAsistente,
): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/**
 * Metadatos de trazabilidad que cada resultado persiste (principio 9).
 * Cuando el resultado NO vino de un LLM (p. ej. un cálculo determinista),
 * `modelo` y `versionPrompt` van como `null`.
 */
export interface MetadatosTrazabilidad {
  modelo: string | null;
  versionPrompt: string | null;
  /** uid de quien pulsó "generar". */
  creadoPor: string;
  /** ISO 8601 (UTC). */
  creadoEn: string;
  /** SHA-256 hex del contenido de entrada + versión del prompt (clave de caché). */
  entradasHash: string;
}

/** Aviso obligatorio en todo informe/pantalla con salida de IA (principio 6). */
export const AVISO_IA =
  "Generado con ayuda de IA; verifique cada cita antes de firmar. " +
  "No constituye asesoría legal.";

/** Códigos de error homogéneos de los asistentes. */
export type CodigoErrorAsistente =
  | "no_autenticado"
  | "sin_permiso"
  | "solo_lectura"
  | "proyecto_no_encontrado"
  | "solicitud_invalida"
  | "plan_sin_ia"
  | "modulo_no_incluido"
  | "cuota_agotada"
  | "demasiadas_solicitudes"
  | "entrada_muy_grande"
  | "documento_ilegible"
  | "documento_escaneado"
  | "ia_no_configurada"
  | "ia_timeout"
  | "ia_no_disponible"
  | "salida_invalida"
  | "error_interno";

const STATUS_POR_CODIGO: Record<CodigoErrorAsistente, number> = {
  no_autenticado: 401,
  sin_permiso: 403,
  solo_lectura: 403,
  proyecto_no_encontrado: 404,
  solicitud_invalida: 400,
  plan_sin_ia: 402,
  modulo_no_incluido: 402,
  cuota_agotada: 429,
  demasiadas_solicitudes: 429,
  entrada_muy_grande: 413,
  documento_ilegible: 422,
  documento_escaneado: 422,
  ia_no_configurada: 503,
  ia_timeout: 504,
  ia_no_disponible: 502,
  salida_invalida: 502,
  error_interno: 500,
};

/** Códigos en que el usuario NO recibió nada útil, así que la cuota se devuelve. */
const CODIGOS_REEMBOLSABLES: ReadonlySet<CodigoErrorAsistente> = new Set([
  "ia_timeout",
  "ia_no_disponible",
  "salida_invalida",
  "ia_no_configurada",
]);

/**
 * Error con mensaje APTO PARA EL USUARIO (en español, sin detalles internos).
 * `detalleInterno` se loguea en servidor y jamás viaja al cliente.
 */
export class ErrorAsistente extends Error {
  readonly codigo: CodigoErrorAsistente;
  readonly status: number;
  readonly detalleInterno?: string;
  /** Segundos de espera sugeridos (429). */
  readonly reintentarEnSeg?: number;

  constructor(
    codigo: CodigoErrorAsistente,
    mensajeUsuario: string,
    opciones: { detalleInterno?: string; reintentarEnSeg?: number } = {},
  ) {
    super(mensajeUsuario);
    this.name = "ErrorAsistente";
    this.codigo = codigo;
    this.status = STATUS_POR_CODIGO[codigo];
    this.detalleInterno = opciones.detalleInterno;
    this.reintentarEnSeg = opciones.reintentarEnSeg;
  }

  /** ¿Conviene devolver la cuota consumida por esta solicitud? */
  get reembolsaCuota(): boolean {
    return CODIGOS_REEMBOLSABLES.has(this.codigo);
  }
}

/** Cuerpo JSON de toda respuesta de error de los asistentes. */
export interface RespuestaError {
  error: string;
  codigo: CodigoErrorAsistente;
}
