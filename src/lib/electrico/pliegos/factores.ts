/**
 * RIC N°04 — factores de corrección de la capacidad de transporte.
 *
 * Tabla N°4.6 (cantidad de conductores activos en un mismo ducto/cable) y
 * Tabla N°4.7 (temperatura ambiente; del suelo en instalaciones subterráneas).
 * Ic = It × fn × ft   (RIC N°04, 6.2.6)
 *
 * Nota 6.2.4: en circuitos trifásicos no se cuenta el neutro como cuarto
 * conductor y el conductor de tierra de protección nunca se cuenta.
 */

import type { FamiliaAislacion, MetodoInstalacionRIC } from "./tablaCapacidad";

/** Tabla 4.6. Hasta 3 conductores con carga: sin reducción. */
export function factorAgrupamiento(conductoresActivos: number): number {
  if (conductoresActivos <= 3) return 1;
  if (conductoresActivos <= 6) return 0.8;
  if (conductoresActivos <= 24) return 0.7;
  if (conductoresActivos <= 42) return 0.6;
  return 0.5;
}

interface FilaTemperatura {
  min: number;
  max: number;
  f70: number;
  f90: number;
  f90Enterrado: number;
}

/** Tabla 4.7. La columna «enterrado» aplica a los métodos D1 y D2 (90 °C). */
const TABLA_4_7: FilaTemperatura[] = [
  { min: 5, max: 10, f70: 1.22, f90: 1.15, f90Enterrado: 1.07 },
  { min: 11, max: 15, f70: 1.17, f90: 1.12, f90Enterrado: 1.04 },
  { min: 16, max: 20, f70: 1.12, f90: 1.08, f90Enterrado: 1.0 },
  { min: 21, max: 25, f70: 1.06, f90: 1.04, f90Enterrado: 0.96 },
  { min: 26, max: 30, f70: 1.0, f90: 1.0, f90Enterrado: 0.93 },
  { min: 31, max: 35, f70: 0.94, f90: 0.96, f90Enterrado: 0.89 },
  { min: 36, max: 40, f70: 0.87, f90: 0.91, f90Enterrado: 0.85 },
  { min: 41, max: 45, f70: 0.79, f90: 0.87, f90Enterrado: 0.8 },
  { min: 46, max: 50, f70: 0.71, f90: 0.82, f90Enterrado: 0.76 },
  { min: 51, max: 55, f70: 0.61, f90: 0.76, f90Enterrado: 0.71 },
  { min: 56, max: 60, f70: 0.5, f90: 0.71, f90Enterrado: 0.65 },
];

/**
 * Factor ft de la Tabla 4.7. Fuera del rango tabulado (<5 °C o >60 °C) se usa
 * el valor del extremo más cercano y la capa superior debe advertirlo.
 */
export function factorTemperatura(
  familia: FamiliaAislacion,
  metodo: MetodoInstalacionRIC,
  temperaturaC: number,
): number {
  const fila =
    TABLA_4_7.find((f) => temperaturaC >= f.min && temperaturaC <= f.max) ??
    (temperaturaC < 5 ? TABLA_4_7[0] : TABLA_4_7[TABLA_4_7.length - 1]);
  if (familia === "70C") return fila.f70;
  return metodo === "D1" || metodo === "D2" ? fila.f90Enterrado : fila.f90;
}

export const TEMPERATURA_MAX_TABULADA_C = 60;
