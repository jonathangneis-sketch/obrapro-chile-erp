/**
 * Costo laboral de una liquidación: reglas puras (sin base de datos).
 *
 * ── Decisión (dic-2026, revisable por el dueño) ─────────────────────────────
 * La fuente de verdad del costo laboral de una obra es la LIQUIDACIÓN: es el
 * documento legal y contable. La asistencia diaria solo ESTIMA el costo de un
 * trabajador en un mes mientras ese mes no tenga liquidación. Apenas existe la
 * liquidación, la estimación por asistencia de ese trabajador y mes se retira
 * de la partida y se reemplaza por el costo real. Nunca se cuentan las dos.
 *
 * Antes (error): la asistencia sumaba el costo diario a la partida y, además,
 * la liquidación sumaba el costo mensual completo al mismo campo; y si no había
 * asistencia, el costo caía en una partida "mo_general" que no existe.
 */

import type { LiquidacionSueldo } from "./remuneracionesTypes";
import { aporteEmpleadorPrevired, costoTotalEmpleadorNormalizado } from "./costoEmpleador";

/** Destino explícito del costo de quien no tiene proyecto asignado. */
export const SIN_PROYECTO_ID = "sin_proyecto";
export const ETIQUETA_SIN_PROYECTO = "Sin proyecto";

export interface DiaAsistenciaParaReparto {
  estado: string;
  /** Proyecto al que se imputó el día (registros nuevos). Los antiguos no lo traen. */
  proyectoId?: string;
  partidaId?: string;
}

export interface DestinoCosto {
  /** Proyecto, o `SIN_PROYECTO_ID` cuando no hay ninguno. */
  obraId: string;
  /** Partida; ausente = costo de la obra sin partida asignada. */
  partidaId?: string;
  /** Pesos enteros. */
  monto: number;
}

export function esSinProyecto(obraId: string): boolean {
  return obraId === SIN_PROYECTO_ID;
}

export function claveDestino(obraId: string, partidaId?: string): string {
  return `${obraId}|${partidaId ?? ""}`;
}

/**
 * Reparte el costo mensual de la liquidación entre los destinos donde el
 * trabajador estuvo presente, en proporción a sus días presentes. Los días sin
 * partida van a la obra sin partida; sin asistencia, todo va a la obra del
 * trabajador; sin proyecto de ningún tipo, a `SIN_PROYECTO_ID`.
 *
 * Los montos son enteros y suman exactamente `costoTotal` (el resto del
 * redondeo va al destino con más días).
 */
export function repartirCostoLiquidacion(params: {
  costoTotal: number;
  proyectoLiquidacion?: string;
  dias: DiaAsistenciaParaReparto[];
}): DestinoCosto[] {
  const total = Math.round(params.costoTotal);
  if (!Number.isFinite(total) || total <= 0) return [];
  const obraBase = params.proyectoLiquidacion || SIN_PROYECTO_ID;

  const pesos = new Map<string, { obraId: string; partidaId?: string; dias: number }>();
  for (const d of params.dias) {
    if (d.estado !== "presente") continue;
    const obraId = d.proyectoId || obraBase;
    const partidaId = esSinProyecto(obraId) ? undefined : d.partidaId || undefined;
    const k = claveDestino(obraId, partidaId);
    const prev = pesos.get(k);
    if (prev) prev.dias += 1;
    else pesos.set(k, { obraId, partidaId, dias: 1 });
  }

  if (pesos.size === 0) return [{ obraId: obraBase, monto: total }];

  const lista = [...pesos.values()];
  const totalDias = lista.reduce((s, p) => s + p.dias, 0);
  const destinos: DestinoCosto[] = lista.map((p) => ({
    obraId: p.obraId,
    partidaId: p.partidaId,
    monto: Math.floor((total * p.dias) / totalDias),
  }));
  const resto = total - destinos.reduce((s, d) => s + d.monto, 0);
  if (resto !== 0) {
    let iMayor = 0;
    lista.forEach((p, i) => {
      if (p.dias > lista[iMayor].dias) iMayor = i;
    });
    destinos[iMayor].monto += resto;
  }
  return destinos.filter((d) => d.monto > 0);
}

/** Une destinos que quedaron iguales (por ejemplo, tras mover una partida inexistente a la obra). */
export function unirDestinos(destinos: DestinoCosto[]): DestinoCosto[] {
  const mapa = new Map<string, DestinoCosto>();
  for (const d of destinos) {
    const k = claveDestino(d.obraId, d.partidaId);
    const prev = mapa.get(k);
    if (prev) prev.monto += d.monto;
    else mapa.set(k, { ...d });
  }
  return [...mapa.values()];
}

export interface NetoExistente {
  obraId: string;
  partidaId?: string;
  /** Suma con signo de lo ya registrado en el libro de costos para ese destino. */
  neto: number;
}

export interface AjusteLedger {
  obraId: string;
  partidaId?: string;
  /** Positivo suma costo; negativo lo compensa. Nunca 0. */
  delta: number;
}

/**
 * Diferencia entre lo que el libro de costos ya tiene de esta liquidación y lo
 * que debe tener. Reliquidar con el mismo costo da lista vacía (idempotente);
 * si cambia el costo o el reparto, devuelve solo la diferencia.
 */
export function planificarAjustesLedger(
  existentes: NetoExistente[],
  objetivo: DestinoCosto[],
): AjusteLedger[] {
  const netos = new Map<string, NetoExistente>();
  for (const e of existentes) {
    const k = claveDestino(e.obraId, e.partidaId);
    const prev = netos.get(k);
    if (prev) prev.neto += e.neto;
    else netos.set(k, { ...e });
  }
  const metas = new Map<string, DestinoCosto>();
  for (const o of unirDestinos(objetivo)) metas.set(claveDestino(o.obraId, o.partidaId), o);

  const ajustes: AjusteLedger[] = [];
  const claves = new Set([...netos.keys(), ...metas.keys()]);
  for (const k of claves) {
    const actual = netos.get(k)?.neto ?? 0;
    const meta = metas.get(k)?.monto ?? 0;
    const delta = Math.round(meta - actual);
    if (delta === 0) continue;
    const ref = netos.get(k) ?? metas.get(k)!;
    ajustes.push({ obraId: ref.obraId, partidaId: ref.partidaId, delta });
  }
  return ajustes;
}

export interface DiaConEstimacion {
  /** Referencia opaca al documento (para marcarlo). */
  ref: string;
  obraId: string;
  partidaId?: string;
  /** Costo que la asistencia ya sumó a la partida. */
  costoImputado: number;
  /** Ya fue reemplazado por una liquidación. */
  reemplazado: boolean;
}

/**
 * Qué estimaciones por asistencia hay que retirar de las partidas porque el mes
 * ya tiene liquidación. Solo cuenta lo que sigue vigente (no reemplazado), así
 * que repetirlo no resta dos veces.
 */
export function estimacionesARetirar(dias: DiaConEstimacion[]): {
  porPartida: Array<{ obraId: string; partidaId: string; monto: number }>;
  refs: string[];
  total: number;
} {
  const porPartida = new Map<string, { obraId: string; partidaId: string; monto: number }>();
  const refs: string[] = [];
  let total = 0;
  for (const d of dias) {
    if (d.reemplazado || !(d.costoImputado > 0)) continue;
    refs.push(d.ref);
    total += d.costoImputado;
    if (!d.partidaId) continue;
    const k = claveDestino(d.obraId, d.partidaId);
    const prev = porPartida.get(k);
    if (prev) prev.monto += d.costoImputado;
    else porPartida.set(k, { obraId: d.obraId, partidaId: d.partidaId, monto: d.costoImputado });
  }
  return { porPartida: [...porPartida.values()], refs, total };
}

/** Último día del período "YYYY-MM" como "YYYY-MM-DD". */
export function ultimoDiaDelPeriodo(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) throw new Error(`Período inválido: ${periodo}`);
  const dia = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  return `${m[1]}-${m[2]}-${String(dia).padStart(2, "0")}`;
}

/**
 * ¿Un día de asistencia nuevo debe estimar costo? No, si su trabajador y mes ya
 * tienen liquidación (el costo real ya está en la obra).
 */
export function debeEstimarCostoDeAsistencia(params: {
  previoReemplazado: boolean;
  liquidacionExiste: boolean;
}): boolean {
  return !params.previoReemplazado && !params.liquidacionExiste;
}

export interface MontosLiquidacion {
  /** Costo total para la empresa (sueldo + leyes sociales del empleador). */
  costoEmpresa: number;
  /** Alcance líquido a pagar al trabajador. */
  liquido: number;
  previredTrabajador: number;
  previredEmpleador: number;
}

/**
 * Montos que salen de la liquidación guardada. El servidor los calcula desde el
 * documento, nunca desde lo que mande el navegador. Las liquidaciones antiguas
 * sin `costoEmpleador` usan el total de haberes, como siempre.
 */
export function montosDeLiquidacion(
  liq: Pick<
    LiquidacionSueldo,
    | "periodo"
    | "costoEmpleador"
    | "totalHaberes"
    | "alcanceLiquido"
    | "descuentoAFP"
    | "descuentoSalud"
    | "descuentoSeguroCesantia"
  >,
): MontosLiquidacion {
  return {
    costoEmpresa: Math.round(
      costoTotalEmpleadorNormalizado(liq.periodo, liq.costoEmpleador) ?? liq.totalHaberes ?? 0,
    ),
    liquido: liq.alcanceLiquido ?? 0,
    previredTrabajador:
      (liq.descuentoAFP?.monto || 0) +
      (liq.descuentoSalud?.monto || 0) +
      (liq.descuentoSeguroCesantia || 0),
    previredEmpleador: aporteEmpleadorPrevired(liq.costoEmpleador, liq.periodo),
  };
}
