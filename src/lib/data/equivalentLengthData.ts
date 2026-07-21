/**
 * REGULATORY DATA: EQUIVALENT LENGTH METHOD (RIDAA Chile — Método de Longitud Equivalente)
 * Reference: RIDAA Anexo N°4, NCh 2485 — Tablas de Piezas Especiales
 *
 * Each fitting type has a lookup table mapping nominal diameter (mm) to
 * the equivalent straight-pipe length in meters (m).
 *
 * Version: 2026.1
 */

// ── Fitting Type Identifiers ──
export type FittingType =
  | "codo_90"
  | "codo_45"
  | "tee_directo"
  | "tee_derivacion"
  | "valvula_bola"
  | "valvula_compuerta"
  | "valvula_retencion"
  | "llave_paso"
  | "reduccion"
  | "union_americana";

export interface FittingDefinition {
  id: FittingType;
  nombre: string;
  descripcion: string;
  /** Equivalent length in meters indexed by nominal diameter (mm) */
  longitudEquivalente: Record<number, number>;
}

/**
 * Per-segment fitting count used by the hydraulic engine.
 * Keys are FittingType, values are integer counts.
 */
export type FittingCount = Partial<Record<FittingType, number>>;

// ── RIDAA Equivalent Length Tables (meters) ──
// Diameters: 13, 19, 25, 32, 38, 50, 63, 75, 110 mm
export const PIEZAS_ESPECIALES: FittingDefinition[] = [
  {
    id: "codo_90",
    nombre: "Codo 90°",
    descripcion: "Cambio de dirección a 90 grados",
    longitudEquivalente: {
      13: 0.5,
      19: 0.7,
      25: 0.8,
      32: 1.0,
      38: 1.2,
      50: 1.5,
      63: 2.0,
      75: 2.5,
      110: 3.5,
    },
  },
  {
    id: "codo_45",
    nombre: "Codo 45°",
    descripcion: "Cambio de dirección a 45 grados",
    longitudEquivalente: {
      13: 0.3,
      19: 0.4,
      25: 0.5,
      32: 0.6,
      38: 0.7,
      50: 0.8,
      63: 1.1,
      75: 1.3,
      110: 1.8,
    },
  },
  {
    id: "tee_directo",
    nombre: "Tee Paso Directo",
    descripcion: "Derivación en T — flujo directo sin desvío",
    longitudEquivalente: {
      13: 0.3,
      19: 0.4,
      25: 0.5,
      32: 0.7,
      38: 0.8,
      50: 1.0,
      63: 1.3,
      75: 1.6,
      110: 2.3,
    },
  },
  {
    id: "tee_derivacion",
    nombre: "Tee Derivación",
    descripcion: "Derivación en T — flujo desviado 90° por la rama",
    longitudEquivalente: {
      13: 0.8,
      19: 1.0,
      25: 1.5,
      32: 2.0,
      38: 2.5,
      50: 3.0,
      63: 4.0,
      75: 5.0,
      110: 7.0,
    },
  },
  {
    id: "valvula_bola",
    nombre: "Válvula de Bola",
    descripcion: "Válvula de apertura rápida — paso completo",
    longitudEquivalente: {
      13: 0.1,
      19: 0.2,
      25: 0.2,
      32: 0.3,
      38: 0.3,
      50: 0.4,
      63: 0.5,
      75: 0.6,
      110: 0.9,
    },
  },
  {
    id: "valvula_compuerta",
    nombre: "Válvula de Compuerta",
    descripcion: "Válvula de compuerta abierta — mínima resistencia",
    longitudEquivalente: {
      13: 0.1,
      19: 0.15,
      25: 0.2,
      32: 0.25,
      38: 0.3,
      50: 0.35,
      63: 0.5,
      75: 0.6,
      110: 0.8,
    },
  },
  {
    id: "valvula_retencion",
    nombre: "Válvula de Retención",
    descripcion: "Válvula check — flujo unidireccional",
    longitudEquivalente: {
      13: 1.5,
      19: 2.0,
      25: 2.5,
      32: 3.5,
      38: 4.0,
      50: 5.0,
      63: 6.5,
      75: 8.0,
      110: 12.0,
    },
  },
  {
    id: "llave_paso",
    nombre: "Llave de Paso",
    descripcion: "Llave de corte individual para artefacto",
    longitudEquivalente: {
      13: 3.5,
      19: 5.0,
      25: 7.0,
      32: 9.0,
      38: 11.0,
      50: 14.0,
      63: 17.0,
      75: 21.0,
      110: 30.0,
    },
  },
  {
    id: "reduccion",
    nombre: "Reducción",
    descripcion: "Cambio de diámetro concéntrico o excéntrico",
    longitudEquivalente: {
      13: 0.2,
      19: 0.3,
      25: 0.4,
      32: 0.5,
      38: 0.6,
      50: 0.8,
      63: 1.0,
      75: 1.2,
      110: 1.7,
    },
  },
  {
    id: "union_americana",
    nombre: "Unión Americana",
    descripcion: "Unión desmontable para mantenimiento",
    longitudEquivalente: {
      13: 0.1,
      19: 0.15,
      25: 0.2,
      32: 0.3,
      38: 0.3,
      50: 0.4,
      63: 0.5,
      75: 0.6,
      110: 0.8,
    },
  },
];

/**
 * Lookup the equivalent length in meters for a given fitting type and diameter.
 * Falls back to the nearest smaller diameter if exact match is not found.
 */
export function getEquivalentLength(
  fittingId: FittingType,
  diametroNominalMm: number,
): number {
  const fitting = PIEZAS_ESPECIALES.find((p) => p.id === fittingId);
  if (!fitting) return 0;

  // Exact match first
  if (fitting.longitudEquivalente[diametroNominalMm] !== undefined) {
    return fitting.longitudEquivalente[diametroNominalMm];
  }

  // Fallback: find nearest lower diameter
  const diameters = Object.keys(fitting.longitudEquivalente)
    .map(Number)
    .sort((a, b) => a - b);

  const nearest = diameters.filter((d) => d <= diametroNominalMm).pop();
  if (nearest !== undefined) {
    return fitting.longitudEquivalente[nearest];
  }

  // If all diameters are larger, return smallest
  return fitting.longitudEquivalente[diameters[0]] ?? 0;
}

/**
 * Calculates total equivalent length for a set of fittings at a given diameter.
 */
export function calculateTotalEquivalentLength(
  fittings: FittingCount,
  diametroNominalMm: number,
): number {
  let total = 0;
  for (const [type, count] of Object.entries(fittings)) {
    if (count && count > 0) {
      total +=
        getEquivalentLength(type as FittingType, diametroNominalMm) * count;
    }
  }
  return total;
}

/**
 * Returns all fittings from a FittingCount as BOM-ready items.
 */
export function fittingsToBOMItems(
  fittings: FittingCount,
  diametroNominalMm: number,
): { nombre: string; cantidad: number; diametroMm: number }[] {
  const items: { nombre: string; cantidad: number; diametroMm: number }[] = [];
  for (const [type, count] of Object.entries(fittings)) {
    if (count && count > 0) {
      const def = PIEZAS_ESPECIALES.find((p) => p.id === type);
      if (def) {
        items.push({
          nombre: def.nombre,
          cantidad: count,
          diametroMm: diametroNominalMm,
        });
      }
    }
  }
  return items;
}
