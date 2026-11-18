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

import { IVA_TASA, IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";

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

/** IVA de un neto afecto: round(neto × IVA_TASA). Fuente única. */
export function ivaDesdeNeto(neto: number): number {
  return roundMoney(neto * IVA_TASA);
}

/**
 * Bruto → neto + IVA (boletas y totales con IVA incluido). Neto = round(bruto/1,19)
 * e IVA = RESIDUO (bruto - neto) para que neto + IVA cierre exacto en el bruto.
 */
export function desglosarBruto(bruto: number): { neto: number; iva: number } {
  const neto = roundMoney(bruto / IVA_DIVISOR_BRUTO);
  return { neto, iva: roundMoney(bruto) - neto };
}

/** Suma una lista de montos redondeando el acumulado en cada paso. */
export function sumarMontos(valores: number[]): number {
  return valores.reduce(
    (acumulado, valor) => roundMoney(acumulado + roundMoney(valor)),
    0,
  );
}
