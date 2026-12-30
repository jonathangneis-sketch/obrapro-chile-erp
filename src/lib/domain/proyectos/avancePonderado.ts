/**
 * Avance físico ponderado por presupuesto (función pura, sin Firestore).
 *
 * El avance real vive en cada partida (`avancePct`, alimentado por el Parte
 * Diario). El avance global es el valor ganado sobre el presupuesto (mismo
 * criterio que `evmService.calcularKpis`):
 *
 *     avance = Σ(subtotal_i × avancePct_i / 100) / Σ(subtotal_i) × 100
 *
 * Vive en `domain/` para que lo usen igual el navegador
 * (`proyectoAvanceService`) y el servidor (`avanceObrasServidor`).
 */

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
