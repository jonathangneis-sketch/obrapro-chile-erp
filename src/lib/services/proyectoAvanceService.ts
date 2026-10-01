/**
 * Avance físico de un proyecto, derivado de `proyectos/{id}/presupuesto_partidas`.
 *
 * El documento `proyectos/{id}` tiene un campo `avance` que NADIE escribe: el
 * avance real vive en cada partida (`avancePct`, alimentado por el Parte
 * Diario). Por eso el Centro de Operaciones, el Portafolio y el Resumen
 * mostraban 0 % para todas las obras. El avance global es el valor ganado
 * sobre el presupuesto (mismo criterio que `evmService.calcularKpis`):
 *
 *     avance = Σ(subtotal_i × avancePct_i / 100) / Σ(subtotal_i) × 100
 */

import { presupuestoMaestroService } from "./presupuestoMaestroService";

export interface PartidaAvance {
  subtotal?: number;
  avancePct?: number;
}

/**
 * Avance ponderado por presupuesto, 0–100 con una decimal. `null` si no hay
 * partidas con presupuesto (no hay base para afirmar ni 0 % ni nada).
 */
export function avancePonderado(partidas: PartidaAvance[]): number | null {
  let bac = 0;
  let ev = 0;
  for (const p of partidas) {
    const sub = typeof p.subtotal === "number" && p.subtotal > 0 ? p.subtotal : 0;
    const pct = Math.min(100, Math.max(0, typeof p.avancePct === "number" ? p.avancePct : 0));
    bac += sub;
    ev += sub * (pct / 100);
  }
  if (bac <= 0) return null;
  return Math.round((ev / bac) * 1000) / 10;
}

/** Lee las partidas del proyecto y devuelve su avance físico, o null sin presupuesto / ante error. */
export async function calcularAvanceFisico(proyectoId: string): Promise<number | null> {
  try {
    return avancePonderado(await presupuestoMaestroService.listPartidas(proyectoId));
  } catch (err) {
    console.warn(`[proyectoAvance] no se pudo leer el presupuesto de ${proyectoId}:`, err);
    return null;
  }
}

/**
 * Avance de varios proyectos en paralelo (acotado): devuelve un mapa id → avance
 * solo para los que tienen base de cálculo.
 */
export async function calcularAvancesFisicos(
  ids: string[],
  maximo = 25,
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const lote = ids.slice(0, maximo);
  const resultados = await Promise.all(lote.map((id) => calcularAvanceFisico(id)));
  lote.forEach((id, i) => {
    const v = resultados[i];
    if (v !== null) out.set(id, v);
  });
  return out;
}
