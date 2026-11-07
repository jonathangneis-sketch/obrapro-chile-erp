/**
 * OBRAPRO CHILE — DOMINIO PERMISOS · Tipos
 *
 * Expediente DOM: documentos, estados, observaciones, plazos y tramitación
 * ante la Dirección de Obras Municipales (DOM).
 *
 * Normativa:
 *  - Ley 21.718       — Agiliza permisos de edificación (D.O. 29-nov-2024)
 *  - LGUC Art. 116 ss — Ley General de Urbanismo y Construcciones
 *  - OGUC Art. 5.1.6  — Documentos requeridos por tipo de permiso
 *
 * Patrón: idéntico a domain/economia/tipos.ts (portable por diseño — ADR-001).
 * Persistencia: estadoHerramientaService con herramienta "expediente-dom".
 */

import type {
  TipoPermisoDOM,
  EstadoTramiteDOM,
} from "@/lib/kernel/normativa/ley-21718";

// Re-exportar para que los consumidores no necesiten importar desde normativa directamente
export type { TipoPermisoDOM, EstadoTramiteDOM };

// ---------------------------------------------------------------------------
// DOCUMENTOS DEL EXPEDIENTE
// ---------------------------------------------------------------------------

export type EstadoDocumento =
  | "PENDIENTE"
  | "EN_PREPARACION"
  | "LISTO"
  | "ENTREGADO"
  | "EN_REVISION"
  | "OBSERVADO"
  | "CORREGIDO"
  | "APROBADO";

export interface DocumentoExpediente {
  /** ID único del documento dentro del expediente. */
  id: string;
  /** Nombre descriptivo del documento. */
  nombre: string;
  /** Estado de preparación de este documento específico. */
  estado: EstadoDocumento;
  /** UID de la herramienta ObraPro que genera/exporta este documento
   *  (ej: "presupuesto", "memoria-electrico"). Null si es externo. */
  generadoPorHerramienta: string | null;
  /** URL de descarga si ya fue exportado (Cloud Storage, opcional). */
  urlDescarga?: string;
  /** Observación DOM sobre este documento específico. */
  observacion?: string;
  /** Fecha de última actualización ISO-8601. */
  actualizadoEn: string;
}

// ---------------------------------------------------------------------------
// OBSERVACIONES DOM
// ---------------------------------------------------------------------------

export interface ObservacionDOM {
  /** Identificador secuencial de la observación. */
  numero: number;
  /** Descripción de la observación emitida por DOM. */
  descripcion: string;
  /** IDs de documentos afectados. */
  documentosAfectados: string[];
  /** Artículo o norma citada por DOM. */
  normaCitada?: string;
  /** Fecha en que fue emitida la observación ISO-8601. */
  emitidaEn: string;
  /** Fecha de respuesta enviada a DOM ISO-8601. Null si no se ha respondido. */
  respondidaEn: string | null;
  /** Descripción de la respuesta enviada a DOM. */
  respuesta?: string;
  /** ¿La DOM cerró esta observación como satisfecha? */
  cerrada: boolean;
}

// ---------------------------------------------------------------------------
// EXPEDIENTE DOM (documento raíz)
// ---------------------------------------------------------------------------

/**
 * Expediente DOM completo. Inmutable una vez cada versión guardada —
 * cada cambio crea una nueva versión en historial (estadoHerramientaService).
 */
export interface ExpedienteDOM {
  /** ID del proyecto ObraPro al que pertenece. */
  proyectoId: string;
  /** ID de la organización (tenancy — Fase 1). */
  organizationId: string;

  // — Metadatos del trámite —
  /** Tipo de permiso / trámite DOM. */
  tipoPermiso: TipoPermisoDOM;
  /** Estado actual del trámite. */
  estado: EstadoTramiteDOM;
  /** Número de expediente DOM asignado por la municipalidad (puede ser null si aún no ingresado). */
  numeroExpediente: string | null;
  /** Nombre de la municipalidad / DOM (ej: "Municipalidad de Las Condes"). */
  municipalidad: string;

  // — Plazos —
  /** Fecha de ingreso a DOM ISO-8601. Null si aún no ingresado. */
  fechaIngreso: string | null;
  /** Fecha límite legal de pronunciamiento DOM ISO-8601 (calculada automáticamente). */
  fechaVencimientoLegal: string | null;
  /** Fecha real de pronunciamiento o resolución DOM ISO-8601. */
  fechaResolucion: string | null;

  // — Documentos —
  /** Lista de documentos requeridos y su estado de preparación. */
  documentos: DocumentoExpediente[];

  // — Observaciones —
  /** Observaciones emitidas por DOM durante la revisión. */
  observaciones: ObservacionDOM[];

  // — Trazabilidad (igual que domain/economia) —
  /** Versión incremental del expediente. */
  version: number;
  /** ISO-8601 de creación. */
  creadoEn: string;
  /** UID del usuario que creó el expediente. */
  creadoPor: string;
  /** ISO-8601 de última modificación. */
  actualizadoEn: string;
  /** UID del usuario que modificó por última vez. */
  actualizadoPor: string;
  /** Razón del último cambio (obligatoria — auditoría). */
  razon: string;
  /** Notas internas del equipo (no se exponen en export PDF). */
  notasInternas?: string;
}

// ---------------------------------------------------------------------------
// ALERTAS DE VENCIMIENTO
// ---------------------------------------------------------------------------

export type SeveridadAlerta = "OK" | "PROXIMO" | "VENCIDO" | "SIN_FECHA";

export interface AlertaVencimientoDOM {
  severidad: SeveridadAlerta;
  diasRestantes: number | null;
  mensaje: string;
}

// ---------------------------------------------------------------------------
// ERRORES DE DOMINIO
// ---------------------------------------------------------------------------

export class PermisosError extends Error {
  constructor(
    public code:
      | "ESTADO_TERMINAL"
      | "TRANSICION_INVALIDA"
      | "FECHA_REQUERIDA"
      | "MUNICIPALIDAD_REQUERIDA"
      | "RAZON_REQUERIDA",
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = "PermisosError";
  }
}
