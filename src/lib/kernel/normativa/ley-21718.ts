/**
 * OBRAPRO CHILE — Ley 21.718 (2024)
 * "Que agiliza los permisos de edificación"
 *
 * Fuente verificada el 7-nov-2026: Circular DDU 525 del MINVU (cómputo y
 * silencio administrativo) y presentación de asistencia técnica del MINVU del
 * 15-may-2025. Publicada en el Diario Oficial el 29-nov-2024; en general rige
 * desde el 14-ene-2025 (45 días corridos, art. 1° transitorio) y los arts.
 * 116 bis C, 118, 118 bis, 118 ter y 118 quáter de la LGUC desde el 30-may-2025
 * (6 meses, art. 2° transitorio).
 *
 * REGLA: Todo plazo legal vive aquí. Ningún componente ni servicio
 * hardcodea plazos de tramitación DOM — siempre importa desde este módulo.
 */

// ---------------------------------------------------------------------------
// PLAZOS
// ---------------------------------------------------------------------------

/**
 * Unidad de los plazos de este módulo. Art. 190 LGUC (citado en la DDU 525):
 * los plazos de días de la LGUC son DÍAS CORRIDOS, salvo que se indique
 * expresamente que son hábiles. Los plazos del art. 118 no lo indican.
 * (Son hábiles solo los plazos de publicación mensual, admisibilidad y
 * reclamación ante la SEREMI, que este módulo no calcula.)
 */
export const UNIDAD_PLAZOS_LGUC = "DIAS_CORRIDOS" as const;

/**
 * Plazos máximos de pronunciamiento por tipo de acto, en DÍAS CORRIDOS.
 *
 * Verificados (DDU 525 y MINVU, 2025): PERMISO_EDIFICACION (art. 118 inc. 1°,
 * 30 días), PERMISO_EDIFICACION_CARGA_ALTA (60 días, carga de ocupación
 * ≥ 1.000 personas), los dos _RI (la mitad, art. 118 inc. 2°), RECEPCION_FINAL
 * (30 días, art. 144 LGUC) y ANTEPROYECTO (15 días, art. 1.4.10 OGUC). La regla
 * de 60 días no aplica a anteproyectos ni a recepciones definitivas.
 *
 * SIN VERIFICAR (ver `PLAZOS_SIN_VERIFICAR`): el resto, conservados tal como
 * estaban en el código, sin fuente oficial encontrada.
 */
export const LEY_21718_PLAZOS_DIAS = {
  /** Permiso de Edificación — revisión DOM con proyecto completo (art. 118 LGUC). */
  PERMISO_EDIFICACION: 30,

  /** Permiso de Edificación con carga de ocupación ≥ 1.000 personas (art. 118 LGUC). */
  PERMISO_EDIFICACION_CARGA_ALTA: 60,

  /** Permiso de Edificación — con informe favorable de Revisor Independiente (mitad). */
  PERMISO_EDIFICACION_RI: 15,

  /** Carga de ocupación ≥ 1.000 personas con informe favorable de RI (mitad de 60). */
  PERMISO_EDIFICACION_CARGA_ALTA_RI: 30,

  /** Recepción Definitiva de obras (art. 144 LGUC; DDU 525). */
  RECEPCION_FINAL: 30,

  /** Aprobación de anteproyecto (art. 1.4.10 OGUC; DDU 525). */
  ANTEPROYECTO: 15,

  /** SIN VERIFICAR — recepción parcial de obras (avance). */
  RECEPCION_PARCIAL: 10,

  /** SIN VERIFICAR — certificado de informaciones previas (CIP). */
  CERTIFICADO_INFORMACIONES_PREVIAS: 7,

  /** SIN VERIFICAR — permiso de demolición. */
  PERMISO_DEMOLICION: 15,

  /** SIN VERIFICAR — respuesta a observaciones (plazo del solicitante para subsanar). */
  RESPUESTA_OBSERVACIONES_SOLICITANTE: 60,

  /** SIN VERIFICAR — revisión de respuesta a observaciones por DOM. */
  REVISION_RESPUESTA_OBSERVACIONES: 15,
} as const;

export type PlazoDOMKey = keyof typeof LEY_21718_PLAZOS_DIAS;

/** Plazos que el código conserva pero para los que no se halló fuente oficial. */
export const PLAZOS_SIN_VERIFICAR: ReadonlySet<PlazoDOMKey> = new Set<PlazoDOMKey>([
  "RECEPCION_PARCIAL",
  "CERTIFICADO_INFORMACIONES_PREVIAS",
  "PERMISO_DEMOLICION",
  "RESPUESTA_OBSERVACIONES_SOLICITANTE",
  "REVISION_RESPUESTA_OBSERVACIONES",
]);

/**
 * Silencio administrativo: es NEGATIVO (art. 118 incs. 3° a 5° LGUC). No opera
 * por el solo transcurso del plazo: el solicitante debe hacerlo valer por
 * escrito; entonces la solicitud se tiene por rechazada y puede reclamar ante
 * la SEREMI MINVU dentro de 30 días corridos (art. 118 bis LGUC).
 */
export const SILENCIO_ADMINISTRATIVO_TIPO = "NEGATIVO" as const;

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

