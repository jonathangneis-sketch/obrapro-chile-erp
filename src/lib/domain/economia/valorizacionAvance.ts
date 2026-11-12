/**
 * OBRAPRO CHILE — DOMINIO ECONÓMICO · Valorización del avance (estados de pago)
 *
 * El avance físico de cada partida se valoriza a su precio unitario, que en
 * ObraPro es COSTO DIRECTO (el resultado del APU; el presupuesto maestro suma
 * cantidad × precio unitario como CD y le aplica el cierre encima). Un estado
 * de pago al mandante cobra PRECIO: costo directo más su parte proporcional de
 * costos indirectos, gastos generales, imprevistos y utilidad.
 *
 * Método proporcional (el habitual en contratos por precios unitarios con
 * gastos generales y utilidad como porcentaje): cada componente del cierre del
 * presupuesto se expresa como razón sobre el CD total y se aplica al CD del
 * período. Así, con el 100 % ejecutado se cobra exactamente el precio neto
 * del presupuesto.
 *
 * Antes el estado de pago cobraba solo el costo directo (sin gastos generales
 * ni utilidad).
 */

import type { CierreFinancieroDetallado, ConfiguracionEconomica } from "./tipos";

export interface ValorizacionAvance {
  costoDirecto: number;
  costosIndirectos: number;
  gastosGenerales: number;
  imprevistos: number;
  utilidad: number;
  /** Precio neto del período = suma de lo anterior. */
  neto: number;
  /** Precio neto del presupuesto ÷ costo directo del presupuesto. */
  factorVenta: number;
  /** Trazabilidad: versión y ámbito de la configuración económica usada. */
  configuracion: Pick<ConfiguracionEconomica, "version" | "ambito">;
}

/**
 * Valoriza el costo directo de un período con las proporciones del cierre del
 * presupuesto. Montos en CLP redondeados por componente; el neto es su suma
 * (cuadra con las líneas de la factura).
 */
export function valorizarAvance(
  costoDirectoPeriodo: number,
  cierrePresupuesto: CierreFinancieroDetallado,
): ValorizacionAvance {
  const cd = Math.round(Number.isFinite(costoDirectoPeriodo) ? Math.max(0, costoDirectoPeriodo) : 0);
  const base = cierrePresupuesto.costoDirecto;
  const parte = (monto: number) => (base > 0 ? Math.round((cd * monto) / base) : 0);
  const costosIndirectos = parte(cierrePresupuesto.costosIndirectos.monto);
  const gastosGenerales = parte(cierrePresupuesto.gastosGenerales.monto);
  const imprevistos = parte(cierrePresupuesto.imprevistos.monto);
  const utilidad = parte(cierrePresupuesto.utilidad.monto);
  return {
    costoDirecto: cd,
    costosIndirectos,
    gastosGenerales,
    imprevistos,
    utilidad,
    neto: cd + costosIndirectos + gastosGenerales + imprevistos + utilidad,
    factorVenta: base > 0 ? cierrePresupuesto.subtotalNeto / base : 1,
    configuracion: {
      version: cierrePresupuesto.configuracionAplicada.version,
      ambito: cierrePresupuesto.configuracionAplicada.ambito,
    },
  };
}
