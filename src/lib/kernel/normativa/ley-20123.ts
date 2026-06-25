/**
 * OBRAPRO CHILE — Ley 20.123 (2006)
 * "Regula el Trabajo en Régimen de Subcontratación"
 *
 * Fuente: Ley 20.123 (D.O. 16-oct-2006) · Ministerio del Trabajo.
 * Ref: https://www.bcn.cl/leychile/navegar?idNorma=255141
 * Complementa: Código del Trabajo, Arts. 183-A a 183-AJ.
 *
 * REGLA: Todo plazo o % de retención legal vive aquí.
 * El subdominio financiero (estados de pago) los importa directamente.
 * Ver trigger ADR-001: este módulo es la base de Fase 3.
 *
 * NOTA FASE 2: Este módulo se crea ahora como ciudadano de primera clase
 * (kernel/normativa), pero su consumidor principal (estados de pago,
 * deuda solidaria, retenciones) es Fase 3 (prioridad 4 del informe).
 */

// ---------------------------------------------------------------------------
// RESPONSABILIDADES LEGALES
// ---------------------------------------------------------------------------

/**
 * Porcentaje máximo de retención permitido por el mandante principal
 * sobre cada estado de pago, para garantizar pago a subcontratistas
 * (Art. 183-C CT). Valor expresado 0–100.
 */
export const RETENCION_MAXIMA_PCT = 15;

/**
 * Días corridos de plazo para que el subcontratista acredite
 * el cumplimiento de obligaciones laborales y previsionales,
 * previo a cada estado de pago (Art. 183-C CT).
 */
export const PLAZO_ACREDITACION_DIAS_CORRIDOS = 5;

/**
 * Tipos de responsabilidad que puede asumir la empresa principal
 * respecto a obligaciones laborales del subcontratista.
 */
export type TipoResponsabilidad = "SOLIDARIA" | "SUBSIDIARIA";

/**
 * Responsabilidad solidaria: el trabajador puede demandar a cualquiera
 * de las empresas (principal o subcontratista) — Art. 183-B CT.
 *
 * Responsabilidad subsidiaria: la empresa principal responde solo si el
 * subcontratista no cumple (subsidiaria de pleno derecho) — Art. 183-C CT.
 */
export const RESPONSABILIDAD_LABELS: Record<TipoResponsabilidad, string> = {
  SOLIDARIA: "Responsabilidad solidaria (Art. 183-B CT)",
  SUBSIDIARIA: "Responsabilidad subsidiaria (Art. 183-C CT)",
} as const;

// ---------------------------------------------------------------------------
// DOCUMENTOS DE ACREDITACIÓN (Art. 183-C CT)
// ---------------------------------------------------------------------------

/**
 * Documentos que el subcontratista debe presentar al mandante
 * para cada período de pago, acreditando el cumplimiento de
 * obligaciones laborales y previsionales de sus trabajadores.
 */
export const DOCUMENTOS_ACREDITACION_SUBCONTRATO: readonly string[] = [
  "Certificado de cumplimiento de obligaciones laborales (F-30-1 PREVIRED)",
  "Certificado de cotizaciones previsionales al día (AFP, FONASA/ISAPRE)",
  "Planilla de remuneraciones firmada por trabajadores",
  "Comprobante de pago de remuneraciones (liquidaciones)",
  "Registro de asistencia (Art. 33 CT)",
  "Seguro de accidentes del trabajo (Ley 16.744) — nómina vigente",
] as const;

// ---------------------------------------------------------------------------
// TIPOS DE SUBCONTRATO EN OBRA
// ---------------------------------------------------------------------------

export type TipoSubcontrato =
  | "ESPECIALIDAD_OBRA"       // Subcontrato de especialidad (eléctrico, sanitario, etc.)
  | "MANO_OBRA_GENERAL"       // Subcontrato de mano de obra general (cuadrilla)
  | "SUMINISTRO_INSTALACION"  // Suministro e instalación (p.ej. ventanas, ascensor)
  | "SERVICIOS_TERRENO";      // Servicios en terreno (bodegaje, grúa, etc.)

export const TIPO_SUBCONTRATO_LABELS: Record<TipoSubcontrato, string> = {
  ESPECIALIDAD_OBRA: "Especialidad de obra",
  MANO_OBRA_GENERAL: "Mano de obra general",
  SUMINISTRO_INSTALACION: "Suministro e instalación",
  SERVICIOS_TERRENO: "Servicios en terreno",
} as const;

// ---------------------------------------------------------------------------
// PLAZOS LABORALES RELEVANTES EN OBRA
// ---------------------------------------------------------------------------

/**
 * Plazos laborales del Código del Trabajo aplicables a obra,
 * en días corridos salvo indicación.
 */
export const PLAZOS_LABORALES_OBRA = {
  /** Plazo máximo de duración de contrato de obra o faena
   *  sin transformarse en indefinido (Art. 159 N°5 CT). */
  CONTRATO_FAENA_DURACION_MAX_DIAS: 0, // indeterminado por naturaleza de la obra

  /** Período de prueba implícito de los primeros días en que aplica
   *  la garantía de indemnización (Art. 163 CT). */
  PERIODO_GARANTIA_INDEMNIZACION_AÑOS: 1,

  /** Feriado anual proporcional: se devenga desde el primer día
   *  (Art. 55 CT); en obra corta se paga proporcionalmente. */
  DIAS_FERIADO_ANUAL: 15,

  /** Preaviso de término de contrato de obra (en días hábiles). */
  PREAVISO_TERMINO_CONTRATO_HABILES: 30,
} as const;

// ---------------------------------------------------------------------------
// OBLIGACIONES DE INFORMACIÓN (Art. 183-A CT)
// ---------------------------------------------------------------------------

/**
 * Información mínima que debe contener todo contrato de subcontratación
 * según Ley 20.123, para ser válido frente a la empresa principal.
 */
export const CLAUSULAS_MINIMAS_SUBCONTRATO: readonly string[] = [
  "Identificación de las partes (RUT, razón social, domicilio)",
  "Descripción detallada de la obra, servicio o faena",
  "Lugar de ejecución",
  "Plazo de ejecución (fechas inicio y término estimado)",
  "Monto del contrato o forma de determinación del precio",
  "Forma y oportunidad de pago (estados de pago / hitos)",
  "Obligación de cumplir normativa laboral y previsional",
  "Derecho de retención del mandante (Art. 183-C CT, hasta 15%)",
  "Condiciones de término anticipado",
] as const;
