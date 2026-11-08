import { montoPartida, type PartidaPresupuesto } from "./tipos";

/**
 * Clasificación ABC (Pareto) de partidas por monto presupuestado.
 * A = las que concentran hasta el primer 80 % del costo; B = hasta 95 %; C = el resto.
 * Los cortes son un criterio de gestión ABC habitual, configurable; no es normativa.
 */
export type ClaseABC = "A" | "B" | "C";

export interface FilaPareto {
  id: string;
  codigo: string;
  descripcion: string;
  monto: number;
  /** Fracción del total (0–1). */
  pct: number;
  /** Fracción acumulada hasta esta fila inclusive (0–1). */
  pctAcumulado: number;
  clase: ClaseABC;
}

export interface ResumenClase {
  partidas: number;
  monto: number;
  pct: number;
}

export interface ResultadoPareto {
  total: number;
  filas: FilaPareto[];
  porClase: Record<ClaseABC, ResumenClase>;
}

export interface OpcionesPareto {
  corteA?: number;
  corteB?: number;
}

export function paretoPartidas(
  partidas: PartidaPresupuesto[],
  opciones: OpcionesPareto = {},
): ResultadoPareto {
  const corteA = opciones.corteA ?? 0.8;
  const corteB = opciones.corteB ?? 0.95;
  const items = partidas
    .map((p) => ({ p, monto: montoPartida(p) }))
    .filter((x) => Number.isFinite(x.monto) && x.monto > 0)
    .sort((a, b) => b.monto - a.monto || a.p.codigo.localeCompare(b.p.codigo));
  const total = items.reduce((s, x) => s + x.monto, 0);

  const porClase: Record<ClaseABC, ResumenClase> = {
    A: { partidas: 0, monto: 0, pct: 0 },
    B: { partidas: 0, monto: 0, pct: 0 },
    C: { partidas: 0, monto: 0, pct: 0 },
  };
  const filas: FilaPareto[] = [];
  let acumulado = 0;
  for (const { p, monto } of items) {
    const antes = total > 0 ? acumulado / total : 0;
    const clase: ClaseABC = antes < corteA ? "A" : antes < corteB ? "B" : "C";
    acumulado += monto;
    const pct = total > 0 ? monto / total : 0;
    filas.push({
      id: p.id,
      codigo: p.codigo,
      descripcion: p.descripcion,
      monto,
      pct,
      pctAcumulado: total > 0 ? acumulado / total : 0,
      clase,
    });
    porClase[clase].partidas += 1;
    porClase[clase].monto += monto;
  }
  for (const c of ["A", "B", "C"] as const) {
    porClase[c].pct = total > 0 ? porClase[c].monto / total : 0;
  }
  return { total, filas, porClase };
}
