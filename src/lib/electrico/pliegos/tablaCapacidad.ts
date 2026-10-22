/**
 * RIC N°04 — Tabla N°4.4: capacidad de transporte de corriente de conductores
 * de cobre aislados, cables para tendido fijo (A, tensiones ≤ 1 kV).
 *
 * Datos transcritos del Pliego Técnico Normativo RIC N°04 (SEC, Res. Ex.
 * N°33.877 de 2020, Decreto N°8/2019) y cargados por extracción de texto del
 * PDF oficial; no editar a mano sin contrastar con el pliego.
 *
 * Métodos de instalación (nota e de la tabla):
 *  A1  hasta 3 monopolares con carga en ductos embutidos en paredes
 *  A2  multiconductor (3 con carga) en ductos embutidos en paredes
 *  B1  hasta 3 monopolares en ductos o bandejas adosadas a paredes
 *  B2  multiconductor (3 con carga) en ductos o bandejas adosadas a paredes
 *  D1  mono/multiconductor en ductos enterrados (ambiente de referencia 20 °C)
 *  D2  cables con cubierta directamente enterrados (ambiente de referencia 20 °C)
 *  E   multiconductor al aire, escalerillas, canastillos o bandejas perforadas
 *  F   monoconductores en contacto, disposición plana, al aire/escalerillas
 * Temperatura ambiente de referencia 30 °C (20 °C en D1/D2).
 */

export type MetodoInstalacionRIC = "A1" | "A2" | "B1" | "B2" | "D1" | "D2" | "E" | "F";
export type FamiliaAislacion = "70C" | "90C";

export interface FilaCapacidad70 {
  seccionMm2: number;
  A1: number;
  B1: number;
  E: number;
}
export type FilaCapacidad90 = { seccionMm2: number } & Record<MetodoInstalacionRIC, number | null>;

/** Familia 70 °C: H07V, H07Z1, THWN, NYIFY, acometida. Métodos A1, B1 y E. */
export const CAPACIDAD_70C: FilaCapacidad70[] = [
  { seccionMm2: 1.5, A1: 14, B1: 16, E: 19 },
  { seccionMm2: 2.5, A1: 18, B1: 21, E: 24 },
  { seccionMm2: 4, A1: 24, B1: 28, E: 31 },
  { seccionMm2: 6, A1: 31, B1: 36, E: 43 },
  { seccionMm2: 10, A1: 42, B1: 50, E: 60 },
  { seccionMm2: 16, A1: 56, B1: 68, E: 80 },
  { seccionMm2: 25, A1: 73, B1: 89, E: 101 },
  { seccionMm2: 35, A1: 89, B1: 110, E: 126 },
  { seccionMm2: 50, A1: 108, B1: 134, E: 153 },
  { seccionMm2: 70, A1: 136, B1: 171, E: 196 },
  { seccionMm2: 95, A1: 164, B1: 207, E: 238 },
  { seccionMm2: 120, A1: 188, B1: 239, E: 276 },
  { seccionMm2: 150, A1: 216, B1: 262, E: 319 },
  { seccionMm2: 185, A1: 245, B1: 296, E: 364 },
  { seccionMm2: 240, A1: 286, B1: 346, E: 430 },
  { seccionMm2: 300, A1: 328, B1: 394, E: 497 },
];

/** Familia 90 °C: THHN, RV, RV-K, RZ1, RZ1-K. */
export const CAPACIDAD_90C: FilaCapacidad90[] = [
  { seccionMm2: 1.5, A1: 17, A2: 17, B1: 18, B2: 19, D1: 19, D2: 23, E: 19, F: null },
  { seccionMm2: 2.5, A1: 23, A2: 22, B1: 24, B2: 24, D1: 33, D2: 38, E: 32, F: null },
  { seccionMm2: 4, A1: 31, A2: 30, B1: 37, B2: 35, D1: 42, D2: 59, E: 42, F: 42 },
  { seccionMm2: 6, A1: 40, A2: 38, B1: 48, B2: 44, D1: 52, D2: 74, E: 54, F: 55 },
  { seccionMm2: 10, A1: 54, A2: 51, B1: 66, B2: 60, D1: 68, D2: 98, E: 75, F: 77 },
  { seccionMm2: 16, A1: 73, A2: 68, B1: 88, B2: 80, D1: 89, D2: 126, E: 100, F: 105 },
  { seccionMm2: 25, A1: 95, A2: 89, B1: 117, B2: 105, D1: 113, D2: 161, E: 127, F: 141 },
  { seccionMm2: 35, A1: 117, A2: 109, B1: 144, B2: 128, D1: 136, D2: 194, E: 158, F: 176 },
  { seccionMm2: 50, A1: 141, A2: 130, B1: 175, B2: 154, D1: 159, D2: 230, E: 192, F: 216 },
  { seccionMm2: 70, A1: 179, A2: 164, B1: 222, B2: 194, D1: 197, D2: 282, E: 246, F: 279 },
  { seccionMm2: 95, A1: 216, A2: 197, B1: 269, B2: 233, D1: 232, D2: 339, E: 298, F: 342 },
  { seccionMm2: 120, A1: 249, A2: 227, B1: 312, B2: 268, D1: 263, D2: 386, E: 346, F: 400 },
  { seccionMm2: 150, A1: 285, A2: 259, B1: 342, B2: 300, D1: 296, D2: 431, E: 399, F: 464 },
  { seccionMm2: 185, A1: 324, A2: 295, B1: 384, B2: 340, D1: 332, D2: 486, E: 456, F: 533 },
  { seccionMm2: 240, A1: 380, A2: 346, B1: 450, B2: 398, D1: 382, D2: 563, E: 538, F: 634 },
  { seccionMm2: 300, A1: 435, A2: 396, B1: 514, B2: 455, D1: 431, D2: 629, E: 621, F: 736 },
];
