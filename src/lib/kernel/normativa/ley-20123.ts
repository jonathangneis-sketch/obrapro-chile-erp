/**
 * OBRAPRO CHILE — Ley 20.123 (2006)
 * "Regula el Trabajo en Régimen de Subcontratación"
 *
 * Fuente: Ley 20.123 (D.O. 16-oct-2006) · Ministerio del Trabajo.
 * Ref: https://www.dt.gob.cl/legislacion/1624/w3-article-94057.html (consulta 2026-12-30)
 * Complementa: Código del Trabajo, Arts. 183-A y siguientes (subcontratación).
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
 * Retención y plazo de acreditación — SIN CIFRA FIJA EN LA LEY.
 *
 * Verificado el 7-nov-2026 contra el texto del Art. 183-C del Código del
 * Trabajo: la empresa principal puede exigir acreditar el cumplimiento de las
 * obligaciones laborales y previsionales (certificados de la Inspección del
 * Trabajo u otros medios idóneos) y, si no se acredita oportunamente, puede
 * retener de lo que debe «el monto de que es responsable» y pagarlo al
 * trabajador o a la institución previsional. NO existe un tope de 15 % ni un
 * plazo de 5 días en el artículo: el procedimiento y los plazos los fija el
 * reglamento del Ministerio del Trabajo (no cotejado aquí). Estas cifras
 * estaban en el código sin fuente y se retiraron para no presentarlas como
 * normativa; cualquier porcentaje de garantía es PACTO contractual, no ley.
 */

/**
 * Tipos de responsabilidad que puede asumir la empresa principal
 * respecto a obligaciones laborales del subcontratista.
 */
export type TipoResponsabilidad = "SOLIDARIA" | "SUBSIDIARIA";

/**
 * Responsabilidad solidaria: la empresa principal responde por las
 * obligaciones laborales y previsionales del contratista — Art. 183-B CT.
 *
 * Responsabilidad subsidiaria: responde subsidiariamente cuando ejerció sus
 * derechos de información y retención — Art. 183-D CT. (El Art. 183-C regula
 * esos derechos de información y retención.)
 */
export const RESPONSABILIDAD_LABELS: Record<TipoResponsabilidad, string> = {
  SOLIDARIA: "Responsabilidad solidaria (Art. 183-B CT)",
  SUBSIDIARIA: "Responsabilidad subsidiaria (Art. 183-D CT)",
} as const;

// ---------------------------------------------------------------------------
// DOCUMENTOS DE ACREDITACIÓN (Art. 183-C CT)
// ---------------------------------------------------------------------------

/**
 * Documentos de referencia con los que el subcontratista puede acreditar al
 * mandante el cumplimiento de obligaciones laborales y previsionales. El
 * Art. 183-C CT exige acreditar mediante certificados de la Inspección del
 * Trabajo «u otros medios idóneos»; esta lista es una práctica habitual, no
 * un listado legal cerrado (verificar contra el reglamento).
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
  | "ESPECIALIDAD_OBRA" // Subcontrato de especialidad (eléctrico, sanitario, etc.)
  | "MANO_OBRA_GENERAL" // Subcontrato de mano de obra general (cuadrilla)
  | "SUMINISTRO_INSTALACION" // Suministro e instalación (p.ej. ventanas, ascensor)
  | "SERVICIOS_TERRENO"; // Servicios en terreno (bodegaje, grúa, etc.)

export const TIPO_SUBCONTRATO_LABELS: Record<TipoSubcontrato, string> = {
  ESPECIALIDAD_OBRA: "Especialidad de obra",
  MANO_OBRA_GENERAL: "Mano de obra general",
  SUMINISTRO_INSTALACION: "Suministro e instalación",
  SERVICIOS_TERRENO: "Servicios en terreno",
} as const;

// Los plazos laborales (feriado, preaviso, finiquito) viven en el dominio de
// RRHH (`lib/domain/hr`), no aquí: este módulo tenía una tabla
// `PLAZOS_LABORALES_OBRA` sin uso y con valores incorrectos (p. ej. feriado de
// 15 días «corridos» y preaviso de 30 días «hábiles»), que se retiró.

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
  "Derecho de información y retención del mandante (Art. 183-C CT)",
  "Condiciones de término anticipado",
] as const;
