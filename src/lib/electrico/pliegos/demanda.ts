/**
 * RIC N°03 — demanda de alimentadores.
 *
 * Tabla N°3.1 (factores de demanda) aplica SOLO a alimentadores de
 * alumbrado (RIC N°03, 6.3). La fuerza y la climatización se dimensionan
 * según RIC N°07 (motores: 1,25 × In, etc.) y la recarga de vehículos
 * eléctricos según RIC N°15. Los factores no se aplican a subalimentadores ni
 * a circuitos finales donde la carga puede estar presente más de 15 minutos.
 */

export type TipoConsumidorN03 =
  | "CASA_HABITACION"
  | "HOSPITAL"
  | "HOTEL"
  | "BODEGA"
  | "SERVICIOS_COMUNES"
  | "COMERCIAL_OFICINA"
  | "OTRO";

/** Tramos [ancho kW, factor] acumulativos — Tabla N°3.1. */
export const TABLA_3_1: Record<TipoConsumidorN03, Array<[number, number]>> = {
  CASA_HABITACION: [
    [3, 1],
    [117, 0.35], // «desde 3 a 120 kW»
    [Infinity, 0.25],
  ],
  HOSPITAL: [
    [50, 0.4],
    [Infinity, 0.2],
  ],
  HOTEL: [
    [20, 0.5],
    [80, 0.4], // «desde 20,1 a 100 kW»
    [Infinity, 0.3],
  ],
  BODEGA: [
    [12.5, 1],
    [Infinity, 0.5],
  ],
  SERVICIOS_COMUNES: [[Infinity, 1]],
  COMERCIAL_OFICINA: [
    [50, 1],
    [Infinity, 0.8],
  ],
  OTRO: [[Infinity, 1]],
};

/** Demanda (W) de una carga de ALUMBRADO instalada (W), según Tabla 3.1. */
export function demandaAlumbradoW(
  potenciaInstaladaW: number,
  tipo: TipoConsumidorN03,
): number {
  if (potenciaInstaladaW <= 0) return 0;
  let restanteKw = potenciaInstaladaW / 1000;
  let demandaKw = 0;
  for (const [anchoKw, factor] of TABLA_3_1[tipo]) {
    if (restanteKw <= 0) break;
    const tramo = Math.min(restanteKw, anchoKw);
    demandaKw += tramo * factor;
    restanteKw -= tramo;
  }
  return demandaKw * 1000;
}

/**
 * Tabla N°3.2 — factor de simultaneidad para alimentadores de alumbrado de
 * conjuntos de viviendas con un único empalme (condominios, parcelaciones).
 * n ≤ 3 → 1; tabulado hasta 21; sobre 21: (15,3 + (n − 21) · 0,5) / n.
 */
const FS_VIVIENDAS: number[] = [
  1, 1, 1, 0.95, 0.92, 0.9, 0.89, 0.88, 0.87, 0.85, 0.84, 0.83, 0.82, 0.81,
  0.79, 0.78, 0.77, 0.76, 0.75, 0.74, 0.73,
];

export function factorSimultaneidadViviendas(nViviendas: number): number {
  const n = Math.floor(nViviendas);
  if (n <= 1) return 1;
  if (n <= 21) return FS_VIVIENDAS[n - 1];
  return (15.3 + (n - 21) * 0.5) / n;
}

/**
 * Demanda de alumbrado de un conjunto de n viviendas idénticas (W): demanda
 * individual de cada vivienda × n × Fs(n).
 */
export function demandaConjuntoViviendasW(
  potenciaPorViviendaW: number,
  nViviendas: number,
): number {
  const porVivienda = demandaAlumbradoW(potenciaPorViviendaW, "CASA_HABITACION");
  return porVivienda * nViviendas * factorSimultaneidadViviendas(nViviendas);
}
