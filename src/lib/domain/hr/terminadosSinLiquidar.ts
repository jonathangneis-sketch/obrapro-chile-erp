/**
 * Trabajadores que terminaron dentro del período y no tienen su liquidación.
 *
 * El finiquito los deja inactivos y el cierre masivo solo toma activos: sin este
 * aviso, los días trabajados del último mes no llegaban a Previred, al Libro de
 * Remuneraciones Electrónico ni al costo de la obra.
 */
export function terminadosSinLiquidar<
  T extends { id: string; activo?: boolean; fechaTerminoISO?: string },
>(trabajadores: readonly T[], idsLiquidados: ReadonlySet<string>, periodo: string): T[] {
  return trabajadores.filter(
    (t) =>
      t.activo === false &&
      (t.fechaTerminoISO ?? "").startsWith(`${periodo}-`) &&
      !idsLiquidados.has(t.id),
  );
}
