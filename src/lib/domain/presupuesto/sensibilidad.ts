import { montoPartida, ESPECIALIDAD_POR_DEFECTO, type PartidaPresupuesto } from "./tipos";

/**
 * Simulación de escenarios de precio: "¿qué pasa con el presupuesto si la obra
 * gruesa sube 8 % y las instalaciones 5 %?". Trabaja sobre el costo directo por
 * partida; para ver el efecto en el total con gastos generales, imprevistos,
 * utilidad e IVA se le pasa la función de cierre financiero del sistema.
 */
export interface FiltroPartidas {
  especialidad?: string;
  /** Prefijo del código jerárquico (ej. "2." para todo el capítulo 2). */
  prefijoCodigo?: string;
  unidad?: string;
}

export interface EscenarioSensibilidad {
  id: string;
  nombre: string;
  filtro?: FiltroPartidas;
  /** Variación porcentual: 10 = +10 %, −5 = −5 %. */
  variacionPct: number;
}

export interface ResultadoEscenario {
  id: string;
  nombre: string;
  partidasAfectadas: number;
  montoAfectado: number;
  deltaCostoDirecto: number;
  costoDirectoNuevo: number;
  /** Variación del costo directo total, como fracción. */
  deltaPct: number;
  totalConCierre?: number;
  deltaTotalConCierre?: number;
}

export interface ResultadoSensibilidad {
  base: { costoDirecto: number; totalConCierre?: number };
  resultados: ResultadoEscenario[];
  /** Todos los escenarios aplicados a la vez (efectos compuestos por partida). */
  combinado: ResultadoEscenario;
}

export type FuncionCierre = (costoDirecto: number) => number;

const coincide = (p: PartidaPresupuesto, f?: FiltroPartidas): boolean => {
  if (!f) return true;
  if (f.especialidad !== undefined) {
    const e = p.especialidad?.trim() || ESPECIALIDAD_POR_DEFECTO;
    if (e !== f.especialidad) return false;
  }
  if (f.prefijoCodigo !== undefined && !p.codigo.startsWith(f.prefijoCodigo)) return false;
  if (f.unidad !== undefined && p.unidad !== f.unidad) return false;
  return true;
};

const factor = (e: EscenarioSensibilidad): number => {
  if (!Number.isFinite(e.variacionPct)) {
    throw new Error(`Variación inválida en el escenario "${e.nombre}"`);
  }
  return 1 + e.variacionPct / 100;
};

function evaluar(
  partidas: PartidaPresupuesto[],
  escenarios: EscenarioSensibilidad[],
  base: number,
  baseCierre: number | undefined,
  cierre: FuncionCierre | undefined,
  id: string,
  nombre: string,
): ResultadoEscenario {
  let nuevo = 0;
  let afectadas = 0;
  let montoAfectado = 0;
  for (const p of partidas) {
    const monto = montoPartida(p);
    let f = 1;
    let toca = false;
    for (const e of escenarios) {
      if (coincide(p, e.filtro)) {
        f *= factor(e);
        toca = true;
      }
    }
    if (toca) {
      afectadas += 1;
      montoAfectado += monto;
    }
    nuevo += monto * f;
  }
  const total = cierre ? cierre(nuevo) : undefined;
  return {
    id,
    nombre,
    partidasAfectadas: afectadas,
    montoAfectado,
    deltaCostoDirecto: nuevo - base,
    costoDirectoNuevo: nuevo,
    deltaPct: base > 0 ? (nuevo - base) / base : 0,
    totalConCierre: total,
    deltaTotalConCierre:
      total !== undefined && baseCierre !== undefined ? total - baseCierre : undefined,
  };
}

export function simularEscenarios(
  partidas: PartidaPresupuesto[],
  escenarios: EscenarioSensibilidad[],
  cierre?: FuncionCierre,
): ResultadoSensibilidad {
  const base = partidas.reduce((s, p) => s + montoPartida(p), 0);
  const baseCierre = cierre ? cierre(base) : undefined;
  const resultados = escenarios.map((e) =>
    evaluar(partidas, [e], base, baseCierre, cierre, e.id, e.nombre),
  );
  const combinado = evaluar(partidas, escenarios, base, baseCierre, cierre, "combinado", "Todos los escenarios");
  return { base: { costoDirecto: base, totalConCierre: baseCierre }, resultados, combinado };
}
