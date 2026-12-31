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

const CATEGORIA_DE_GASTO: Record<string, string> = {
  materiales: "MATERIALES",
  equipos: "EQUIPOS",
  mano_obra: "MANO_OBRA",
  subcontratos: "SUBCONTRATO",
  gastos_generales: "INDIRECTO",
  impuestos: "INDIRECTO",
};

/**
 * Facturas y boletas de la obra que no vienen de una orden de compra
 * (subcontratos, servicios, fletes) como costo incurrido. No tienen asiento en
 * el libro de costos: sin sumarlas, una obra con 40 % de subcontratos mostraba
 * la mitad del costo real. Las que traen `ocId` ya entraron por bodega: sumarlas
 * contaría dos veces el mismo material (misma regla de `calcularResumenCostos`).
 * Excepción: una OC en UF o dólares entra a bodega sin costo, así que su factura
 * en pesos es el único registro (`ordenesEnOtraMoneda`).
 */
export function asientosDeGastos(
  gastos: readonly { categoria?: string; montoNeto?: number; ocId?: string }[],
  ocsEnOtraMoneda: ReadonlySet<string> = new Set(),
): AsientoCosto[] {
  return gastos
    .filter((g) => (!g.ocId || ocsEnOtraMoneda.has(g.ocId)) && Number.isFinite(g.montoNeto))
    .map((g) => ({
      tipo: "INCURRIDO",
      categoria: CATEGORIA_DE_GASTO[g.categoria ?? ""] ?? "OTRO",
      montoNeto: g.montoNeto as number,
    }));
}

/** OC en UF o dólares: no guardan tipo de cambio, así que sus montos nunca se suman como pesos. */
export function ordenesEnOtraMoneda(ocs: readonly { id?: string; moneda?: string }[]): Set<string> {
  return new Set(ocs.filter((o) => o.id && (o.moneda ?? "CLP") !== "CLP").map((o) => o.id as string));
}
