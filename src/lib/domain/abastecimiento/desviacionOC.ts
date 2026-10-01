/**
 * Escudo financiero de la Orden de Compra.
 *
 * Antes `OrdenCompra.tieneDesviacion` / `mensajeDesviacion` se leían en el hub
 * de abastecimiento ("Sin desviaciones") y en la bandeja de aprobaciones, pero
 * NADIE los escribía: toda OC salía "sin desviación" aunque comprara el triple
 * del presupuesto de la partida. Esta función pura calcula el sobregiro por
 * partida al crear la OC, para que el aprobador lo vea antes de firmar.
 *
 * Regla: para cada partida referenciada por la OC,
 *   exposición = comprometido vigente + incurrido + neto de esta OC
 * y hay desviación si la exposición supera el presupuesto de la partida
 * (cantidad × precio unitario del presupuesto = `subtotal`).
 *
 * Todo en NETO (sin IVA): el presupuesto de obra es neto, y el IVA es crédito
 * fiscal, no costo. Las OC en moneda distinta de CLP no se evalúan (no hay tipo
 * de cambio confiable en la OC) y se informan con `omitida`.
 */

export interface ItemParaDesviacion {
  partidaId?: string | null;
  /** Total NETO de la línea (cantidad × precio − descuento). */
  total: number;
}

export interface PartidaParaDesviacion {
  id: string;
  codigo?: string;
  /** Presupuesto neto de la partida (cantidad × precio unitario). */
  subtotal: number;
  costoComprometido?: number;
  costoIncurridoTotal?: number;
}

export interface DesviacionPartida {
  partidaId: string;
  codigo: string;
  presupuesto: number;
  /** Comprometido + incurrido antes de esta OC. */
  expuestoPrevio: number;
  /** Neto que aporta esta OC a la partida. */
  netoOC: number;
  /** exposición − presupuesto (> 0 = sobregiro). */
  exceso: number;
}

export interface ResultadoDesviacion {
  tieneDesviacion: boolean;
  /** Texto para el aprobador; undefined si no hay desviación. */
  mensajeDesviacion?: string;
  partidas: DesviacionPartida[];
  /** true cuando no se evaluó (moneda no CLP o sin partidas con datos). */
  omitida: boolean;
}

function fmtCLP(n: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

export function evaluarDesviacionOC(
  items: ItemParaDesviacion[],
  partidas: PartidaParaDesviacion[],
  moneda: string = "CLP",
): ResultadoDesviacion {
  if (moneda !== "CLP") {
    return { tieneDesviacion: false, partidas: [], omitida: true };
  }

  const netoPorPartida = new Map<string, number>();
  for (const it of items) {
    if (!it.partidaId) continue;
    const total = Number.isFinite(it.total) ? it.total : 0;
    netoPorPartida.set(
      it.partidaId,
      (netoPorPartida.get(it.partidaId) ?? 0) + total,
    );
  }

  const porId = new Map(partidas.map((p) => [p.id, p]));
  const resultado: DesviacionPartida[] = [];

  for (const [partidaId, netoOC] of netoPorPartida) {
    const p = porId.get(partidaId);
    // Partida inexistente o sin presupuesto cargado: no hay contra qué comparar.
    if (!p || !(p.subtotal > 0)) continue;
    const expuestoPrevio =
      Math.max(0, p.costoComprometido ?? 0) +
      Math.max(0, p.costoIncurridoTotal ?? 0);
    const exceso = expuestoPrevio + netoOC - p.subtotal;
    resultado.push({
      partidaId,
      codigo: p.codigo ?? partidaId,
      presupuesto: p.subtotal,
      expuestoPrevio,
      netoOC,
      exceso,
    });
  }

  const sobregiradas = resultado.filter((d) => d.exceso > 0.5);
  if (sobregiradas.length === 0) {
    return {
      tieneDesviacion: false,
      partidas: resultado,
      omitida: resultado.length === 0,
    };
  }

  const detalle = sobregiradas
    .map(
      (d) =>
        `Partida ${d.codigo}: excede el presupuesto en ${fmtCLP(d.exceso)} (presupuesto ${fmtCLP(d.presupuesto)}, ya expuesto ${fmtCLP(d.expuestoPrevio)}, esta OC ${fmtCLP(d.netoOC)} neto)`,
    )
    .join("; ");

  return {
    tieneDesviacion: true,
    mensajeDesviacion: detalle,
    partidas: resultado,
    omitida: false,
  };
}
