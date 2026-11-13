/**
 * Costo propio de una oferta a partir de un presupuesto existente.
 *
 * Costo propio = costo directo + costos indirectos de obra + gastos generales
 * de la empresa + imprevistos, SIN utilidad: la utilidad es lo que el estudio
 * de precio decide. Costos indirectos y gastos generales no son lo mismo (los
 * primeros son de la obra; los segundos, de la empresa) y se muestran por
 * separado.
 *
 * Dos orígenes de los porcentajes:
 *  - `costoPropioDesdeCierre`: la configuración económica de la obra o de la
 *    empresa (la misma que usa el presupuesto y el cobro al mandante).
 *  - `costoPropioDesde`: porcentajes ingresados a mano por quien estudia la
 *    oferta (no hay valores por defecto: dependen de la empresa y de las bases).
 */
import { montoPartida, type PartidaPresupuesto } from "../../presupuesto/tipos";
import { calcularCierreFinanciero } from "../../economia/cierreFinanciero";
import type { ConfiguracionEconomica } from "../../economia/tipos";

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

export type ErrorCosto = "SIN_COSTO_DIRECTO" | "PORCENTAJE_INVALIDO" | "CONFIGURACION_INVALIDA";

export function costoPropioDesde(costoDirecto: number, ggPct: number, imprevistosPct: number): { costoPropio?: number; error?: ErrorCosto } {
  if (!(costoDirecto > 0)) return { error: "SIN_COSTO_DIRECTO" };
  if (![ggPct, imprevistosPct].every((x) => Number.isFinite(x) && x >= 0 && x <= 100)) return { error: "PORCENTAJE_INVALIDO" };
  return { costoPropio: Math.round(costoDirecto * (1 + ggPct / 100 + imprevistosPct / 100)) };
}

/** Autor que deja la configuración semilla de ObraPro (porcentajes sin respaldo). */
const AUTOR_SEMILLA = "sistema";

export interface DetalleCostoPropio {
  costoDirecto: number;
  costosIndirectos: number;
  gastosGenerales: number;
  imprevistos: number;
}

export interface ResultadoCostoDesdeCierre {
  costoPropio?: number;
  detalle?: DetalleCostoPropio;
  /** true si la configuración es la semilla de ObraPro, nunca revisada por la empresa. */
  esSemilla?: boolean;
  /** Versión y ámbito de la configuración usada (trazabilidad). */
  configuracion?: { version: number; ambito: ConfiguracionEconomica["ambito"] };
  error?: ErrorCosto;
}

/**
 * Costo propio con la configuración económica vigente: lo mismo que el
 * presupuesto de la obra, sin la utilidad. Se calcula con el motor del cierre
 * (utilidad en 0) para que los montos coincidan con los del presupuesto.
 */
export function costoPropioDesdeCierre(costoDirecto: number, config: ConfiguracionEconomica): ResultadoCostoDesdeCierre {
  if (!(costoDirecto > 0)) return { error: "SIN_COSTO_DIRECTO" };
  try {
    const cierre = calcularCierreFinanciero(costoDirecto, { ...config, utilidad: { pct: 0, base: "CD" } });
    const detalle: DetalleCostoPropio = {
      costoDirecto: cierre.costoDirecto,
      costosIndirectos: cierre.costosIndirectos.monto,
      gastosGenerales: cierre.gastosGenerales.monto,
      imprevistos: cierre.imprevistos.monto,
    };
    return {
      costoPropio: cierre.subtotalNeto,
      detalle,
      esSemilla: config.actualizadoPor === AUTOR_SEMILLA,
      configuracion: { version: config.version, ambito: config.ambito },
    };
  } catch {
    return { error: "CONFIGURACION_INVALIDA" };
  }
}
