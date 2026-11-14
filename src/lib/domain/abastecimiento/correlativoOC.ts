/**
 * Correlativo de Órdenes de Compra `OC-AAAA-NNNN`.
 *
 * El contador vive en `empresas/{org}/counters/oc`. Si falta (datos migrados,
 * organizaciones antiguas) o cambió el año, partir de 1 chocaría con OC que ya
 * tienen ese número. Por eso el contador se siembra con el mayor correlativo
 * del año que ya exista.
 */
const PATRON = /^OC-(\d{4})-(\d+)$/;

/** Mayor correlativo del año `year` entre los números dados (0 si no hay). */
export function mayorCorrelativoOC(numeros: readonly unknown[], year: number): number {
  let max = 0;
  for (const n of numeros) {
    if (typeof n !== "string") continue;
    const m = PATRON.exec(n.trim());
    if (!m || Number(m[1]) !== year) continue;
    max = Math.max(max, Number(m[2]));
  }
  return max;
}

/**
 * Siguiente correlativo: lo que diga el contador (si es del mismo año) y nunca
 * menos que el mayor existente + 1.
 */
export function siguienteCorrelativoOC(
  contador: { ultimo?: number; year?: number } | null,
  year: number,
  mayorExistente: number,
): number {
  const segunContador =
    contador && contador.year === year && Number.isFinite(contador.ultimo)
      ? Number(contador.ultimo) + 1
      : 1;
  return Math.max(segunContador, mayorExistente + 1);
}
