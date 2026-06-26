/**
 * ObraPro Chile — Servicio: Bodega
 * Stateless — orquesta repositorio + derivados
 */

import * as repo from "@/lib/repositories/bodegaRepository";
import type {
  ItemBodega, ItemBodegaInput,
  MovimientoBodega,
  AlertaBodega,
  RecepcionOC,
} from "@/types/bodega";

// ── Re-exports directos ───────────────────────────────────────────────────────

export const subscribeItemsBodega  = repo.subscribeItemsBodega;
export const subscribeMovimientos  = repo.subscribeMovimientos;
export const crearItemBodega       = repo.crearItemBodega;
export const actualizarItemBodega  = repo.actualizarItemBodega;
export const registrarEntrada      = repo.registrarEntrada;
export const registrarSalida       = repo.registrarSalida;
export const registrarAjuste       = repo.registrarAjuste;

// ── Lógica de negocio ─────────────────────────────────────────────────────────

/** Filtra los ítems cuyo stock está en o por debajo del nivel crítico. */
export function calcularAlertas(items: ItemBodega[]): AlertaBodega[] {
  return items
    .filter(i => i.stockActual <= i.stockCritico)
    .map(i => ({
      itemId:       i.id,
      itemNombre:   i.nombre,
      unidad:       i.unidad,
      stockActual:  i.stockActual,
      stockCritico: i.stockCritico,
      deficit:      i.stockCritico - i.stockActual,
    }))
    .sort((a, b) => b.deficit - a.deficit);
}

/** Valor total del inventario al precio de referencia. */
export function calcularValorInventario(items: ItemBodega[]): number {
  return items.reduce((acc, i) => acc + i.stockActual * i.precioUnitarioRef, 0);
}

/** Recepción de OC: delega al repo con organizationId del proyecto actual. */
export async function recibirOC(
  proyectoId: string,
  recepcion: Omit<RecepcionOC, "fechaRecepcion">,
  organizationId: string,
): Promise<void> {
  await repo.procesarRecepcionOC(proyectoId, recepcion, { organizationId });
}
