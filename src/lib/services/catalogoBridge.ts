/**
 * catalogoBridge.ts — ObraPro Chile
 * Adapter entre catalogo-maestro-seed.ts y los tipos del APU engine.
 *
 * Contrato de datos:
 *   APUSeed → seedToAPUDetallado()  → APUDetallado  (para /herramientas/apu)
 *   APUSeed → seedToPartidaAPU()    → PartidaAPU    (para /herramientas/presupuesto)
 *   RecursoCatalogo → recursoToMaterial() → MaterialAPU  (autocomplete inline)
 *   RendimientoMO → rendimientoToManoObra() → ManoObraAPU (módulo Programación futuro)
 *
 * Separación estricta: este módulo es puro (sin imports de React ni UI).
 * Importar en UI via: import { buscarAPUSeed, seedToAPUDetallado } from '@/lib/services/catalogoBridge'
 */

import type { APUSeed, RecursoCatalogo, RendimientoMO } from "@/lib/data/catalogo-maestro-seed";
import {
  APUS_NUÑOA_2024,
  RENDIMIENTOS_MO_REFERENCIALES,
  PRECIOS_SC_MO_AGO2024,
  CATALOGO_RECURSOS,
} from "@/lib/data/catalogo-maestro-seed";
import type {
  APUDetallado,
  MaterialAPU,
  ManoObraAPU,
  HerramientaAPU,
  PartidaAPU,
} from "@/lib/engines/apuEngine";

// ─── Contador de IDs locales ──────────────────────────────────────────────────
let _bridgeUid = 0;
function bid(): string {
  return `br_${++_bridgeUid}`;
}

// ─── Normalización para búsqueda (sin tildes, mayúsculas) ────────────────────
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

// ─── Tabla de sueldos diarios de referencia (CLP, Ago 2024) ──────────────────
// Usada cuando se construye ManoObraAPU desde RENDIMIENTOS_MO (sin precio).
const SUELDOS_REF: Record<string, number> = {
  JORNALERO: 28_000,
  EXCAVADOR: 32_000,
  CONCRETERO: 36_000,
  "MAESTRO DE PRIMERA": 52_000,
  "MAESTRO DE SEGUNDA": 42_000,
  CARPINTERO: 48_000,
  ENFIERRADOR: 45_000,
  ALBANIL: 45_000,
  SOLDADOR: 50_000,
  GASFITER: 48_000,
  HOJALATERO: 42_000,
  TEJERO: 40_000,
  CERRAJERO: 45_000,
  AYUD: 30_000,
};

function sueldoDiarioPorCargo(cargo: string): number {
  const cargoNorm = norm(cargo);
  const key = Object.keys(SUELDOS_REF).find((k) => cargoNorm.includes(norm(k)));
  return key ? SUELDOS_REF[key] : 35_000;
}

// =============================================================================
// TRANSFORMADORES — APUSeed.recursos → engine types
// =============================================================================

function seedToMateriales(seed: APUSeed): MaterialAPU[] {
  return seed.recursos
    .filter((r) => r.tipo === "MAT" || r.tipo === "SC")
    .map((r) => ({
      id: bid(),
      descripcion: r.descripcion,
      unidad: r.unidad,
      precioComercial: r.precio_clp,
      // rendimiento = cuántas unidades del material rinde 1 unidad de APU
      // En seed: cantidad = unidades de material por unidad de APU
      // Fórmula APU: costoUnit = precioComercial / rendimiento
      // → rendimiento = 1 / cantidad (para que costoUnit = precio_clp * cantidad)
      rendimiento: r.cantidad > 0 ? 1 / r.cantidad : 1,
    }));
}

function seedToManoObra(seed: APUSeed): ManoObraAPU[] {
  return seed.recursos
    .filter((r) => r.tipo === "MO")
    .map((r) => ({
      id: bid(),
      cargo: r.descripcion,
      // precio_clp para MO = precio por HD (hora-día de trabajo)
      sueldoDiarioCLP: r.precio_clp > 0 ? r.precio_clp : sueldoDiarioPorCargo(r.descripcion),
      // cantidad para MO = HD necesarias por unidad de APU
      // rendimientoDiario = unidades de APU producidas por día = 1 / HD_por_unidad
      rendimientoDiario: r.cantidad > 0 ? 1 / r.cantidad : 1,
    }));
}

function seedToHerramientas(seed: APUSeed): HerramientaAPU[] {
  return seed.recursos
    .filter((r) => r.tipo === "EQP")
    .map((r) => ({
      id: bid(),
      descripcion: r.descripcion,
      precioHerramienta: r.precio_clp,
      // Para EQP en el seed, cantidad = factor de desgaste (ej. 0.01)
      factorDesgaste: r.cantidad > 0 ? r.cantidad : 0.01,
    }));
}

// =============================================================================
// API PÚBLICA — Transformadores principales
// =============================================================================

/**
 * Convierte un APUSeed en APUDetallado listo para usar en /herramientas/apu.
 * El usuario puede ajustar cantidad y recursos después de importar.
 */
export function seedToAPUDetallado(seed: APUSeed): APUDetallado {
  const mats = seedToMateriales(seed);
  const mo = seedToManoObra(seed);
  const herr = seedToHerramientas(seed);

  // Fallback: si el seed no tiene recursos desagregados (solo un recurso SC),
  // tratarlo como material con rendimiento 1 para que el precio sea directo.
  const tieneRecursos = mats.length + mo.length + herr.length > 0;
  const materialesFinal = tieneRecursos
    ? mats
    : [
        {
          id: bid(),
          descripcion: seed.descripcion,
          unidad: seed.unidad,
          precioComercial: seed.precio_unitario_clp,
          rendimiento: 1,
        } satisfies MaterialAPU,
      ];

  return {
    id: bid(),
    codigo: seed.codigo,
    descripcion: seed.descripcion,
    unidad: seed.unidad,
    cantidad: 1,
    materiales: materialesFinal,
    manoObra: mo,
    herramientas: herr,
  };
}

/**
 * Convierte un APUSeed en PartidaAPU para uso directo en /herramientas/presupuesto.
 * Usa precio_unitario_clp del seed (precio real del proyecto Ñuñoa 2024).
 */
export function seedToPartidaAPU(seed: APUSeed, capituloId: string): PartidaAPU {
  return {
    id: bid(),
    codigo: `${capituloId}.${seed.codigo}`,
    descripcion: seed.descripcion,
    unidad: seed.unidad,
    cantidad: 1,
    precioUnitario: seed.precio_unitario_clp,
    totalNeto: seed.precio_unitario_clp,
  };
}

/**
 * Convierte un RecursoCatalogo en MaterialAPU para autocomplete inline en el APU editor.
 * El usuario ajusta el rendimiento según la partida específica.
 */
export function recursoToMaterial(r: RecursoCatalogo): MaterialAPU {
  return {
    id: bid(),
    descripcion: r.descripcion,
    unidad: r.unidad,
    precioComercial: r.precio_referencial_clp,
    rendimiento: 1,
  };
}

/**
 * Convierte un RendimientoMO en ManoObraAPU.
 * sueldoDiario puede pasarse explícitamente; si se omite, se usa la tabla de referencia.
 * Útil en el módulo Programación para calcular duración de actividades.
 */
export function rendimientoToManoObra(
  r: RendimientoMO,
  sueldoDiarioOverride?: number
): ManoObraAPU[] {
  return r.rendimientos.map((item) => ({
    id: bid(),
    cargo: item.cargo,
    sueldoDiarioCLP: sueldoDiarioOverride ?? sueldoDiarioPorCargo(item.cargo),
    rendimientoDiario: item.HD_por_unidad > 0 ? 1 / item.HD_por_unidad : 1,
  }));
}

// =============================================================================
// API PÚBLICA — Búsqueda
// =============================================================================

/** Busca APUs del catálogo por descripción, código o capítulo. Máx. 30 resultados. */
export function buscarAPUSeed(query: string): APUSeed[] {
  if (!query.trim()) return APUS_NUÑOA_2024.slice(0, 20);
  const q = norm(query);
  return APUS_NUÑOA_2024.filter(
    (a) =>
      norm(a.descripcion).includes(q) ||
      norm(a.codigo).includes(q) ||
      norm(a.capitulo).includes(q) ||
      norm(a.subcapitulo ?? "").includes(q)
  ).slice(0, 30);
}

/** Busca recursos del catálogo por descripción o código. Máx. 20 resultados. */
export function buscarRecursoCatalogo(
  query: string,
  tipo?: RecursoCatalogo["tipo"]
): RecursoCatalogo[] {
  const fuente = tipo
    ? CATALOGO_RECURSOS.filter((r) => r.tipo === tipo)
    : CATALOGO_RECURSOS;
  if (!query.trim()) return fuente.slice(0, 20);
  const q = norm(query);
  return fuente
    .filter((r) => norm(r.descripcion).includes(q) || norm(r.codigo).includes(q))
    .slice(0, 20);
}

/** Devuelve el precio SC referencial de una descripción (para Presupuesto directo). */
export function precioPorDescripcionSC(descripcion: string): number | null {
  const q = norm(descripcion);
  const match = PRECIOS_SC_MO_AGO2024.find((p) => norm(p.descripcion).includes(q));
  return match ? match.precio_neto_clp : null;
}

// =============================================================================
// Re-exports — para que la UI no importe directamente del seed
// =============================================================================
export { APUS_NUÑOA_2024, PRECIOS_SC_MO_AGO2024, RENDIMIENTOS_MO_REFERENCIALES, CATALOGO_RECURSOS };
export type { APUSeed, RecursoCatalogo, RendimientoMO };
