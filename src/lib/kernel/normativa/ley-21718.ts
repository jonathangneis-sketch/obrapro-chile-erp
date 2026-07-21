/**
 * OBRAPRO CHILE — Ley 21.718 (2024)
 * "Que agiliza los permisos de edificación"
 *
 * Fuente: Ley 21.718 (D.O. 24-ene-2024) · MINVU.
 * Ref: https://www.bcn.cl/leychile/navegar?idNorma=1199059
 *
 * REGLA: Todo plazo legal vive aquí. Ningún componente ni servicio
 * hardcodea plazos de tramitación DOM — siempre importa desde este módulo.
 */

// ---------------------------------------------------------------------------
// PLAZOS (en días hábiles)
// ---------------------------------------------------------------------------

/**
 * Plazos máximos de pronunciamiento por tipo de acto, en días hábiles.
 * Art. 116 bis LGUC modificado por Ley 21.718.
 */
export const LEY_21718_PLAZOS_HABILES = {
  /** Permiso de Edificación — revisión DOM con proyecto completo. */
  PERMISO_EDIFICACION: 30,

  /** Permiso de Edificación — revisión por Revisor Independiente (RI). */
  PERMISO_EDIFICACION_RI: 15,

  /** Recepción Final de obras. */
  RECEPCION_FINAL: 20,

  /** Recepción parcial de obras (avance). */
  RECEPCION_PARCIAL: 10,

  /** Certificado de informaciones previas (CIP). */
  CERTIFICADO_INFORMACIONES_PREVIAS: 7,

  /** Permiso de demolición. */
  PERMISO_DEMOLICION: 15,

  /** Respuesta a observaciones (plazo del solicitante para subsanar). */
  RESPUESTA_OBSERVACIONES_SOLICITANTE: 60,

  /** Revisión de respuesta a observaciones por DOM. */
  REVISION_RESPUESTA_OBSERVACIONES: 15,

  /** Silencio administrativo positivo: vencido el plazo DOM sin pronunciamiento,
   *  se entiende aprobado (Art. 118 bis LGUC). */
  SILENCIO_ADMINISTRATIVO: 30,

  /** Aprobación de anteproyecto. */
  ANTEPROYECTO: 15,
} as const;

export type PlazoDOMKey = keyof typeof LEY_21718_PLAZOS_HABILES;

// ---------------------------------------------------------------------------
// TIPOS DE PERMISO / TRÁMITE
// ---------------------------------------------------------------------------

export type TipoPermisoDOM =
  | "PERMISO_EDIFICACION"
  | "PERMISO_EDIFICACION_RI"
  | "RECEPCION_FINAL"
  | "RECEPCION_PARCIAL"
  | "PERMISO_DEMOLICION"
  | "CERTIFICADO_INFORMACIONES_PREVIAS"
  | "ANTEPROYECTO";

export const TIPOS_PERMISO_DOM_LABELS: Record<TipoPermisoDOM, string> = {
  PERMISO_EDIFICACION: "Permiso de Edificación",
  PERMISO_EDIFICACION_RI: "Permiso de Edificación (Revisor Independiente)",
  RECEPCION_FINAL: "Recepción Final",
  RECEPCION_PARCIAL: "Recepción Parcial",
  PERMISO_DEMOLICION: "Permiso de Demolición",
  CERTIFICADO_INFORMACIONES_PREVIAS: "Certificado de Informaciones Previas",
  ANTEPROYECTO: "Aprobación de Anteproyecto",
} as const;

// ---------------------------------------------------------------------------
// ESTADOS DEL TRÁMITE
// ---------------------------------------------------------------------------

export type EstadoTramiteDOM =
  | "EN_PREPARACION"
  | "INGRESADO"
  | "EN_REVISION"
  | "OBSERVADO"
  | "RESPONDIDO"
  | "APROBADO"
  | "RECHAZADO"
  | "DESISTIDO";

export const ESTADO_TRAMITE_DOM_LABELS: Record<EstadoTramiteDOM, string> = {
  EN_PREPARACION: "En preparación",
  INGRESADO: "Ingresado a DOM",
  EN_REVISION: "En revisión",
  OBSERVADO: "Con observaciones",
  RESPONDIDO: "Respuesta enviada",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
  DESISTIDO: "Desistido",
} as const;

/** Estados terminales (no pueden transicionar). */
export const ESTADOS_TERMINALES_DOM: ReadonlySet<EstadoTramiteDOM> = new Set([
  "APROBADO",
  "RECHAZADO",
  "DESISTIDO",
]);

// ---------------------------------------------------------------------------
// DOCUMENTOS REQUERIDOS POR TIPO DE PERMISO (OGUC)
// ---------------------------------------------------------------------------

/**
 * Conjunto mínimo de documentos exigibles según tipo de permiso.
 * La DOM local puede exigir documentos adicionales.
 * Fuente: OGUC Art. 5.1.6 y ss.
 */
export const DOCUMENTOS_REQUERIDOS: Record<TipoPermisoDOM, readonly string[]> =
  {
    PERMISO_EDIFICACION: [
      "Formulario Único de Edificación (FUE)",
      "Planos de arquitectura (plantas, cortes, elevaciones)",
      "Especificaciones técnicas de arquitectura",
      "Cuadro de superficies",
      "Certificado de Informaciones Previas (CIP) vigente",
      "Planos de estructura (firmados por calculista)",
      "Memoria de cálculo estructural",
      "Planos instalaciones eléctricas (SEC)",
      "Planos instalaciones sanitarias (SISS)",
      "Planos instalaciones gas (SEC)",
      "Informe de mecánica de suelos (cuando aplique)",
      "Estudio de impacto sobre el sistema de transporte urbano (EISTU) (cuando aplique)",
    ],
    PERMISO_EDIFICACION_RI: [
      "Formulario Único de Edificación (FUE)",
      "Informe Revisor Independiente (RI) — aprobado",
      "Planos de arquitectura",
      "Especificaciones técnicas",
      "Cuadro de superficies",
      "Certificado de Informaciones Previas (CIP) vigente",
    ],
    RECEPCION_FINAL: [
      "Formulario Único de Edificación (FUE) — solicitud recepción",
      "Permiso de edificación vigente",
      "Certificado de dotación de agua potable",
      "Certificado de instalación eléctrica (SEC)",
      "Certificado de instalación gas (SEC, cuando aplique)",
      "Certificado de instalación sanitaria",
      "Libro de Obras (firmado)",
    ],
    RECEPCION_PARCIAL: [
      "FUE — solicitud recepción parcial",
      "Permiso de edificación vigente",
      "Plano con etapas claramente definidas",
    ],
    PERMISO_DEMOLICION: [
      "FUE — solicitud demolición",
      "Plano de emplazamiento",
      "Certificado de dominio vigente",
      "Plan de gestión de residuos de demolición",
    ],
    CERTIFICADO_INFORMACIONES_PREVIAS: [
      "Formulario solicitud CIP",
      "Plano de ubicación / emplazamiento",
    ],
    ANTEPROYECTO: [
      "FUE — anteproyecto",
      "Planos esquemáticos de arquitectura",
      "Cuadro de superficies preliminar",
      "Certificado de Informaciones Previas (CIP) vigente",
    ],
  } as const;

// ---------------------------------------------------------------------------
// FERIADOS IRRENUNCIABLES (Chile) — para cómputo de días hábiles
// ---------------------------------------------------------------------------

/**
 * Feriados fijos chilenos (MM-DD). Los feriados móviles (Semana Santa,
 * etc.) se calculan dinámicamente — ver `calcularFeriadosChile()` en
 * `src/lib/utils/fechasHabiles.ts`.
 */
export const FERIADOS_FIJOS_CHILE: readonly string[] = [
  "01-01", // Año Nuevo
  "05-01", // Día del Trabajo
  "05-21", // Día de las Glorias Navales
  "06-29", // San Pedro y San Pablo
  "07-16", // Virgen del Carmen
  "08-15", // Asunción de la Virgen
  "09-18", // Primera Junta de Gobierno
  "09-19", // Día de las Glorias del Ejército
  "10-12", // Encuentro de Dos Mundos
  "10-31", // Día de las Iglesias Evangélicas
  "11-01", // Día de Todos los Santos
  "12-08", // Inmaculada Concepción
  "12-25", // Navidad
] as const;

/**
 * Verifica si una fecha es día hábil (lunes a viernes, no feriado fijo).
 * NOTA: Para producción real, se debe cruzar con una API de feriados móviles o
 * un algoritmo completo (ej. pascua). Para el alcance actual, excluye fines de
 * semana y feriados fijos chilenos.
 */
export function isDiaHabil(fecha: Date): boolean {
  const day = fecha.getDay();
  // 0 = Domingo, 6 = Sábado
  if (day === 0 || day === 6) return false;

  const mm = String(fecha.getMonth() + 1).padStart(2, "0");
  const dd = String(fecha.getDate()).padStart(2, "0");
  const mmdd = `${mm}-${dd}`;

  if (FERIADOS_FIJOS_CHILE.includes(mmdd)) return false;

  return true;
}

/**
 * Suma N días hábiles a una fecha de inicio.
 * Útil para calcular la fecha límite de un trámite DOM.
 */
export function sumarDiasHabiles(fechaInicio: Date, diasHabiles: number): Date {
  const result = new Date(fechaInicio);
  let diasAgregados = 0;

  while (diasAgregados < diasHabiles) {
    result.setDate(result.getDate() + 1);
    if (isDiaHabil(result)) {
      diasAgregados++;
    }
  }

  return result;
}

/**
 * Calcula la fecha estimada de respuesta de la DOM.
 */
export function calcularFechaLimiteDOM(
  fechaIngreso: Date,
  tipoPermiso: TipoPermisoDOM,
): Date {
  const plazo = LEY_21718_PLAZOS_HABILES[tipoPermiso];
  return sumarDiasHabiles(fechaIngreso, plazo);
}
