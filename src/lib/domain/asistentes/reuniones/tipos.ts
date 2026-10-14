/**
 * ObraPro Chile — Asistente 02 «Secretario de reuniones»: tipos de dominio.
 *
 * Módulo PURO (sin Firebase, sin red): lo importan tanto el servidor como los
 * componentes de cliente. Las fechas de calendario viajan como `YYYY-MM-DD`
 * (hora de Chile) y las marcas de tiempo de auditoría como ISO 8601.
 */

import type { EstadoAsistente, MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";

// ── Reunión ──────────────────────────────────────────────────────────────────

export const TIPOS_REUNION = ["coordinacion_semanal", "cliente", "subcontratistas"] as const;
export type TipoReunion = (typeof TIPOS_REUNION)[number];

export const ETIQUETA_TIPO_REUNION: Record<TipoReunion, string> = {
  coordinacion_semanal: "Coordinación semanal",
  cliente: "Reunión con el cliente",
  subcontratistas: "Subcontratistas",
};

export interface Asistente {
  nombre: string;
  cargo?: string;
  empresa?: string;
  email?: string;
  presente: boolean;
}

// ── Transcripción ────────────────────────────────────────────────────────────

export const FORMATOS_TRANSCRIPCION = ["txt", "vtt", "srt", "docx", "pegado"] as const;
export type FormatoTranscripcion = (typeof FORMATOS_TRANSCRIPCION)[number];

/**
 * Segmento de la transcripción. `n` (desde 1) es el «número de página» que ve
 * el modelo (`[[PÁGINA n]]`) y contra el que el servidor verifica las citas.
 */
export interface Segmento {
  n: number;
  /** `HH:MM:SS` si la fuente trae marca de tiempo. */
  inicio?: string;
  hablante?: string;
  texto: string;
}

export interface ResumenTranscripcion {
  formato: FormatoTranscripcion;
  nombreArchivo?: string;
  segmentos: number;
  caracteres: number;
  hablantes: string[];
  /** SHA-256 del contenido (clave de caché del acta). */
  hash: string;
  cargadaEn: string;
  cargadaPor: string;
  advertencias: string[];
}

// ── Citas a segmentos ────────────────────────────────────────────────────────

export const MOTIVOS_NO_VERIFICADA = [
  "vacia",
  "trivial",
  "documento_inexistente",
  "pagina_inexistente",
  "no_aparece",
  "otra_pagina",
  "negacion_omitida",
] as const;
export type MotivoCitaSegmento = (typeof MOTIVOS_NO_VERIFICADA)[number];

/** Cita al segmento de la transcripción, con el resultado de la verificación del servidor. */
export interface CitaSegmento {
  /** Número de segmento que dijo el modelo (o que corrigió la persona). */
  segmento: number;
  /** Extracto textual. */
  cita: string;
  /** `true` solo si el SERVIDOR encontró el extracto en ese segmento. */
  verificada: boolean;
  motivo?: MotivoCitaSegmento;
  /** Texto REAL del segmento (para mostrar), nunca el que escribió el modelo. */
  extracto?: string;
  /** Si el extracto está en otro segmento, cuál (la UI puede ofrecer corregir). */
  segmentoEncontrado?: number;
}

// ── Taxonomía de causas de incumplimiento (Last Planner / Lean) ──────────────

export const CAUSAS_INCUMPLIMIENTO = [
  "materiales",
  "mano_de_obra",
  "equipos",
  "diseno_rfi",
  "permisos",
  "coordinacion",
  "clima",
  "previos",
  "otras",
] as const;
export type CausaIncumplimiento = (typeof CAUSAS_INCUMPLIMIENTO)[number];

export interface InfoCausa {
  etiqueta: string;
  descripcion: string;
}

export const INFO_CAUSAS: Record<CausaIncumplimiento, InfoCausa> = {
  materiales: {
    etiqueta: "Materiales",
    descripcion: "Faltó material, llegó tarde o llegó distinto al especificado.",
  },
  mano_de_obra: {
    etiqueta: "Mano de obra",
    descripcion: "Faltó personal, cuadrilla incompleta o sin la especialidad requerida.",
  },
  equipos: {
    etiqueta: "Equipos",
    descripcion: "Maquinaria, herramientas o andamios no disponibles o en falla.",
  },
  diseno_rfi: {
    etiqueta: "Diseño / RFI",
    descripcion: "Planos incompletos, consulta (RFI) sin responder o cambio de diseño.",
  },
  permisos: {
    etiqueta: "Permisos",
    descripcion: "Autorización, permiso o visto bueno pendiente (ITO, DOM, mandante).",
  },
  coordinacion: {
    etiqueta: "Coordinación",
    descripcion: "Interferencia entre contratistas o falta de definición de quién hace qué.",
  },
  clima: {
    etiqueta: "Clima",
    descripcion: "Lluvia, viento u otra condición ambiental que impidió trabajar.",
  },
  previos: {
    etiqueta: "Trabajos previos",
    descripcion: "La actividad anterior no terminó o no estaba liberada.",
  },
  otras: {
    etiqueta: "Otras",
    descripcion: "No calza en las categorías anteriores (explicar en la nota).",
  },
};

export function esCausaValida(v: unknown): v is CausaIncumplimiento {
  return typeof v === "string" && (CAUSAS_INCUMPLIMIENTO as readonly string[]).includes(v);
}

// ── Plan semanal (subconjunto de TarjetaLean que usa el asistente) ───────────

export type EstadoTarjeta = "POR_HACER" | "EN_CURSO" | "BLOQUEADA" | "TERMINADA";

export interface TarjetaPlan {
  id: string;
  tareaGanttId?: string;
  nombreTarea: string;
  estado: EstadoTarjeta;
  cuadrilla?: string;
  fechaInicioPropuesta?: string;
  fechaFinPropuesta?: string;
  restricciones?: string[];
  asignadoA?: { uid: string; nombre: string };
}

/** Subconjunto de TareaGantt que usa el asistente. */
export interface TareaCronograma {
  id: string;
  nombre: string;
  fechaFinPlanificada?: string;
  fechaFinLineaBase?: string;
  avanceCalculado?: number;
}

// ── PPC ──────────────────────────────────────────────────────────────────────

export interface SemanaLean {
  /** Lunes `YYYY-MM-DD`. */
  inicio: string;
  /** Domingo `YYYY-MM-DD`. */
  fin: string;
}

export interface TarjetaEnPpc {
  id: string;
  nombre: string;
  cuadrilla?: string;
  estado: EstadoTarjeta;
  cumplida: boolean;
  fechaFin: string;
  restricciones: string[];
}

export interface ResultadoPpc {
  semana: SemanaLean;
  planificadas: number;
  cumplidas: number;
  /** 0–100 con un decimal; `null` si no había nada planificado (no se inventa un 0 % ni un 100 %). */
  ppc: number | null;
  tarjetas: TarjetaEnPpc[];
  /** Tarjetas sin fecha de término válida: no entran en el cálculo. */
  sinFecha: number;
}

export interface CausaConfirmada {
  tarjetaId: string;
  causa: CausaIncumplimiento;
  nota?: string;
  /** `ia` = la persona aceptó la propuesta del asistente; `manual` = la eligió o cambió ella. */
  origen: "ia" | "manual";
}

export interface ItemPareto {
  causa: CausaIncumplimiento;
  cantidad: number;
  /** % sobre el total de causas confirmadas, un decimal. */
  porcentaje: number;
  /** % acumulado (Pareto). */
  acumulado: number;
}

export interface PpcConfirmado {
  semana: SemanaLean;
  planificadas: number;
  cumplidas: number;
  ppc: number | null;
  /** Foto de las tarjetas al momento de confirmar. */
  tarjetas: TarjetaEnPpc[];
  causas: CausaConfirmada[];
  pareto: ItemPareto[];
  confirmadoPor: string;
  confirmadoEn: string;
}

// ── Acta ─────────────────────────────────────────────────────────────────────

export interface ActaAsistente {
  id: string;
  nombre: string;
  rol: string | null;
  cita: CitaSegmento | null;
}

export interface ActaAcuerdo {
  id: string;
  descripcion: string;
  cita: CitaSegmento | null;
}

export interface ActaCompromiso {
  id: string;
  descripcion: string;
  responsable: string;
  /** Plazo tal como se dijo en la reunión («para el viernes»). */
  plazoTexto: string | null;
  /** Fecha resuelta por CÓDIGO (`resolverPlazo`) o puesta por la persona. */
  fechaCompromiso: string | null;
  cita: CitaSegmento | null;
}

export const SEVERIDADES = ["alta", "media", "baja"] as const;
export type Severidad = (typeof SEVERIDADES)[number];

export interface ActaRiesgo {
  id: string;
  descripcion: string;
  severidad: Severidad;
  cita: CitaSegmento | null;
}

export interface CausaPropuesta {
  id: string;
  /** Tarjeta incumplida a la que se refiere, o `null` si es una causa general de la semana. */
  tarjetaId: string | null;
  causa: CausaIncumplimiento;
  justificacion: string | null;
  cita: CitaSegmento | null;
}

export interface Acta {
  asistentes: ActaAsistente[];
  acuerdos: ActaAcuerdo[];
  compromisos: ActaCompromiso[];
  riesgos: ActaRiesgo[];
  causasPropuestas: CausaPropuesta[];
  /** Cosas que se esperaba encontrar y la transcripción no dice. */
  noEncontrado: string[];
  generadaConIA: boolean;
  editadaPorPersona: boolean;
}

// ── Agenda ───────────────────────────────────────────────────────────────────

export const TIPOS_ITEM_AGENDA = [
  "ppc_anterior",
  "compromiso_vencido",
  "compromiso_abierto",
  "tarjeta_bloqueada",
  "restriccion",
  "partida_atrasada",
  "manual",
] as const;
export type TipoItemAgenda = (typeof TIPOS_ITEM_AGENDA)[number];

export type PrioridadAgenda = "alta" | "media" | "baja";

export interface ItemAgenda {
  /** Determinista: `tipo:referencia` (los manuales llevan `manual:uuid`). */
  id: string;
  tipo: TipoItemAgenda;
  titulo: string;
  detalle: string | null;
  responsable: string | null;
  prioridad: PrioridadAgenda;
  /** Fecha relevante (vencimiento, fin planificado) si existe. */
  fecha: string | null;
  /** Días de atraso calculados por código; `null` si no aplica. */
  diasAtraso: number | null;
  /** Id de la entidad de origen (compromiso, tarjeta, tarea). */
  refId: string | null;
}

// ── Compromisos ──────────────────────────────────────────────────────────────

/** Lo que se guarda: `vencido` NO se guarda, se calcula por fecha (ver compromisos.ts). */
export type EstadoGuardadoCompromiso = "abierto" | "cumplido";
export type EstadoCompromiso = "abierto" | "cumplido" | "vencido";

export interface Compromiso {
  id: string;
  reunionId: string | null;
  descripcion: string;
  responsable: string;
  /** `YYYY-MM-DD` o `null` (compromiso sin plazo: nunca vence solo). */
  fechaCompromiso: string | null;
  estado: EstadoGuardadoCompromiso;
  cumplidoEn: string | null;
  cumplidoPor: string | null;
  nota: string | null;
  origen: "acta" | "manual";
  /** Id del ítem del acta del que proviene (para sincronizar sin duplicar). */
  actaItemId: string | null;
  cita: CitaSegmento | null;
  creadoPor: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface CompromisoConEstado extends Compromiso {
  estadoEfectivo: EstadoCompromiso;
  diasAtraso: number | null;
}

// ── Documento de reunión ─────────────────────────────────────────────────────

export interface EnvioCorreo {
  enviadoPor: string;
  enviadoEn: string;
  destinatarios: string[];
  asunto: string;
}

export interface Reunion {
  id: string;
  proyectoId: string;
  organizationId: string;
  titulo: string;
  fecha: string;
  hora: string | null;
  lugar: string | null;
  tipo: TipoReunion;
  asistentes: Asistente[];
  agenda: ItemAgenda[];
  agendaGeneradaEn: string | null;
  transcripcion: ResumenTranscripcion | null;
  acta: Acta | null;
  ppc: PpcConfirmado | null;
  estado: EstadoAsistente;
  trazabilidad: MetadatosTrazabilidad | null;
  envios: EnvioCorreo[];
  creadoPor: string;
  creadoEn: string;
  actualizadoEn: string;
  revisadoEn: string | null;
  emitidoEn: string | null;
  emitidoPor: string | null;
}
