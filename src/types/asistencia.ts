import type { Timestamp } from "firebase/firestore";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type MetodoMarcaje = "qr_scan" | "capataz" | "manual_supervisor";
export type TipoMarcaje =
  | "entrada"
  | "salida"
  | "inicio_colacion"
  | "fin_colacion";
export type EstadoMarcaje = "valido" | "en_disputa" | "corregido" | "anulado";
export type AccionAuditoria =
  | "creado"
  | "corregido"
  | "anulado"
  | "disputado"
  | "resuelto";
export type RolUsuario = "admin" | "rrhh" | "capataz" | "trabajador";

// ─── Geo ──────────────────────────────────────────────────────────────────────

export interface GeoPoint {
  lat: number;
  lng: number;
  precision: number; // metros de incertidumbre del GPS
}

export interface Geocerca {
  lat: number;
  lng: number;
  radioMetros: number; // default 200m para obras urbanas, 500m para faenas remotas
}

// ─── QR Token ─────────────────────────────────────────────────────────────────

/**
 * Colección: qr_tokens/{token}
 * El doc ID ES el token UUID — permite lookup O(1) sin necesidad de índice.
 * Acceso público de lectura (trabajadores sin auth leen solo su token).
 * Solo RRHH/admin puede crear o desactivar.
 */
export interface QRToken {
  token: string; // UUID v4 — también el doc ID
  organizationId: string;
  proyectoId: string;
  proyectoNombre: string; // denormalizado para la página pública
  activo: boolean;
  geocerca: Geocerca;
  creadoEn: Timestamp;
  creadoPor: string; // uid del admin
}

// ─── Marcaje de Asistencia ────────────────────────────────────────────────────

/**
 * Colección: organizaciones/{orgId}/marcajes_asistencia/{marcajeId}
 *
 * INMUTABILIDAD: Una vez creado, el documento NO se modifica.
 * Cualquier corrección crea un nuevo documento con estado "corregido"
 * y deja el original con estado "anulado". El audit_log registra la trazabilidad.
 *
 * HASH CHAIN: hashPrevio + datos propios → hash SHA-256
 * Cualquier manipulación retroactiva rompe la cadena.
 */
export interface MarcajeAsistencia {
  id: string;
  organizationId: string;
  proyectoId: string;
  trabajadorId: string; // RUT del trabajador
  trabajadorNombre: string; // denormalizado para queries rápidos

  tipo: TipoMarcaje;
  timestamp: Timestamp; // serverTimestamp() — nunca reloj del dispositivo
  fechaISO: string; // "2026-06-27" — para queries por fecha

  metodo: MetodoMarcaje;
  validadoPor: string | null; // uid del capataz si metodo !== "qr_scan"
  validadoPorNombre: string | null;

  geolocalizacion: GeoPoint | null;
  dentroGeocerca: boolean | null; // null si no aplica geocerca (marcaje manual)
  distanciaMetros: number | null; // distancia al centro de la geocerca

  // Chain integrity
  hashPrevio: string; // "GENESIS" para el primer marcaje del sistema
  hash: string; // SHA-256(hashPrevio + trabajadorId + tipo + timestamp + proyectoId)

  estado: EstadoMarcaje;
  motivoManual: string | null; // obligatorio si metodo === "manual_supervisor"
  marcajeCorregidoId: string | null; // ref al marcaje original si este es una corrección
}

// ─── Resumen de Jornada ───────────────────────────────────────────────────────

/**
 * Colección: organizaciones/{orgId}/resumen_jornada/{trabajadorId}_{fechaISO}
 * Calculado client-side al guardar cada marcaje. Id determinístico para upsert.
 */
export interface ResumenJornada {
  id: string; // `${trabajadorId}_${fechaISO}`
  organizationId: string;
  proyectoId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  fecha: string; // "2026-06-27"

  entrada: Timestamp | null;
  salida: Timestamp | null;
  inicioColacion: Timestamp | null;
  finColacion: Timestamp | null;

  horasOrdinarias: number; // max(0, (salida - entrada) - tiempoColacion - atraso)
  horasExtra: number; // max(0, horasOrdinarias - JORNADA_LEGAL)
  minutosAtraso: number;
  minutosColacion: number;

  estadoHorasExtra?: "pendiente" | "aprobado" | "rechazado";
  horasExtraAprobadas?: number;

  estadoJornada: "completa" | "parcial" | "ausente" | "justificada";
  anomalias: string[]; // ["fuera_geocerca", "gap_sospechoso", "marcaje_doble"]
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

/**
 * Colección: organizaciones/{orgId}/audit_log_asistencia/{auditId}
 *
 * SOLO addDoc — NUNCA updateDoc ni deleteDoc.
 * Inmutable por diseño. Firestore rules deben prohibir update/delete.
 * Cada fila es un evento en el tiempo — la historia completa de cada marcaje.
 */
export interface AuditLogAsistencia {
  id: string;
  organizationId: string;
  marcajeId: string;
  accion: AccionAuditoria;
  realizadoPor: string; // uid del usuario
  rolUsuario: RolUsuario;
  timestamp: Timestamp; // serverTimestamp()
  valorAnterior: Record<string, unknown> | null;
  valorNuevo: Record<string, unknown> | null;
  motivo: string; // descripción obligatoria de cada acción
  ipCliente: string | null;
}

// ─── Helpers de UI ────────────────────────────────────────────────────────────

export const TIPO_MARCAJE_LABELS: Record<TipoMarcaje, string> = {
  entrada: "Entrada",
  salida: "Salida",
  inicio_colacion: "Inicio Colación",
  fin_colacion: "Fin Colación",
};

export const METODO_LABELS: Record<MetodoMarcaje, string> = {
  qr_scan: "QR Escaneado",
  capataz: "Marcaje Capataz",
  manual_supervisor: "Manual Supervisor",
};

/**
 * Jornada diaria de REFERENCIA para jornada de lunes a viernes (5 días).
 * Ley 21.561 — 42 h/semana desde el 26-abr-2026.
 *
 * ⚠ ESTA CONSTANTE ASUME 5 DÍAS. En construcción, la semana de 6 días es
 * habitual y el umbral correcto es 42 / 6 = 7 h/día.
 * Para obtener el valor correcto por trabajador usa:
 *   `horasOrdinariasDesdeDistribucion(t.distribucionJornada)` de `@/types/rrhh`.
 */
export const HORAS_JORNADA_DIARIA = 42 / 5; // 8,4 h — solo para jornada L-V

/** Radio por defecto de geocerca en metros */
export const GEOCERCA_RADIO_DEFAULT = 250;
