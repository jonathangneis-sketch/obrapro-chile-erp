/**
 * OBRAPRO CHILE — DOMINIO FINANCIERO · Aritmética monetaria (CLP)
 *
 * El peso chileno no opera con decimales en la práctica de facturación y
 * presupuestos (NCh 1156). Toda suma sucesiva de montos en coma flotante
 * (cantidad * precioUnitario, sumas de partidas, cierres financieros) debe
 * redondearse al peso entero en cada paso para evitar arrastre de error de
 * representación binaria (ej: 0.1 + 0.2 !== 0.3).
 *
 * Mismo criterio que `CalculationEngine` (Math.round) — esta es la fuente
 * única de verdad para no duplicar la regla de redondeo en cada consumidor.
 */

/** Redondea un monto en CLP al peso entero. Nunca devuelve NaN/Infinity. */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

/** Calcula cantidad * precioUnitario y redondea a peso entero. */
export function calcularSubtotal(
  cantidad: number,
  precioUnitario: number,
): number {
  return roundMoney(cantidad * precioUnitario);
}

/** Suma una lista de montos redondeando el acumulado en cada paso. */
export function sumarMontos(valores: number[]): number {
  return valores.reduce(
    (acumulado, valor) => roundMoney(acumulado + roundMoney(valor)),
    0,
  );
}
