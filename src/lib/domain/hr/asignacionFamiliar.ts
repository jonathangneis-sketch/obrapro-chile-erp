/**
 * OBRAPRO CHILE — Asignación familiar: tabla vigente por período
 *
 * Tabla por período y cálculo puro. Desde el 1-ene-2027 (decisión del dueño)
 * se paga en la liquidación como haber NO imponible con el TRAMO y las CARGAS
 * de la ficha (`Trabajador.asignacionFamiliar`), los mismos que se declaran en
 * el archivo Previred (campos 18 y 19): ver `asignacionFamiliarParaLiquidacion`.
 * El tramo no se recalcula con la renta del mes (lo fija la ficha). El monto se
 * paga en proporción a los días remunerados del mes, como la colación y la
 * movilización; el contador puede corregir la línea en la liquidación.
 *
 * Tramos desde el 1-may-2026 (Ley 21.830, art. 4; D.O. 22-06-2026), por carga:
 *   A: renta hasta $649.039           → $22.601
 *   B: sobre $649.039 hasta $947.990  → $13.870
 *   C: sobre $947.990 hasta $1.478.539 → $4.382
 *   D: sobre $1.478.539               → sin derecho
 * Fuentes (consultadas 2026-12-30):
 *  - Previred, indicadores previsionales (rem. diciembre 2026):
 *    https://www.previred.com/indicadores-previsionales/ (coincide con la
 *    verificación del informe legal del 2026-12-11)
 *  - Ley 21.830: https://www.diariooficial.interior.gob.cl/publicaciones/2026/06/22/44481-B/01/2829298.pdf
 *
 * ⚠ ENERO 2027: la misma ley (art. 6) sube los TRAMOS de ingreso en la misma
 * proporción que el ingreso mínimo, por decreto "a más tardar el 15-ene-2027";
 * el artículo no nombra los montos por carga (texto releído el 2026-12-30). Ese
 * decreto no existe a la fecha: NO se inventan los tramos 2027. Para períodos
 * desde 2027-01 la función devuelve los valores de 2026 con
 * `estado = "pendiente_decreto"` y el llamador debe mostrarlo. Al publicarse,
 * agregar la fila nueva a `TABLAS_ASIGNACION_FAMILIAR`.
 */

import type { ItemLiquidacion } from "./itemsLiquidacion";

export type TramoAF = "A" | "B" | "C" | "D";

export interface TablaAsignacionFamiliar {
  /** Primer período "YYYY-MM" en que rige la tabla. */
  desdePeriodo: string;
  /** Límites superiores de renta (inclusive) de los tramos A, B y C, en pesos. */
  limiteA: number;
  limiteB: number;
  limiteC: number;
  /** Monto por carga de cada tramo, en pesos. */
  montoA: number;
  montoB: number;
  montoC: number;
}

export const TABLAS_ASIGNACION_FAMILIAR: readonly TablaAsignacionFamiliar[] = [
  {
    desdePeriodo: "2026-05",
    limiteA: 649_039,
    limiteB: 947_990,
    limiteC: 1_478_539,
    montoA: 22_601,
    montoB: 13_870,
    montoC: 4_382,
  },
];

/** Reajuste previsto por ley cuyo decreto aún no existe (Ley 21.830 art. 6). */
export const REAJUSTE_AF_PENDIENTE = {
  desdePeriodo: "2027-01",
  cargarAntes: "2027-01-15",
} as const;

export type EstadoTablaAF = "vigente" | "pendiente_decreto" | "sin_tabla";

export interface TablaAFResuelta {
  tabla: TablaAsignacionFamiliar | null;
  estado: EstadoTablaAF;
}

/** Tabla que rige un período. Anterior a la primera fila: `sin_tabla` (no se conocen los montos). */
export function resolverTablaAF(periodo: string): TablaAFResuelta {
  if (!/^\d{4}-\d{2}$/.test(periodo)) return { tabla: null, estado: "sin_tabla" };
  const aplicables = TABLAS_ASIGNACION_FAMILIAR.filter((t) => periodo >= t.desdePeriodo);
  if (aplicables.length === 0) return { tabla: null, estado: "sin_tabla" };
  const tabla = aplicables.reduce((a, b) => (b.desdePeriodo > a.desdePeriodo ? b : a));
  const hayReajusteCargado = TABLAS_ASIGNACION_FAMILIAR.some(
    (t) => t.desdePeriodo >= REAJUSTE_AF_PENDIENTE.desdePeriodo && periodo >= t.desdePeriodo,
  );
  const pendiente = periodo >= REAJUSTE_AF_PENDIENTE.desdePeriodo && !hayReajusteCargado;
  return { tabla, estado: pendiente ? "pendiente_decreto" : "vigente" };
}

/** Tramo que corresponde a una renta mensual (límites inclusivos hacia arriba). `null` sin tabla. */
export function tramoAFPorRenta(rentaMensual: number, periodo: string): TramoAF | null {
  const { tabla } = resolverTablaAF(periodo);
  if (!tabla || !Number.isFinite(rentaMensual) || rentaMensual < 0) return null;
  if (rentaMensual <= tabla.limiteA) return "A";
  if (rentaMensual <= tabla.limiteB) return "B";
  if (rentaMensual <= tabla.limiteC) return "C";
  return "D";
}

export interface ResultadoAsignacionFamiliar {
  tramo: TramoAF | null;
  montoPorCarga: number;
  cargas: number;
  /** Monto mensual completo (sin prorrata por días). */
  monto: number;
  estado: EstadoTablaAF;
}

/**
 * Asignación familiar mensual completa: cargas × monto del tramo. Cargas
 * negativas, decimales o no numéricas cuentan como 0 / se truncan al entero.
 * No prorratea por días trabajados.
 */
export function calcularAsignacionFamiliar(params: {
  periodo: string;
  rentaMensual: number;
  cargas: number;
}): ResultadoAsignacionFamiliar {
  const { tabla, estado } = resolverTablaAF(params.periodo);
  const cargas = Number.isFinite(params.cargas) ? Math.max(0, Math.trunc(params.cargas)) : 0;
  if (!tabla) return { tramo: null, montoPorCarga: 0, cargas, monto: 0, estado };
  const tramo = tramoAFPorRenta(params.rentaMensual, params.periodo);
  const montoPorCarga =
    tramo === "A" ? tabla.montoA : tramo === "B" ? tabla.montoB : tramo === "C" ? tabla.montoC : 0;
  return { tramo, montoPorCarga, cargas, monto: montoPorCarga * cargas, estado };
}

/** Concepto de la línea en la liquidación (el LRE la busca por «familiar»). */
export const CONCEPTO_ASIGNACION_FAMILIAR = "Asignación Familiar";
/** Prefijo del id de la línea: permite reemplazarla al recalcular sin tocar las líneas manuales. */
export const ID_ITEM_ASIGNACION_FAMILIAR = "asig-familiar";

export interface AsignacionFamiliarLiquidacion {
  /** Línea de haber no imponible a agregar; `null` si no corresponde pagar nada. */
  item: ItemLiquidacion | null;
  tramo: TramoAF | null;
  cargas: number;
  montoPorCarga: number;
  /** Monto del mes completo (cargas × monto del tramo), antes de la proporción por días. */
  montoMesCompleto: number;
  /** Monto pagado en el período (proporcional a los días remunerados). */
  monto: number;
  estado: EstadoTablaAF;
}

/**
 * Asignación familiar de una liquidación con el tramo y las cargas de la
 * ficha. Tramo "NO", "D" o ausente, o cero cargas → sin línea. El monto del
 * mes se paga en proporción a los días remunerados (máximo 30). Con
 * `estado = "pendiente_decreto"` usa la última tabla publicada y el llamador
 * debe mostrar el aviso (ver `avisoAsignacionFamiliar` en parametrosLiquidacion).
 */
export function asignacionFamiliarParaLiquidacion(params: {
  periodo: string;
  ficha?: { tramo?: string | null; numeroCargas?: number | null } | null;
  diasRemunerados: number;
  idSufijo?: string;
}): AsignacionFamiliarLiquidacion {
  const { tabla, estado } = resolverTablaAF(params.periodo);
  const tramoFicha = params.ficha?.tramo;
  const tramo: TramoAF | null =
    tramoFicha === "A" || tramoFicha === "B" || tramoFicha === "C" || tramoFicha === "D" ? tramoFicha : null;
  const cargasNum = Number(params.ficha?.numeroCargas);
  const cargas = Number.isFinite(cargasNum) ? Math.max(0, Math.trunc(cargasNum)) : 0;
  const montoPorCarga = !tabla
    ? 0
    : tramo === "A"
      ? tabla.montoA
      : tramo === "B"
        ? tabla.montoB
        : tramo === "C"
          ? tabla.montoC
          : 0;
  const montoMesCompleto = montoPorCarga * cargas;
  const dias = Number.isFinite(params.diasRemunerados) ? params.diasRemunerados : 0;
  const proporcion = Math.min(1, Math.max(0, dias / 30));
  const monto = Math.round(montoMesCompleto * proporcion);
  const item: ItemLiquidacion | null =
    monto > 0
      ? {
          id: `${ID_ITEM_ASIGNACION_FAMILIAR}${params.idSufijo ?? ""}`,
          tipo: "haber_no_imponible",
          concepto: CONCEPTO_ASIGNACION_FAMILIAR,
          monto,
        }
      : null;
  return { item, tramo, cargas, montoPorCarga, montoMesCompleto, monto, estado };
}

/** Monto de asignación familiar que trae una liquidación guardada (líneas con ese id o concepto). */
export function montoAsignacionFamiliarDeLiquidacion(
  items: readonly Pick<ItemLiquidacion, "id" | "concepto" | "monto">[] | null | undefined,
): number {
  return Math.round(
    (items ?? [])
      .filter((i) => i.id?.startsWith(ID_ITEM_ASIGNACION_FAMILIAR) || i.concepto === CONCEPTO_ASIGNACION_FAMILIAR)
      .reduce((acc, i) => acc + Math.max(0, Number(i.monto) || 0), 0),
  );
}
