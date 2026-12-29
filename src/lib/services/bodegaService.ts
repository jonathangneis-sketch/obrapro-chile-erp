/**
 * ObraPro Chile — Servicio: Bodega
 * Stateless — orquesta repositorio + derivados
 */

import * as repo from "@/lib/repositories/bodegaRepository";
import type {
  ItemBodega,
  AlertaBodega,
} from "@/types/bodega";

// ── Re-exports directos ───────────────────────────────────────────────────────

// Solo lectura/suscripción. Las escrituras de bodega viven en
// `@/app/actions/bodegaActions` (Admin SDK, transaccional).
export const getItemsBodega = repo.getItemsBodega;
export const subscribeItemsBodega = repo.subscribeItemsBodega;
export const subscribeMovimientos = repo.subscribeMovimientos;

// ── Lógica de negocio ─────────────────────────────────────────────────────────

/** Filtra los ítems cuyo stock está en o por debajo del nivel crítico. */
export function calcularAlertas(items: ItemBodega[]): AlertaBodega[] {
  return items
    .filter((i) => i.stockActual <= i.stockCritico)
    .map((i) => ({
      itemId: i.id,
      itemNombre: i.nombre,
      unidad: i.unidad,
      stockActual: i.stockActual,
      stockCritico: i.stockCritico,
      deficit: i.stockCritico - i.stockActual,
    }))
    .sort((a, b) => b.deficit - a.deficit);
}

/**
 * Valor total del inventario. Usa el costo promedio ponderado cuando existe y
 * cae al precio de la última compra en fichas antiguas (misma regla que la
 * pantalla de Inventario Valorizado).
 */
export function calcularValorInventario(items: ItemBodega[]): number {
  return items.reduce((acc, i) => {
    const costo = i.costoPromedio && i.costoPromedio > 0 ? i.costoPromedio : i.precioUnitarioRef;
    return acc + Math.max(0, i.stockActual) * (costo || 0);
  }, 0);
}
