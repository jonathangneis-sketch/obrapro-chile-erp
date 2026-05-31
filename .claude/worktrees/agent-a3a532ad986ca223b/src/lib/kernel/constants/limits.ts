/**
 * Límites de cálculo y validación de sanidad para el motor de ingeniería.
 */

export const CALCULATION_LIMITS = {
  CANTIDAD_MAX: 1_000_000,
  RENDIMIENTO_MIN: 0.0001,
  RENDIMIENTO_MAX: 10_000,
  PRECIO_MAX: 100_000_000,       // 100M CLP por unidad
  PERDIDA_MAX: 1.0,              // 100%
  PORCENTAJE_MAX: 100,           // % indirectos
  MAX_BUDGET_TOTAL: 1_000_000_000, // 1.000M CLP
  IVA_CHILE: 19,
  IVA_VALIDOS: [0, 19],
} as const;
