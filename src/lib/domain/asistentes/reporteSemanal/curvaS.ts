/**
 * Reporte del domingo — curva S, avance real y SPI.
 *
 * Todo puro y determinista. Reglas:
 *  - La curva PROGRAMADA es la que ya calculó el motor CPM y guarda la Carta
 *    Gantt (`herramientas/programacion.curvaS`); aquí solo se interpola. Sin esa
 *    curva NO se dibuja ninguna: el reporte lo dice (`faltantes.sinGantt`).
 *  - El avance REAL acumulado histórico se reconstruye de los partes diarios
 *    (cantidad ejecutada × precio unitario ÷ presupuesto). El punto de la semana
 *    vigente usa el avance actual del presupuesto (el mismo que `evmService`).
 *  - SPI = real ÷ programado. Si el denominador es 0 no hay SPI (`null`), nunca 0
 *    ni infinito.
 */
import { diasEntre, esFechaISO, semanaDeFecha, sumarDias } from "./semana";
import type {
  ParteDiarioFuente,
  PartidaFuente,
  PuntoCurva,
  PuntoProgramadoFuente,
} from "./tipos";

export const MAX_PUNTOS_CURVA = 260;

export function redondear(valor: number, decimales: number): number {
  const f = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * f) / f;
}

const clamp100 = (n: number) => Math.min(100, Math.max(0, n));

/**
 * Avance programado (0–100) en una fecha: interpolación lineal entre los puntos
 * de la curva; 0 antes del primero y 100 después del último (igual que
 * `evmService`). `null` si no hay curva.
 */
export function programadoEn(curva: PuntoProgramadoFuente[], fecha: string): number | null {
  const pts = curva
    .filter((p) => esFechaISO(p.fecha) && Number.isFinite(p.avancePct))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (pts.length === 0) return null;
  const primero = pts[0];
  const ultimo = pts[pts.length - 1];
  if (fecha < primero.fecha) return 0;
  if (fecha >= ultimo.fecha) return ultimo.fecha === fecha ? clamp100(ultimo.avancePct) : 100;
  for (let i = 1; i < pts.length; i++) {
    const b = pts[i];
    if (fecha <= b.fecha) {
      const a = pts[i - 1];
      const span = diasEntre(a.fecha, b.fecha);
      if (span <= 0) return clamp100(b.avancePct);
      const t = diasEntre(a.fecha, fecha) / span;
      return clamp100(a.avancePct + (b.avancePct - a.avancePct) * t);
    }
  }
  return 100;
}

/**
 * Avance físico 0–100 de una partida. Prioridad: `avancePct` del presupuesto
 * (lo que lee `evmService`); si es 0/ausente pero el parte diario acumuló
 * cantidad ejecutada, se deriva de ella (el parte diario NO actualiza
 * `avancePct`: sin este respaldo una obra con partes al día aparecería en 0 %).
 */
export function avanceRealPartida(p: PartidaFuente): {
  pct: number;
  fuente: "avancePct" | "cantidadEjecutada" | "ninguna";
} {
  const avance = typeof p.avancePct === "number" && Number.isFinite(p.avancePct) ? p.avancePct : 0;
  if (avance > 0) return { pct: clamp100(avance), fuente: "avancePct" };
  const ej = typeof p.cantidadEjecutada === "number" && Number.isFinite(p.cantidadEjecutada) ? p.cantidadEjecutada : 0;
  if (ej > 0 && p.cantidad > 0) return { pct: clamp100((ej / p.cantidad) * 100), fuente: "cantidadEjecutada" };
  return { pct: 0, fuente: "ninguna" };
}

/** Presupuesto contratado (BAC) y valor ganado (EV) de las partidas, y de dónde sale el avance. */
export function avanceRealActual(partidas: PartidaFuente[]): {
  pct: number | null;
  /** Sin redondear: el SPI se divide con este valor, igual que en la ficha de obra. */
  exacto: number | null;
  fuente: "avancePct" | "cantidadEjecutada" | "mixta" | "sin_datos";
} {
  let bac = 0;
  let ev = 0;
  const fuentes = new Set<string>();
  for (const p of partidas) {
    const sub = p.subtotal > 0 ? p.subtotal : 0;
    if (sub === 0) continue;
    const a = avanceRealPartida(p);
    bac += sub;
    ev += sub * (a.pct / 100);
    if (a.fuente !== "ninguna") fuentes.add(a.fuente);
  }
  if (bac <= 0) return { pct: null, exacto: null, fuente: "sin_datos" };
  const fuente = fuentes.size === 0 ? "sin_datos" : fuentes.size === 1 ? (fuentes.has("avancePct") ? "avancePct" : "cantidadEjecutada") : "mixta";
  return { pct: redondear((ev / bac) * 100, 1), exacto: (ev / bac) * 100, fuente };
}

/**
 * Avance real acumulado (0–100) al final de cada fecha pedida, reconstruido de
 * los partes diarios: Σ min(Σ cantidadHoy × PU, subtotal) ÷ BAC. `null` si no
 * hay presupuesto o no hay ningún parte con avance hasta esa fecha en adelante
 * (antes del primer parte no se afirma 0 %: no hay dato).
 */
export function realAcumuladoDesdePartes(
  partes: ParteDiarioFuente[],
  partidas: PartidaFuente[],
  fechas: string[],
): Map<string, number | null> {
  const pu = new Map<string, { pu: number; sub: number }>();
  let bac = 0;
  for (const p of partidas) {
    if (p.subtotal > 0) {
      bac += p.subtotal;
      const unit = p.precioUnitario > 0 ? p.precioUnitario : p.cantidad > 0 ? p.subtotal / p.cantidad : 0;
      pu.set(p.id, { pu: unit, sub: p.subtotal });
    }
  }
  const out = new Map<string, number | null>();
  const conAvance = partes
    .filter((p) => esFechaISO(p.fecha) && p.avance.some((a) => a.cantidadHoy > 0 && pu.has(a.partidaId)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const primera = conAvance[0]?.fecha;
  for (const f of fechas) {
    if (bac <= 0 || !primera || f < primera) {
      out.set(f, null);
      continue;
    }
    const acum = new Map<string, number>();
    for (const parte of conAvance) {
      if (parte.fecha > f) break;
      for (const a of parte.avance) {
        const ref = pu.get(a.partidaId);
        if (!ref || !(a.cantidadHoy > 0)) continue;
        acum.set(a.partidaId, (acum.get(a.partidaId) ?? 0) + a.cantidadHoy * ref.pu);
      }
    }
    let ev = 0;
    for (const [id, valor] of acum) ev += Math.min(valor, pu.get(id)!.sub);
    out.set(f, redondear(clamp100((ev / bac) * 100), 1));
  }
  return out;
}

/** SPI redondeado a 2 decimales; `null` si no hay base (denominador ≤ 0 o dato faltante). */
export function calcularSpi(real: number | null, programado: number | null): number | null {
  if (real === null || programado === null || !(programado > 0) || real < 0) return null;
  return redondear(real / programado, 2);
}

/** Domingos (fin de semana) desde la semana de `desde` hasta la de `hasta`, acotado a `MAX_PUNTOS_CURVA`. */
export function domingosEntre(desde: string, hasta: string): string[] {
  const out: string[] = [];
  let cursor = semanaDeFecha(desde).fin;
  const limite = semanaDeFecha(hasta).fin;
  while (cursor <= limite && out.length < MAX_PUNTOS_CURVA) {
    out.push(cursor);
    cursor = sumarDias(cursor, 7);
  }
  return out;
}

export interface EntradaSerie {
  curvaProgramada: PuntoProgramadoFuente[];
  /** Domingo de la semana reportada. */
  finSemana: string;
  /** Real acumulado reconstruido por fecha (puede traer `null`). */
  realPorFecha: Map<string, number | null>;
  /** Real actual del presupuesto; se usa SOLO en el punto de la semana si `usarActualEnSemana`. */
  realActual: number | null;
  usarActualEnSemana: boolean;
  /**
   * Fecha hasta la que llegan los datos. Si es anterior al domingo (reporte
   * manual a mitad de semana), el real se dibuja en esa fecha y no el domingo.
   */
  fechaCorte?: string;
}

/**
 * Serie semanal para el gráfico: un punto por domingo desde el inicio del
 * programa hasta lo que llegue más tarde entre el término programado y la semana
 * reportada. `programado` es `null` en todos los puntos si no hay curva; `real`
 * existe solo hasta la semana reportada.
 */
export function construirSerieCurva(e: EntradaSerie): PuntoCurva[] {
  const fechasCurva = e.curvaProgramada.filter((p) => esFechaISO(p.fecha)).map((p) => p.fecha).sort();
  const inicio = fechasCurva[0] ?? e.finSemana;
  const termino = fechasCurva.length > 0 && fechasCurva[fechasCurva.length - 1] > e.finSemana ? fechasCurva[fechasCurva.length - 1] : e.finSemana;
  let domingos = domingosEntre(inicio, termino);
  // Si el programa es más largo que el tope, se conserva la ventana que contiene la semana reportada.
  if (!domingos.includes(e.finSemana)) {
    domingos = domingosEntre(sumarDias(e.finSemana, -7 * (MAX_PUNTOS_CURVA - 1)), e.finSemana);
  }
  const corteAnticipado = e.fechaCorte !== undefined && e.fechaCorte < e.finSemana;
  const serie = domingos.map((fecha): PuntoCurva => {
    const programado = programadoEn(e.curvaProgramada, fecha);
    let real: number | null = null;
    if (fecha < e.finSemana) {
      real = e.realPorFecha.get(fecha) ?? null;
    } else if (fecha === e.finSemana && !corteAnticipado) {
      real = e.usarActualEnSemana && e.realActual !== null ? e.realActual : (e.realPorFecha.get(fecha) ?? null);
    }
    return { fecha, programado: programado === null ? null : redondear(programado, 1), real };
  });
  if (corteAnticipado && e.fechaCorte) {
    const programado = programadoEn(e.curvaProgramada, e.fechaCorte);
    const punto: PuntoCurva = {
      fecha: e.fechaCorte,
      programado: programado === null ? null : redondear(programado, 1),
      real: e.usarActualEnSemana ? e.realActual : (e.realPorFecha.get(e.fechaCorte) ?? null),
    };
    const idx = serie.findIndex((p) => p.fecha === e.finSemana);
    serie.splice(idx < 0 ? serie.length : idx, 0, punto);
  }
  return serie;
}
