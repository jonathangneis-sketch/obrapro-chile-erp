import {
  ESPECIALIDAD_POR_DEFECTO,
  montoPartida,
  type PartidaPresupuesto,
} from "./tipos";

/**
 * Control de costos por partida: presupuesto vs real vs comprometido, con
 * pronóstico al cierre (EAC) por partida, no solo del proyecto completo.
 *
 * Método (valor ganado, convención estándar):
 *   valorGanado = presupuesto × avance
 *   CPI         = valorGanado / costoReal
 *   EAC         = costoReal / avance            (si hay avance y costo)
 * El costo comprometido (OC aprobadas aún no consumidas) ya es dinero que va a
 * salir: el cierre estimado nunca baja de costoReal + comprometido.
 * Los umbrales son parámetros de gestión de ObraPro, no normativa.
 */
export type EstadoControl = "OK" | "ATENCION" | "CRITICO" | "SIN_DATOS";

export type AlertaControl =
  | "COSTO_SIN_AVANCE"
  | "AVANCE_SIN_COSTO"
  | "SOBRECOSTO_PROYECTADO"
  | "SOBRECOMPROMETIDO";

export interface ControlPartida {
  id: string;
  codigo: string;
  descripcion: string;
  especialidad: string;
  presupuesto: number;
  /** Fracción 0–1. */
  avance: number;
  valorGanado: number;
  costoReal: number;
  comprometido: number;
  /** Presupuesto − real − comprometido (negativo = sobrecompromiso). */
  disponible: number;
  cpi: number | null;
  estimadoAlCierre: number;
  /** Presupuesto − estimado al cierre (negativo = sobrecosto proyectado). */
  desviacionProyectada: number;
  /** Fracción del presupuesto (negativa = sobrecosto). */
  desviacionPct: number;
  estado: EstadoControl;
  alertas: AlertaControl[];
}

export interface OpcionesControl {
  /** Sobrecosto proyectado, como fracción del presupuesto, desde el cual la partida es CRITICA. */
  umbralCriticoPct?: number;
}

const TOLERANCIA_CLP = 1;

const aFraccion = (avancePct: number | undefined): number => {
  const n = Number(avancePct);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n)) / 100;
};

const noNegativo = (n: number | undefined): number => {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? v : 0;
};

export function controlarPartida(
  p: PartidaPresupuesto,
  opciones: OpcionesControl = {},
): ControlPartida {
  const umbralCritico = opciones.umbralCriticoPct ?? 0.1;
  const presupuesto = montoPartida(p);
  const avance = aFraccion(p.avancePct);
  const costoReal = noNegativo(p.costoIncurridoTotal);
  const comprometido = noNegativo(p.costoComprometido);
  const valorGanado = presupuesto * avance;

  let estimado: number;
  if (avance > 0 && costoReal > 0) estimado = costoReal / avance;
  else if (costoReal > 0) estimado = Math.max(presupuesto, costoReal);
  else estimado = presupuesto;
  estimado = Math.max(estimado, costoReal + comprometido);

  const desviacion = presupuesto - estimado;
  const desviacionPct = presupuesto > 0 ? desviacion / presupuesto : 0;
  const disponible = presupuesto - costoReal - comprometido;

  const alertas: AlertaControl[] = [];
  if (costoReal > 0 && avance === 0) alertas.push("COSTO_SIN_AVANCE");
  if (avance > 0 && costoReal === 0) alertas.push("AVANCE_SIN_COSTO");
  if (desviacion < -TOLERANCIA_CLP) alertas.push("SOBRECOSTO_PROYECTADO");
  if (disponible < -TOLERANCIA_CLP) alertas.push("SOBRECOMPROMETIDO");

  let estado: EstadoControl;
  if (costoReal === 0 && comprometido === 0 && avance === 0) estado = "SIN_DATOS";
  else if (desviacion < -TOLERANCIA_CLP && desviacionPct < -umbralCritico) estado = "CRITICO";
  else if (desviacion < -TOLERANCIA_CLP) estado = "ATENCION";
  else estado = "OK";

  return {
    id: p.id,
    codigo: p.codigo,
    descripcion: p.descripcion,
    especialidad: p.especialidad?.trim() || ESPECIALIDAD_POR_DEFECTO,
    presupuesto,
    avance,
    valorGanado,
    costoReal,
    comprometido,
    disponible,
    cpi: costoReal > 0 && valorGanado > 0 ? valorGanado / costoReal : null,
    estimadoAlCierre: estimado,
    desviacionProyectada: desviacion,
    desviacionPct,
    estado,
    alertas,
  };
}

export interface TotalesControl {
  presupuesto: number;
  valorGanado: number;
  costoReal: number;
  comprometido: number;
  disponible: number;
  estimadoAlCierre: number;
  desviacionProyectada: number;
  desviacionPct: number;
  /** Avance ponderado por presupuesto (fracción 0–1). */
  avance: number;
  cpi: number | null;
  partidasCriticas: number;
  partidasEnAtencion: number;
}

export interface ResultadoControl {
  filas: ControlPartida[];
  totales: TotalesControl;
  porEspecialidad: Record<string, TotalesControl>;
}

function totalizar(filas: ControlPartida[]): TotalesControl {
  const sum = (f: (c: ControlPartida) => number) => filas.reduce((s, c) => s + f(c), 0);
  const presupuesto = sum((c) => c.presupuesto);
  const valorGanado = sum((c) => c.valorGanado);
  const costoReal = sum((c) => c.costoReal);
  const estimado = sum((c) => c.estimadoAlCierre);
  const desviacion = presupuesto - estimado;
  return {
    presupuesto,
    valorGanado,
    costoReal,
    comprometido: sum((c) => c.comprometido),
    disponible: sum((c) => c.disponible),
    estimadoAlCierre: estimado,
    desviacionProyectada: desviacion,
    desviacionPct: presupuesto > 0 ? desviacion / presupuesto : 0,
    avance: presupuesto > 0 ? valorGanado / presupuesto : 0,
    cpi: costoReal > 0 && valorGanado > 0 ? valorGanado / costoReal : null,
    partidasCriticas: filas.filter((c) => c.estado === "CRITICO").length,
    partidasEnAtencion: filas.filter((c) => c.estado === "ATENCION").length,
  };
}

export function controlarPresupuesto(
  partidas: PartidaPresupuesto[],
  opciones: OpcionesControl = {},
): ResultadoControl {
  const filas = partidas.map((p) => controlarPartida(p, opciones));
  const grupos = new Map<string, ControlPartida[]>();
  for (const f of filas) {
    const g = grupos.get(f.especialidad) ?? [];
    g.push(f);
    grupos.set(f.especialidad, g);
  }
  const porEspecialidad: Record<string, TotalesControl> = {};
  for (const [k, v] of grupos) porEspecialidad[k] = totalizar(v);
  return { filas, totales: totalizar(filas), porEspecialidad };
}

/** Las N partidas con mayor sobrecosto proyectado (monto), de peor a mejor. */
export function peoresDesviaciones(filas: ControlPartida[], n = 10): ControlPartida[] {
  return filas
    .filter((c) => c.desviacionProyectada < -TOLERANCIA_CLP)
    .sort((a, b) => a.desviacionProyectada - b.desviacionProyectada)
    .slice(0, n);
}
