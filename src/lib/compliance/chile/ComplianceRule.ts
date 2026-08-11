/**
 * Regla de cumplimiento normativo (Compliance Rule).
 * Mantiene la trazabilidad y vigencia temporal de cualquier porcentaje, tasa o regla legal.
 */
export interface ComplianceRule<TParams = Record<string, unknown>> {
  code: string;              // Ej: "CL-SII-RETENCION-HONORARIOS"
  authority: string;         // Ej: "SII", "DT", "MINSAL"
  description: string;       // Breve descripción de la regla
  effectiveFrom: Date;       // Fecha desde la cual es legalmente exigible
  effectiveTo?: Date;        // Fecha hasta la cual estuvo vigente (null si sigue vigente)
  version: number;           // Versión de la regla en nuestro sistema
  source: string;            // URL o referencia a la ley (Ej: "Ley N° 21.133")
  parameters: TParams;       // Parámetros dinámicos (Ej: { rate: 0.1525 })
}
