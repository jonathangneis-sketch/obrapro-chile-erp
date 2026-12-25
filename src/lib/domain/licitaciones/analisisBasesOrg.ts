/**
 * Análisis de bases con IA por organización (SEC-04, auditoría 11-dic-2026).
 *
 * Módulo PURO (sin Firebase). El análisis que genera
 * `/api/licitaciones/analizar-bases` vive en
 * `organizaciones/{orgId}/analisis_licitaciones/{licitacionId}`, nunca en el
 * documento global `licitaciones/{id}` que ven todas las organizaciones.
 */

/** Subcolección de cada organización con sus análisis de bases. */
export const SUBCOL_ANALISIS = "analisis_licitaciones";

/**
 * Campos de análisis IA que antes escribía cualquier organización en el
 * documento global. Se descartan al leer ese documento: no se puede saber
 * quién los escribió. `redFlags` NO está aquí: lo calcula la sincronización con
 * Mercado Público (reglas, no IA) y el análisis de la organización lo reemplaza
 * en pantalla cuando existe.
 */
export const CAMPOS_IA_GLOBAL_DESCARTADOS = [
  "basesExtraidas",
  "textoBases",
  "resumenIA",
  "habilitantes",
  "criteriosEvaluacion",
  "analisisIA",
] as const;

export function quitarAnalisisIAGlobal<T extends Record<string, unknown>>(
  data: T,
): Partial<T> {
  const limpio: Record<string, unknown> = { ...data };
  for (const campo of CAMPOS_IA_GLOBAL_DESCARTADOS) delete limpio[campo];
  return limpio as Partial<T>;
}
