/**
 * ObraPro Chile — Constantes Tributarias Canónicas
 *
 * REGLA: Toda tasa tributaria del sistema OBRAPro vive aquí.
 *        Ningún archivo de lógica de negocio puede hardcodear 0.19, 0.1525, etc.
 *        Si una tasa cambia, se cambia únicamente en este archivo.
 *
 * Fuentes legales:
 *   IVA:              DL 825 "Ley sobre Impuesto a las Ventas y Servicios".
 *                     Tasa del 19% vigente desde 01-oct-2003.
 *   Ret. Honorarios:  Ley 21.133 — aumento gradual hacia 17% en 2028.
 *                     Verificar en sii.cl/destacados/boletas_honorarios/
 *                     cada enero antes de asumir vigencia del año siguiente.
 */

// ── IVA ────────────────────────────────────────────────────────────────────────

/** Tasa IVA Chile (DL 825). Decimal: 0.19 */
export const IVA_TASA = 0.19 as const;

/** Divisor para extraer neto desde bruto: bruto / (1 + IVA_TASA) */
export const IVA_DIVISOR_BRUTO = 1 + IVA_TASA;

// ── Retención de Boletas de Honorarios (Ley 21.133) ───────────────────────────

/**
 * Tabla de tasas de retención por año tributario.
 * 2024: 13.75% → 2025: 14.5% → 2026: 15.25% → 2027: 16% → 2028+: 17%
 *
 * ⚠ BOMBA DE TIEMPO DESACTIVADA: Este mapa reemplaza la constante
 *   `TASA_RETENCION_HONORARIOS_2026` que existía en f29Calculator.ts.
 *   Usar siempre `getRetencionHonorariosTasa(new Date())` en lugar de un
 *   valor fijo. Si se llega a 2027 sin actualizar esta tabla, el test
 *   `tributario.constants.test.ts` fallará explícitamente en CI.
 */
export const RETENCION_HONORARIOS_POR_AÑO: Readonly<Record<number, number>> = {
  2024: 0.1375,
  2025: 0.145,
  2026: 0.1525,
  2027: 0.16,
  2028: 0.17,
} as const;

/**
 * Tasa de retención de honorarios vigente para una fecha dada.
 * Aplica la tasa del año `date.getFullYear()`.
 * Si el año supera el último en la tabla, aplica la tasa máxima registrada.
 *
 * @param date Fecha del movimiento (default: hoy)
 */
export function getRetencionHonorariosTasa(date: Date = new Date()): number {
  // Usa UTC para evitar offset de zona horaria en fechas como "2027-01-01T00:00:00Z"
  const year = date.getUTCFullYear();
  const entries = Object.entries(RETENCION_HONORARIOS_POR_AÑO)
    .map(([y, r]) => [Number(y), r] as [number, number])
    .sort(([a], [b]) => a - b);

  const exact = entries.find(([y]) => y === year);
  if (exact) return exact[1];

  // Antes del primer año conocido → tasa más antigua
  if (year < entries[0][0]) return entries[0][1];

  // Después del último año conocido → tasa más reciente (fallback seguro)
  return entries[entries.length - 1][1];
}

// ── Retención Subcontrato ─────────────────────────────────────────────────────
// No hay tasa tributaria ni tope legal de retención a subcontratistas: el
// Art. 183-C del Código del Trabajo permite retener «el monto de que es
// responsable» el mandante, sin porcentaje fijo. Un % de garantía es pacto
// contractual (ver `ley-20123.ts`).
