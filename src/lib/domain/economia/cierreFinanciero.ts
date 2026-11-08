/**
 * OBRAPRO CHILE — DOMINIO ECONÓMICO · Cierre financiero unificado
 *
 * ÚNICA implementación del cierre financiero del sistema.
 * Reemplaza las 3 rutas duplicadas previas (APUEngine.calculateFooter,
 * BudgetEngine.calculateFooter y cálculos inline en páginas), que tenían
 * cascadas inconsistentes.
 *
 * Cascada (convención ObraPro; la NCh 1156 solo ordena partidas, no define estos porcentajes):
 *   Costo Directo
 *     + Gastos Generales (pct sobre base configurable — default CD)
 *     + Imprevistos      (pct sobre base configurable — default CD)
 *     + Utilidad         (pct sobre base configurable — default CD)
 *   = Subtotal Neto
 *     + IVA (19% — DL 825)
 *   = Total Presupuesto
 *
 * Función PURA: sin I/O, sin estado, determinista → testeable y auditable.
 * Montos en CLP redondeados por línea (normativa de facturación).
 */

import {
  BaseCalculo,
  CierreFinancieroDetallado,
  ConfiguracionEconomica,
  ConfiguracionEconomicaError,
  LineaCierre,
  ParametroPorcentual,
} from "./tipos";
import { validarConfiguracionEconomica } from "./defaults";

/** Resuelve el monto de la base de cálculo según acumulados previos. */
function resolverBase(
  base: BaseCalculo,
  costoDirecto: number,
  montoGG: number,
  montoImprevistos: number,
): number {
  switch (base) {
    case "CD":
      return costoDirecto;
    case "CD_GG":
      return costoDirecto + montoGG;
    case "CD_GG_IMPREVISTOS":
      return costoDirecto + montoGG + montoImprevistos;
  }
}

function calcularLinea(
  param: ParametroPorcentual,
  montoBase: number,
): LineaCierre {
  return {
    pct: param.pct,
    base: param.base,
    montoBase,
    monto: Math.round(montoBase * (param.pct / 100)),
  };
}

/**
 * Calcula el cierre financiero completo de un presupuesto.
 *
 * @param costoDirecto  Suma de partidas (CLP, neto).
 * @param config        Configuración económica vigente (versionada).
 * @returns             Cierre detallado con snapshot de la config aplicada.
 * @throws ConfiguracionEconomicaError si el CD o la config son inválidos.
 *
 * Nota de orden: GG se calcula siempre primero (su base solo puede ser CD);
 * imprevistos puede depender de GG; utilidad puede depender de ambos.
 */
export function calcularCierreFinanciero(
  costoDirecto: number,
  config: ConfiguracionEconomica,
): CierreFinancieroDetallado {
  if (!Number.isFinite(costoDirecto) || costoDirecto < 0) {
    throw new ConfiguracionEconomicaError(
      "COSTO_DIRECTO_INVALIDO",
      "costoDirecto",
      `Costo directo inválido: ${costoDirecto}.`,
    );
  }
  validarConfiguracionEconomica(config);

  // 1. Gastos Generales — base efectiva siempre CD (es la primera línea).
  const gastosGenerales = calcularLinea(
    { ...config.gastosGenerales, base: "CD" },
    costoDirecto,
  );

  // 2. Imprevistos — base configurable (CD o CD+GG).
  const imprevistos = calcularLinea(
    config.imprevistos,
    resolverBase(
      config.imprevistos.base,
      costoDirecto,
      gastosGenerales.monto,
      0,
    ),
  );

  // 3. Utilidad — base configurable (CD, CD+GG o CD+GG+Imprevistos).
  const utilidad = calcularLinea(
    config.utilidad,
    resolverBase(
      config.utilidad.base,
      costoDirecto,
      gastosGenerales.monto,
      imprevistos.monto,
    ),
  );

  // 4. Subtotal Neto → IVA → Total (DL 825).
  const subtotalNeto =
    Math.round(costoDirecto) +
    gastosGenerales.monto +
    imprevistos.monto +
    utilidad.monto;
  const montoIva = Math.round(subtotalNeto * (config.ivaPct / 100));

  return {
    costoDirecto: Math.round(costoDirecto),
    gastosGenerales,
    imprevistos,
    utilidad,
    subtotalNeto,
    ivaPct: config.ivaPct,
    montoIva,
    totalPresupuesto: subtotalNeto + montoIva,
    configuracionAplicada: {
      version: config.version,
      ambito: config.ambito,
      gastosGenerales: config.gastosGenerales,
      imprevistos: config.imprevistos,
      utilidad: config.utilidad,
      ivaPct: config.ivaPct,
    },
  };
}

/**
 * Costo de mano de obra con leyes sociales (CT · DL 3.500 · Ley 16.744):
 * costo = jornal × rendimiento × (1 + leyesSocialesPct)
 * Centralizado aquí para que APUEngine/APUService usen la misma regla.
 */
export function aplicarLeyesSociales(
  costoBase: number,
  leyesSocialesPct: number,
): number {
  return costoBase * (1 + leyesSocialesPct);
}
