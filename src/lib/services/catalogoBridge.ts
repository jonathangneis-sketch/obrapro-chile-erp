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

import { sinLeyesDuplicadas } from "@/lib/apu/leyesSocialesDeApu";
import type {
  APUSeed,
  RecursoCatalogo,
  RendimientoMO,
} from "@/lib/data/catalogo-maestro-seed";
import {
  APUS_NUÑOA_2024,
  RENDIMIENTOS_MO_REFERENCIALES,
  PRECIOS_SC_MO_AGO2024,
  CATALOGO_RECURSOS,
} from "@/lib/data/catalogo-maestro-seed";
import { APUS_BIBLIOTECA_2026 } from "@/lib/data/apuBiblioteca2026";
import type {
  APUDetallado,
  MaterialAPU,
  ManoObraAPU,
  HerramientaAPU,
  PartidaAPU,
} from "@/lib/engines/apuEngine";
import type { APU as APUReal } from "@/types/apu";

// Catálogo unificado: Ñuñoa 2024 (edificio altura) + Biblioteca Nacional 2026
const CATALOGO_APU_UNIFICADO: APUSeed[] = [
  ...APUS_NUÑOA_2024,
  ...APUS_BIBLIOTECA_2026,
];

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

/**
 * Sueldo diario de referencia de un cargo, con los valores de SUELDOS_REF.
 * Si el texto nombra varios cargos gana el que aparece primero, porque el núcleo
 * del cargo va primero: «AYUD. ALBAÑIL» es un ayudante; «ALBAÑIL + 1 AYUD» es un
 * albañil (la cuadrilla se valora con el oficial que la encabeza, el ayudante no
 * se prorratea). Con igual posición gana la clave más larga (la más específica),
 * así que una coincidencia exacta siempre gana. Sin coincidencia: 35.000.
 *
 * Antes ganaba la primera clave según el ORDEN DE LA TABLA: «AYUD» está al final,
 * y un ayudante («AYUD. ALBAÑIL») se valoraba con el sueldo del oficial.
 */
function sueldoDiarioPorCargo(cargo: string): number {
  const cargoNorm = norm(cargo);
  let mejor: { sueldo: number; pos: number; largo: number } | null = null;
  for (const [clave, sueldo] of Object.entries(SUELDOS_REF)) {
    const claveNorm = norm(clave);
    const pos = cargoNorm.indexOf(claveNorm);
    if (pos === -1) continue;
    if (
      !mejor ||
      pos < mejor.pos ||
      (pos === mejor.pos && claveNorm.length > mejor.largo)
    ) {
      mejor = { sueldo, pos, largo: claveNorm.length };
    }
  }
  return mejor ? mejor.sueldo : 35_000;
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
      // MODELO CONSUMO directo: seed.cantidad = unidades de insumo por unidad de APU.
      // costoUnit = precioComercial × consumo (sin inversiones).
      consumo: r.cantidad > 0 ? r.cantidad : 1,
    }));
}

function seedToManoObra(seed: APUSeed): ManoObraAPU[] {
  return seed.recursos
    .filter((r) => r.tipo === "MO")
    .map((r) => ({
      id: bid(),
      cargo: r.descripcion,
      // precio_clp para MO = precio por jornada (HD)
      sueldoDiarioCLP:
        r.precio_clp > 0 ? r.precio_clp : sueldoDiarioPorCargo(r.descripcion),
      // seed.cantidad para MO = HD por unidad de APU (rendimiento directo)
      rendimientoHD: r.cantidad > 0 ? r.cantidad : 1,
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
          consumo: 1,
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
export function seedToPartidaAPU(
  seed: APUSeed,
  capituloId: string,
): PartidaAPU {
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
    consumo: 1,
  };
}

/**
 * Convierte un RendimientoMO en ManoObraAPU.
 * sueldoDiario puede pasarse explícitamente; si se omite, se usa la tabla de referencia.
 * Útil en el módulo Programación para calcular duración de actividades.
 */
export function rendimientoToManoObra(
  r: RendimientoMO,
  sueldoDiarioOverride?: number,
): ManoObraAPU[] {
  return r.rendimientos.map((item) => ({
    id: bid(),
    cargo: item.cargo,
    sueldoDiarioCLP: sueldoDiarioOverride ?? sueldoDiarioPorCargo(item.cargo),
    // HD_por_unidad es rendimiento directo (HD por unidad de partida).
    rendimientoHD: item.HD_por_unidad > 0 ? item.HD_por_unidad : 0,
  }));
}

/**
 * Convierte un APU real del catálogo dinámico del usuario (/api/apus, types/apu.ts)
 * en un APUDetallado para usarlo en /presupuesto/apu.
 *
 * Puente agregado 03-07-2026: hasta ahora "Desde Catálogo" en /presupuesto/apu solo
 * ofrecía el seed estático (APUS_NUÑOA_2024 + Biblioteca 2026) — los APUs que el usuario
 * arma en /dashboard/apus (catálogo dinámico real, Firestore, organizationId) no tenían
 * forma de llegar al presupuesto de un proyecto. Este conversor cierra ese círculo.
 *
 * factorAjuste (merma/eficiencia, 1.00 = 0%) se pliega dentro del rendimiento/consumo
 * porque MaterialAPU/ManoObraAPU/HerramientaAPU no tienen un campo de ajuste separado —
 * el producto rendimiento×factorAjuste preserva el mismo subtotal que en el APU original.
 */
export function apuRealToAPUDetallado(original: APUReal): APUDetallado {
  // Las leyes sociales las suma el presupuesto: no pueden venir también en la línea.
  const apu = sinLeyesDuplicadas(original);
  const materiales: MaterialAPU[] = [];
  const manoObra: ManoObraAPU[] = [];
  const herramientas: HerramientaAPU[] = [];
  const subcontratos: import("@/lib/engines/apuEngine").SubcontratoAPU[] = [];

  for (const d of apu.detalles) {
    const consumoAjustado = d.rendimiento * d.factorAjuste;
    switch (d.recurso.categoria) {
      case "MATERIAL":
        materiales.push({
          id: bid(),
          descripcion: d.recurso.descripcion,
          unidad: d.recurso.unidad,
          precioComercial: d.recurso.precioSnapshot,
          consumo: consumoAjustado,
        });
        break;
      case "MANO_OBRA":
        manoObra.push({
          id: bid(),
          cargo: d.recurso.descripcion,
          sueldoDiarioCLP: d.recurso.precioSnapshot,
          rendimientoHD: consumoAjustado,
        });
        break;
      case "EQUIPO":
        herramientas.push({
          id: bid(),
          descripcion: d.recurso.descripcion,
          precioHerramienta: d.recurso.precioSnapshot,
          factorDesgaste: consumoAjustado,
        });
        break;
      case "SUBCONTRATO":
        subcontratos.push({
          id: bid(),
          descripcion: d.recurso.descripcion,
          unidad: d.recurso.unidad,
          cantidad: consumoAjustado,
          precioUnitario: d.recurso.precioSnapshot,
        });
        break;
    }
  }

  return {
    id: bid(),
    codigo: apu.codigo,
    descripcion: apu.descripcion,
    unidad: apu.unidad,
    cantidad: 1,
    materiales,
    manoObra,
    herramientas,
    subcontratos: subcontratos.length > 0 ? subcontratos : undefined,
  };
}

// =============================================================================
// API PÚBLICA — Búsqueda
// =============================================================================

/**
 * Busca APUs en el catálogo unificado (Ñuñoa 2024 + Biblioteca Nacional 2026).
 * Sin query: muestra los primeros 20 de la biblioteca 2026 (más representativos).
 * Con query: busca por descripción, código, capítulo y subcapítulo. Máx. 40 resultados.
 * Los resultados 2026 aparecen primero (precios más actualizados).
 */
export function buscarAPUSeed(query: string): APUSeed[] {
  if (!query.trim()) return APUS_BIBLIOTECA_2026.slice(0, 20);
  const q = norm(query);
  const match = (a: APUSeed) =>
    norm(a.descripcion).includes(q) ||
    norm(a.codigo).includes(q) ||
    norm(a.capitulo).includes(q) ||
    norm(a.subcapitulo ?? "").includes(q);
  // 2026 primero, luego Ñuñoa 2024 para complementar
  const resultados2026 = APUS_BIBLIOTECA_2026.filter(match);
  const resultadosNuñoa = APUS_NUÑOA_2024.filter(match);
  return [...resultados2026, ...resultadosNuñoa].slice(0, 40);
}

/**
 * Retorna todas las partidas de un capítulo específico (NCh 1156).
 * Útil para el explorador por capítulo en CatalogoPicker.
 */
export function getAPUsPorCapitulo(capitulo: string): APUSeed[] {
  const q = norm(capitulo);
  return CATALOGO_APU_UNIFICADO.filter((a) => norm(a.capitulo).includes(q));
}

/**
 * Retorna todos los capítulos únicos disponibles en el catálogo unificado.
 */
export function getCapitulosDisponibles(): string[] {
  const set = new Set(CATALOGO_APU_UNIFICADO.map((a) => a.capitulo));
  return Array.from(set);
}

/** Busca recursos del catálogo por descripción o código. Máx. 20 resultados. */
export function buscarRecursoCatalogo(
  query: string,
  tipo?: RecursoCatalogo["tipo"],
): RecursoCatalogo[] {
  const fuente = tipo
    ? CATALOGO_RECURSOS.filter((r) => r.tipo === tipo)
    : CATALOGO_RECURSOS;
  if (!query.trim()) return fuente.slice(0, 20);
  const q = norm(query);
  return fuente
    .filter(
      (r) => norm(r.descripcion).includes(q) || norm(r.codigo).includes(q),
    )
    .slice(0, 20);
}

/**
 * Devuelve el precio SC referencial de una descripción (para Presupuesto directo):
 * el de la primera fila cuya descripción contiene el texto, o null si ninguna.
 */
export function precioPorDescripcionSC(descripcion: string): number | null {
  const q = norm(descripcion);
  // Todo texto «incluye» la cadena vacía: sin esta guarda, "" o "   " devolvía el
  // precio de la primera fila para una partida sin nombre.
  if (!q) return null;
  const match = PRECIOS_SC_MO_AGO2024.find((p) =>
    norm(p.descripcion).includes(q),
  );
  return match ? match.precio_neto_clp : null;
}

// =============================================================================
// Re-exports — para que la UI no importe directamente del seed
// =============================================================================
export {
  APUS_NUÑOA_2024,
  APUS_BIBLIOTECA_2026,
  CATALOGO_APU_UNIFICADO,
  PRECIOS_SC_MO_AGO2024,
  RENDIMIENTOS_MO_REFERENCIALES,
  CATALOGO_RECURSOS,
};
export type { APUSeed, RecursoCatalogo, RendimientoMO };

/**
 * Trae un APU del catálogo propio CON sus recursos.
 *
 * `/api/apus` (la lista) devuelve cada APU con `detalles: []` a propósito, para no
 * leer una subcolección por APU. Convertir ese APU sin pedir el detalle producía una
 * partida con costo 0, sin materiales, mano de obra ni equipos. Hay que pedir el
 * detalle de uno solo (`/api/apus/{id}`) antes de convertirlo.
 */
export async function obtenerApuRealConDetalle(
  apuId: string,
  token: string,
  fetchFn: typeof fetch = fetch,
): Promise<APUReal> {
  const res = await fetchFn(`/api/apus/${encodeURIComponent(apuId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("No se pudo cargar el detalle del APU.");
  const apu = (await res.json()) as APUReal;
  if (!apu || !Array.isArray(apu.detalles)) {
    throw new Error("El APU llegó sin su detalle.");
  }
  return apu;
}
