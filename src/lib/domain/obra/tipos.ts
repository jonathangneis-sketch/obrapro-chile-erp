/**
 * OBRAPRO CHILE — DOMINIO OBRA · Tipos
 *
 * Ejecución de obra: parte diario, dotación, equipos y avance.
 * Patrón idéntico a domain/economia/ y domain/permisos/ (portable — ADR-001).
 * Persistencia: estadoHerramientaService con herramienta "parte-diario".
 *
 * Normativa base:
 *  - DS 594/1999 MINSAL — Condiciones sanitarias de faenas (Fase 3+)
 *  - Ley 20.123         — Subcontratación (ver ley-20123.ts)
 *  - Código del Trabajo — Jornada y registro de asistencia
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TRIGGER DE RE-EVALUACIÓN (ADR-001):
 * Se reabre ADR-001 y se evalúa mover el sub-dominio financiero de obra a
 * Postgres si, al diseñar los EstadosDePago (Fase 3), se cumple cualquiera de:
 *  1. Un reporte de beta exige juntar ≥3 colecciones con filtros cruzados.
 *  2. Los agregados desnormalizados requieren >2 Cloud Functions/escrituras espejo.
 *  3. Costo Firestore para 30 constructoras > costo de instancia Postgres gestionada.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ---------------------------------------------------------------------------
// CONDICIONES CLIMÁTICAS DE OBRA
// ---------------------------------------------------------------------------

export type CondicionClimatica =
  | "DESPEJADO"
  | "NUBLADO"
  | "LLUVIA_LEVE"
  | "LLUVIA_FUERTE"
  | "VIENTO_FUERTE"
  | "NIEVE"
  | "GRANIZO";

export const CONDICION_CLIMATICA_LABELS: Record<CondicionClimatica, string> = {
  DESPEJADO: "Despejado",
  NUBLADO: "Nublado",
  LLUVIA_LEVE: "Lluvia leve",
  LLUVIA_FUERTE: "Lluvia fuerte",
  VIENTO_FUERTE: "Viento fuerte",
  NIEVE: "Nieve",
  GRANIZO: "Granizo",
} as const;

// ---------------------------------------------------------------------------
// DOTACIÓN DE PERSONAL
// ---------------------------------------------------------------------------

export type CategoriaPersonal =
  | "MAESTRO_PRIMERA"
  | "MAESTRO_SEGUNDA"
  | "AYUDANTE"
  | "OPERADOR_MAQUINARIA"
  | "CAPATAZ"
  | "SUBCONTRATISTA";

export const CATEGORIA_PERSONAL_LABELS: Record<CategoriaPersonal, string> = {
  MAESTRO_PRIMERA: "Maestro de 1ª",
  MAESTRO_SEGUNDA: "Maestro de 2ª",
  AYUDANTE: "Ayudante",
  OPERADOR_MAQUINARIA: "Operador de maquinaria",
  CAPATAZ: "Capataz",
  SUBCONTRATISTA: "Subcontratista",
} as const;

/** Línea de dotación de personal por categoría. */
export interface LineaDotacion {
  categoria: CategoriaPersonal;
  /** Número de personas de esta categoría presentes en el día. */
  cantidad: number;
  /** Empresa proveedora si es subcontratista. */
  empresa?: string;
  /** Observaciones de asistencia. */
  observacion?: string;
}

// ---------------------------------------------------------------------------
// EQUIPOS Y MAQUINARIA
// ---------------------------------------------------------------------------

export type EstadoEquipo =
  | "OPERATIVO"
  | "EN_MANTENCIÓN"
  | "DETENIDO"
  | "RETIRADO";

/** Línea de registro de equipo o maquinaria en el parte. */
export interface LineaEquipo {
  /** Identificador o nombre del equipo (ej: "Grúa torre GT-01"). */
  nombre: string;
  tipo: string;
  estado: EstadoEquipo;
  /** Horas de operación del día. */
  horasOperacion: number;
  observacion?: string;
}

// ---------------------------------------------------------------------------
// ACTIVIDADES DEL DÍA
// ---------------------------------------------------------------------------

/** Actividad de avance registrada en el parte diario. */
export interface ActividadParte {
  /** ID de la tarea en motor-gantt.ts (si existe vínculo). */
  tareaGanttId?: string;
  /** Descripción libre de la actividad. */
  descripcion: string;
  /** Unidad de avance (m², m³, ml, gl, etc.). */
  unidad: string;
  /** Cantidad ejecutada en el día. */
  cantidadEjecutada: number;
  /** Observaciones de calidad o técnicas. */
  observacion?: string;
}

// ---------------------------------------------------------------------------
// PARTE DIARIO
// ---------------------------------------------------------------------------

/**
 * Parte diario de obra. Un registro por día por proyecto.
 * Inmutable una vez versión guardada en historial.
 */
export interface ParteDiario {
  /** Fecha del parte (YYYY-MM-DD). */
  fecha: string;
  /** ID del proyecto ObraPro. */
  proyectoId: string;
  /** ID de la organización (tenancy). */
  organizationId: string;

  // — Condiciones del día —
  condicionClimatica: CondicionClimatica;
  /** Temperatura estimada en °C (opcional). */
  temperaturaCelsius?: number;
  /** ¿Se trabajó el día completo? */
  trabajoCompleto: boolean;
  /** Si no es completo, razón del paro (ej: "lluvia fuerte"). */
  razonParo?: string;

  // — Dotación y equipos —
  dotacion: LineaDotacion[];
  equipos: LineaEquipo[];

  // — Actividades —
  actividades: ActividadParte[];

  // — Incidentes y calidad —
  /** Descripción de incidentes o accidentes (vacío si no hay). */
  incidentes: string;
  /** Observaciones de calidad registradas en el día. */
  observacionesCalidad: string;
  /** Observaciones del inspector técnico de obra (ITO) si estuvo presente. */
  observacionITO?: string;

  // — Visitas —
  /** Nombre y cargo de visitas a la obra (proyectista, mandante, etc.). */
  visitas: string;

  // — Trazabilidad —
  version: number;
  creadoEn: string;
  creadoPor: string;
  actualizadoEn: string;
  actualizadoPor: string;
  /** Razón del cambio (obligatoria). */
  razon: string;
}

// ---------------------------------------------------------------------------
// ESTADO DE PAGO (Fase 3 — placeholder tipado)
// Ver TRIGGER DE RE-EVALUACIÓN en la cabecera de este archivo (ADR-001).
// ---------------------------------------------------------------------------

/**
 * Placeholder tipado de un futuro estado de pago de SUBCONTRATISTA (deuda
 * solidaria Ley 20.123, retenciones) — Fase 3, sin implementación real ni
 * consumidor hoy. Se declara aquí para que los repositorios sean type-safe
 * desde el inicio.
 *
 * ⚠ Renombrado de `EstadoDePago` a `EstadoDePagoObraFase3` (05-ago-2026):
 * chocaba de nombre con el tipo financiero CANÓNICO y activo
 * `EstadoDePago` de `@/types/finanzas` (el que de verdad se factura y
 * cobra al mandante, unificado en la auditoría ago-2026 tras un bug real
 * de datos por dos tipos homónimos). Son conceptos de dominio distintos
 * (pago A subcontratista vs. cobro AL mandante) — no fusionar sin diseño.
 */
export interface EstadoDePagoObraFase3 {
  id: string;
  proyectoId: string;
  organizationId: string;
  numero: number;
  /** Período que cubre (ISO-8601 inicio). */
  periodoDesde: string;
  /** Período que cubre (ISO-8601 fin). */
  periodoHasta: string;
  /** Monto neto del estado de pago en CLP. */
  montoNeto: number;
  /** IVA (19%) en CLP. */
  montoIVA: number;
  /** Total con IVA en CLP. */
  montoTotal: number;
  estado: "BORRADOR" | "ENVIADO" | "APROBADO" | "PAGADO" | "RECHAZADO";
  version: number;
  creadoEn: string;
  creadoPor: string;
  actualizadoEn: string;
  actualizadoPor: string;
  razon: string;
  /** ITO que aprueba el estado de pago */
  itoFirmante?: string;
}

// ---------------------------------------------------------------------------
// ERRORES DE DOMINIO
// ---------------------------------------------------------------------------

export class ObraError extends Error {
  constructor(
    public code:
      | "FECHA_DUPLICADA"
      | "PARTE_NO_ENCONTRADO"
      | "ACTIVIDAD_SIN_DESCRIPCION"
      | "DOTACION_INVALIDA"
      | "RAZON_REQUERIDA",
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = "ParteDiarioError";
  }
}
