/**
 * OBRAPRO CHILE — Asignación familiar: tabla vigente por período
 *
 * Solo la TABLA y un cálculo puro. NO está conectada a la liquidación: hoy el
 * sistema guarda el tramo y el número de cargas de la ficha
 * (`Trabajador.asignacionFamiliar`) y los envía a Previred, pero no calcula el
 * monto ni lo agrega como haber. Conectarla exige decidir con el contador qué
 * remuneración define el tramo y cómo se prorratea por días trabajados; esa
 * decisión es del dueño y no se inventa aquí.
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
