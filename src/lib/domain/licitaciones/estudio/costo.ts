/**
 * Costo propio de una oferta a partir de un presupuesto existente.
 *
 * Costo propio = costo directo × (1 + GG % + imprevistos %), sin utilidad: la
 * utilidad es lo que el estudio de precio decide. Los porcentajes los entrega
 * quien estudia la oferta (no hay valores por defecto: dependen de la empresa
 * y de las bases).
 */
import { montoPartida, type PartidaPresupuesto } from "../../presupuesto/tipos";

export interface ResultadoCostoDirecto {
  costoDirecto: number;
  partidas: number;
  /** Partidas excluidas por tener monto inválido (no numérico o negativo). */
  invalidas: number;
}

export function costoDirectoDePartidas(partidas: PartidaPresupuesto[]): ResultadoCostoDirecto {
  let total = 0;
  let validas = 0;
  let invalidas = 0;
  for (const p of partidas) {
    const m = montoPartida(p);
    if (Number.isFinite(m) && m >= 0) {
      total += m;
      validas++;
    } else invalidas++;
  }
  return { costoDirecto: Math.round(total), partidas: validas, invalidas };
}

export type ErrorCosto = "SIN_COSTO_DIRECTO" | "PORCENTAJE_INVALIDO";

export function costoPropioDesde(costoDirecto: number, ggPct: number, imprevistosPct: number): { costoPropio?: number; error?: ErrorCosto } {
  if (!(costoDirecto > 0)) return { error: "SIN_COSTO_DIRECTO" };
  if (![ggPct, imprevistosPct].every((x) => Number.isFinite(x) && x >= 0 && x <= 100)) return { error: "PORCENTAJE_INVALIDO" };
  return { costoPropio: Math.round(costoDirecto * (1 + ggPct / 100 + imprevistosPct / 100)) };
}
