/**
 * ESTUDIOS MVP — RESOURCE MASTER v2
 *
 * PRINCIPIOS:
 * 1. Un recurso = una ficha. El precio no vive en el recurso, vive en su historial.
 * 2. El precio vigente es siempre el más reciente del historial. Nunca hardcodeado.
 */

import { Resource, UnitCode } from "@/types/presupuestos";

export const ResourceMaster = {
  /**
   * Normaliza unidades de medida a códigos estándar UnitCode.
   */
  normalizeUnit(unit: string): UnitCode {
    const u = unit.toLowerCase().trim();
    if (["m", "mt", "mts", "metro", "metros"].includes(u)) return "m";
    if (["m2", "mts2", "metro2"].includes(u)) return "m2";
    if (["m3", "mts3", "metro3"].includes(u)) return "m3";
    if (["kg", "kilo", "kilogramo"].includes(u)) return "kg";
    if (["un", "und", "unidad", "c/u"].includes(u)) return "un";
    if (["gl", "gln", "galon"].includes(u)) return "gl";
    if (["ton", "tonelada"].includes(u)) return "ton";
    if (["lts", "litros", "l"].includes(u)) return "lts";
    return "global";
  },

  /**
   * Obtiene el precio vigente de un recurso (el registro más reciente).
   */
  precioVigente(resource: Resource): number {
    if (!resource.priceHistory || resource.priceHistory.length === 0) return 0;
    // Ordenar por fecha descendente y tomar el primero
    const sorted = [...resource.priceHistory].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    return sorted[0].price;
  },

  /**
   * Crea un objeto Resource base para un nuevo material.
   */
  createResource(
    descripcion: string, 
    category: Resource["category"], 
    unidad: string, 
    precioInicial: number
  ): Resource {
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      category,
      descripcion,
      unidad: this.normalizeUnit(unidad),
      priceHistory: [{ price: precioInicial, date: now, source: "Manual Init" }],
      lastUpdated: now,
      version: 1
    };
  }
};
