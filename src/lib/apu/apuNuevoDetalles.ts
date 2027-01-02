/**
 * Ayudas puras del editor `/dashboard/apu/nuevo` (sin React ni Firestore).
 *
 * - El editor cobraba las herramientas/equipos en el precio unitario
 *   (`APUEngine.calcularAPUDetallado`) pero no las guardaba en `detalles`: al
 *   reabrir el APU el precio no cuadraba con sus líneas.
 * - Cambiar el rendimiento diario no actualizaba la mano de obra ya agregada:
 *   el rendimiento (HD por unidad = 1 / rendimiento diario) quedaba con el valor
 *   del momento en que se agregó cada fila.
 */

import type { HerramientaAPU, ManoObraAPU } from "@/lib/engines/apuEngine";
import type { APUDetail, ResourceSnapshot } from "@/types/apu";

/** Líneas `EQUIPO` para guardar, en el mismo formato que `NuevaPartidaAPUModal`. */
export function detallesEquipoDeHerramientas(
  herramientas: HerramientaAPU[],
  nuevoId: () => string = () => crypto.randomUUID(),
): APUDetail[] {
  return herramientas.map((h) => ({
    id: nuevoId(),
    recurso: {
      recursoId: h.id,
      codigo: "",
      descripcion: h.descripcion,
      categoria: "EQUIPO",
      unidad: h.unidad || "un",
      precioSnapshot: h.precioHerramienta || 0,
    } as ResourceSnapshot,
    rendimiento: h.factorDesgaste || 0,
    factorAjuste: 1,
    subtotal: h.costoUnitario || 0,
  }));
}

/**
 * Propaga el rendimiento diario a todas las filas de mano de obra
 * (`rendimientoHD = 1 / rendimientoDiario`). Con un valor ≤ 0 o no numérico
 * devuelve null: el llamador no cambia nada (evita `Infinity` o negativos).
 */
export function aplicarRendimientoDiario(
  manoObra: ManoObraAPU[],
  rendimientoDiario: number,
): ManoObraAPU[] | null {
  if (!Number.isFinite(rendimientoDiario) || rendimientoDiario <= 0) return null;
  const hd = 1 / rendimientoDiario;
  return manoObra.map((mo) => ({ ...mo, rendimientoHD: hd }));
}
