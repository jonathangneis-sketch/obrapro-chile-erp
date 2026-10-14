/**
 * Filtros y conteos de la lista de riesgos (UI). Puro y probado: la pantalla
 * solo pinta lo que estas funciones devuelven.
 */
import { PESO_SEVERIDAD, type CategoriaRiesgo, type EstadoRiesgo, type Severidad } from "./constantes";
import type { RiesgoContrato } from "./tipos";

export interface FiltroRiesgos {
  severidad?: Severidad | "todas";
  categoria?: CategoriaRiesgo | "todas";
  estado?: EstadoRiesgo | "todos";
  /** Solo los que tienen cita NO verificada. */
  soloNoVerificados?: boolean;
  /** Muestra también los descartados (por defecto se agrupan al final). */
  incluirDescartados?: boolean;
}

export function filtrarRiesgos(riesgos: readonly RiesgoContrato[], f: FiltroRiesgos = {}): RiesgoContrato[] {
  return riesgos
    .filter((r) => (f.severidad && f.severidad !== "todas" ? r.severidad === f.severidad : true))
    .filter((r) => (f.categoria && f.categoria !== "todas" ? r.categoria === f.categoria : true))
    .filter((r) => (f.estado && f.estado !== "todos" ? r.estado === f.estado : true))
    .filter((r) => (f.soloNoVerificados ? !r.cita.verificada : true))
    .filter((r) => (f.incluirDescartados === false ? r.estado !== "descartado" : true));
}

/** Más graves primero; a igual gravedad, las no verificadas primero (piden ojo); descartados al final. */
export function ordenarRiesgos(riesgos: readonly RiesgoContrato[]): RiesgoContrato[] {
  return [...riesgos].sort((a, b) => {
    const da = a.estado === "descartado" ? 1 : 0;
    const db = b.estado === "descartado" ? 1 : 0;
    if (da !== db) return da - db;
    const ps = PESO_SEVERIDAD[b.severidad] - PESO_SEVERIDAD[a.severidad];
    if (ps !== 0) return ps;
    const va = a.cita.verificada ? 1 : 0;
    const vb = b.cita.verificada ? 1 : 0;
    if (va !== vb) return va - vb;
    return a.id.localeCompare(b.id, "es", { numeric: true });
  });
}

export function contarPorSeveridad(riesgos: readonly RiesgoContrato[]): Record<Severidad, number> {
  const c: Record<Severidad, number> = { alta: 0, media: 0, baja: 0 };
  for (const r of riesgos) if (r.estado !== "descartado") c[r.severidad]++;
  return c;
}

export function contarPorCategoria(riesgos: readonly RiesgoContrato[]): Partial<Record<CategoriaRiesgo, number>> {
  const c: Partial<Record<CategoriaRiesgo, number>> = {};
  for (const r of riesgos) if (r.estado !== "descartado") c[r.categoria] = (c[r.categoria] ?? 0) + 1;
  return c;
}
