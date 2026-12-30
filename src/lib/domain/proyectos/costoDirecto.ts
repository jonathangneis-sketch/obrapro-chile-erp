/**
 * Costo directo de la obra que no está asignado a ninguna partida.
 *
 * El CPI sumaba solo `costoIncurridoTotal` de las partidas: una liquidación de
 * sueldo sin partida quedaba en el libro de costos de la obra pero fuera del
 * índice, y la obra se veía más barata de lo que era.
 *
 * Qué entra:
 *  - Solo INCURRIDO (lo comprometido todavía no es costo real).
 *  - Todas las categorías menos INDIRECTO: el valor ganado se mide contra el
 *    costo directo del presupuesto, y los gastos generales van aparte en el
 *    cierre. Hoy ningún módulo registra INDIRECTO; el filtro evita mezclarlos
 *    cuando exista. Las liquidaciones entran todas como MANO_OBRA: si alguien
 *    de gastos generales (p. ej. la jefatura de obra) está asignado a la obra,
 *    su sueldo cuenta aquí hasta que el libro permita separarlo.
 *  - Asientos sin partida, o con una partida que ya no está en el presupuesto.
 */
export interface AsientoCosto {
  tipo: string;
  categoria: string;
  partidaId?: string;
  montoNeto: number;
}

export function costoDirectoSinPartida(
  asientos: readonly AsientoCosto[],
  idsPartidas: ReadonlySet<string>,
): number {
  return asientos.reduce(
    (s, a) =>
      a.tipo === "INCURRIDO" &&
      a.categoria !== "INDIRECTO" &&
      !(a.partidaId && idsPartidas.has(a.partidaId)) &&
      Number.isFinite(a.montoNeto)
        ? s + a.montoNeto
        : s,
    0,
  );
}
