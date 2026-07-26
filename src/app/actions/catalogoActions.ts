"use server";

import { APUS_NUÑOA_2024 } from "@/lib/data/catalogo-maestro-seed";
import type { APUSeed } from "@/lib/data/catalogo-maestro-seed";
import { APUS_BIBLIOTECA_2026 } from "@/lib/data/apuBiblioteca2026";

// Catálogo unificado: Ñuñoa 2024 (edificio altura) + Biblioteca Nacional 2026.
// Debe coincidir con el de catalogoBridge.ts, que es la composición canónica:
// antes aquí faltaba la biblioteca 2026, así que la búsqueda del catálogo
// devolvía menos partidas de las que el resto de la app sí conocía.
const CATALOGO_APU_UNIFICADO: APUSeed[] = [
  ...APUS_NUÑOA_2024,
  ...APUS_BIBLIOTECA_2026,
];

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

export async function getCapitulosDisponiblesAction(): Promise<string[]> {
  const set = new Set(CATALOGO_APU_UNIFICADO.map((a) => a.capitulo).filter(Boolean));
  return ["Todos", ...Array.from(set)];
}

export async function buscarAPUSeedAction(query: string, capFiltro: string): Promise<APUSeed[]> {
  let base = CATALOGO_APU_UNIFICADO;
  
  if (capFiltro && capFiltro !== "Todos") {
    base = base.filter((a) => a.capitulo === capFiltro);
  }

  // Sin query: primeros 20 del conjunto vigente (filtrado por capítulo si lo
  // hay, catálogo completo si no). Antes ignoraba `base` y devolvía siempre la
  // biblioteca 2026 — inconsistente con el filtro ya aplicado.
  if (!query.trim()) {
    return base.slice(0, 20);
  }

  const q = norm(query);
  const match = (a: APUSeed) =>
    norm(a.descripcion).includes(q) ||
    norm(a.codigo).includes(q) ||
    norm(a.capitulo).includes(q) ||
    norm(a.subcapitulo ?? "").includes(q);

  return base.filter(match).slice(0, 40);
}
