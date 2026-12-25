/**
 * Planificador de la Carta Gantt de la pantalla Programación.
 *
 * Calcula, sobre las dependencias de las tareas (`predecesoras`, fin-a-inicio
 * sin desfase), el método del camino crítico (CPM) en DÍAS HÁBILES DE CHILE
 * (lunes a viernes sin feriados, ver `calendarioChile`):
 *
 *  - Pasada hacia adelante: cada tarea parte el primer día hábil posterior al
 *    término de su predecesora más tardía (o en su inicio fijado por el
 *    usuario, si es más tarde, o hoy si no tiene nada que la retenga).
 *  - Pasada hacia atrás: la fecha más tardía de cada tarea sin atrasar la obra.
 *  - Holgura = días hábiles que puede correrse sin atrasar el término.
 *    Solo las tareas con holgura 0 son críticas.
 *
 * Modelo simple y explícito: solo dependencias fin-a-inicio sin desfase, una
 * duración en días hábiles por tarea, sin calendarios por cuadrilla ni
 * recursos. El avance real no cambia las fechas planificadas.
 *
 * El inicio de las tareas sin predecesoras queda fijado (`inicioManual: true`)
 * al planificar: es la fecha de partida de la obra y no debe correrse sola cada
 * día. Las tareas con predecesoras se recalculan siempre.
 *
 * Datos antiguos: los documentos guardados sin `inicioManual` siguen leyéndose;
 * si traen `inicioEstimado` se respeta como fecha mínima de inicio (así lo
 * hacía `MotorGantt`).
 */
import type { NodoGantt } from "./timelineEngine";
import {
  calendarioCubre,
  diasHabilesEntre,
  proximoDiaHabil,
  sumarDiasHabiles,
} from "./calendarioChile";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export interface OpcionesPlan {
  /** Hoy en "YYYY-MM-DD" (hora de Chile). Solo se pasa en pruebas. */
  hoyISO?: string;
}

export interface ResultadoPlan {
  /** Tareas con inicio, término (último día de trabajo, inclusive) y holgura calculados. */
  tareas: NodoGantt[];
  /** IDs con holgura 0, en el orden de entrada. */
  rutaCritica: string[];
  inicioISO: string | null;
  terminoISO: string | null;
  /** Días hábiles del primer inicio al último término (camino más largo). */
  duracionTotalDiasHabiles: number;
  /** IDs atrapados en dependencias circulares. Si hay, no se calculan fechas. */
  ciclo: string[];
  /** La obra llega a años sin feriados cargados: las fechas pueden estar corridas. */
  calendarioInsuficiente: boolean;
}

const VACIO: ResultadoPlan = {
  tareas: [],
  rutaCritica: [],
  inicioISO: null,
  terminoISO: null,
  duracionTotalDiasHabiles: 0,
  ciclo: [],
  calendarioInsuficiente: false,
};

/** Lee una fecha guardada como Date, Timestamp de Firestore o texto y la deja como "YYYY-MM-DD". */
export function aISODia(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  let fecha: Date | null = null;
  if (valor instanceof Date) fecha = valor;
  else if (typeof valor === "string") {
    const m = /^(\d{4}-\d{2}-\d{2})/.exec(valor.trim());
    if (m) return m[1];
    fecha = new Date(valor);
  } else if (typeof valor === "number") fecha = new Date(valor);
  else if (typeof (valor as { toDate?: unknown }).toDate === "function") {
    fecha = (valor as { toDate: () => Date }).toDate();
  }
  if (!fecha || Number.isNaN(fecha.getTime())) return null;
  return fecha.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" a mediodía UTC: el mismo día en UTC y en Chile (la pantalla lee la fecha en UTC). */
export function isoAFecha(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

function duracionValida(t: NodoGantt): number {
  const d = Math.round(Number(t.duracionDias));
  return Number.isFinite(d) && d >= 1 ? d : 1;
}

export function planificarCronograma(
  tareasEntrada: readonly NodoGantt[],
  opciones: OpcionesPlan = {},
): ResultadoPlan {
  if (tareasEntrada.length === 0) return { ...VACIO };
  const hoy = proximoDiaHabil(opciones.hoyISO ?? fechaISOChile());

  // Con ids repetidos manda el último, igual que un mapa por id.
  const porId = new Map<string, NodoGantt>();
  for (const t of tareasEntrada) porId.set(t.tareaId, t);
  const ids = [...porId.keys()];

  const preds = new Map<string, string[]>();
  const sucesores = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const id of ids) {
    const validas = [...new Set(porId.get(id)!.predecesoras ?? [])].filter((p) => porId.has(p));
    preds.set(id, validas);
    for (const p of validas) sucesores.get(p)!.push(id);
  }

  // Orden topológico (Kahn); lo que no sale del orden está en un ciclo.
  const grado = new Map(ids.map((id) => [id, preds.get(id)!.length]));
  const cola = ids.filter((id) => grado.get(id) === 0);
  const orden: string[] = [];
  while (cola.length > 0) {
    const id = cola.shift()!;
    orden.push(id);
    for (const s of sucesores.get(id)!) {
      grado.set(s, grado.get(s)! - 1);
      if (grado.get(s) === 0) cola.push(s);
    }
  }
  if (orden.length < ids.length) {
    const enOrden = new Set(orden);
    return {
      ...VACIO,
      tareas: [...tareasEntrada],
      ciclo: ids.filter((id) => !enOrden.has(id)),
    };
  }

  // Inicio fijado por el usuario (fecha mínima de comienzo), llevado a día hábil.
  const manual = new Map<string, string>();
  for (const id of ids) {
    const t = porId.get(id)!;
    const iso = t.inicioManual === false ? null : aISODia(t.inicioEstimado);
    if (iso) manual.set(id, proximoDiaHabil(iso));
  }
  const base = [hoy, ...manual.values()].sort()[0];
  const indiceDe = (iso: string) => diasHabilesEntre(base, iso);

  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  for (const id of orden) {
    const dur = duracionValida(porId.get(id)!);
    let inicio = manual.has(id) ? indiceDe(manual.get(id)!) : 0;
    for (const p of preds.get(id)!) inicio = Math.max(inicio, ef.get(p)! + 1);
    es.set(id, inicio);
    ef.set(id, inicio + dur - 1);
  }
  const fin = Math.max(...ef.values());
  const inicioMin = Math.min(...es.values());

  const lf = new Map<string, number>();
  for (const id of [...orden].reverse()) {
    let tardio = fin;
    for (const s of sucesores.get(id)!) tardio = Math.min(tardio, lf.get(s)! - duracionValida(porId.get(s)!));
    lf.set(id, tardio);
  }

  const fechas = new Map<number, string>();
  const fechaDe = (idx: number) => {
    let f = fechas.get(idx);
    if (f === undefined) {
      f = sumarDiasHabiles(base, idx);
      fechas.set(idx, f);
    }
    return f;
  };

  const tareas: NodoGantt[] = [];
  const rutaCritica: string[] = [];
  const vistas = new Set<string>();
  for (const t of tareasEntrada) {
    if (vistas.has(t.tareaId) || porId.get(t.tareaId) !== t) continue;
    vistas.add(t.tareaId);
    const holgura = lf.get(t.tareaId)! - ef.get(t.tareaId)!;
    if (holgura === 0) rutaCritica.push(t.tareaId);
    tareas.push({
      ...t,
      duracionDias: duracionValida(t),
      inicioEstimado: isoAFecha(fechaDe(es.get(t.tareaId)!)),
      terminoEstimado: isoAFecha(fechaDe(ef.get(t.tareaId)!)),
      holgura,
      // La primera tarea (sin predecesoras) ancla el inicio de la obra: se deja
      // fijada para que el cronograma guardado no se corra solo cada día.
      inicioManual: manual.has(t.tareaId)
        ? t.inicioManual
        : preds.get(t.tareaId)!.length === 0,
    });
  }

  const terminoISO = fechaDe(fin);
  const inicioISO = fechaDe(inicioMin);
  return {
    tareas,
    rutaCritica,
    inicioISO,
    terminoISO,
    duracionTotalDiasHabiles: fin - inicioMin + 1,
    ciclo: [],
    calendarioInsuficiente: !calendarioCubre(terminoISO),
  };
}

// ── Duración estimada desde el presupuesto ───────────────────────────────────

/**
 * Estimación inicial de duración: 1 día hábil por cada 10 unidades de la
 * partida. NO es un dato de la obra (no conoce rendimientos ni cuadrillas):
 * toda tarea que nace de aquí queda con `duracionEstimada: true` hasta que
 * alguien ingrese su duración real.
 */
export function estimarDuracionDias(cantidad: number): number {
  const c = Number(cantidad);
  return Number.isFinite(c) ? Math.max(1, Math.round(c / 10)) : 1;
}

export interface PartidaParaCronograma {
  id: string;
  codigo?: string;
  cantidad: number;
  avancePct?: number;
}

/**
 * Importación inicial desde las partidas del presupuesto: una tarea por
 * partida, en cadena (cada una depende de la anterior), con duración ESTIMADA
 * y fechas calculadas en días hábiles de Chile desde hoy. El orden en cadena y
 * las duraciones son un borrador editable.
 */
export function nodosDesdePartidas(
  partidas: readonly PartidaParaCronograma[],
  hoyISO?: string,
): NodoGantt[] {
  const nodos: NodoGantt[] = partidas.map((p, idx) => ({
    tareaId: p.codigo || p.id,
    partidaId: p.id,
    duracionDias: estimarDuracionDias(p.cantidad),
    duracionEstimada: true,
    predecesoras: idx > 0 ? [partidas[idx - 1].codigo || partidas[idx - 1].id] : [],
    recursos: [],
    avanceReal: p.avancePct || 0,
    holgura: 0,
    inicioManual: false,
  }));
  return planificarCronograma(nodos, { hoyISO }).tareas;
}

// ── Avance desde el parte diario ─────────────────────────────────────────────

/**
 * El parte diario suma metrado a la partida (`avancePct` derivado). Si la
 * tarea apunta a esa partida (`partidaId`) y la partida ya tiene avance, la
 * tarea muestra ese avance. Con avance 0 no se toca el valor manual, para no
 * borrar lo que alguien anotó antes de que hubiera partes.
 */
export function aplicarAvanceDesdePartidas(
  tareas: readonly NodoGantt[],
  partidas: readonly { id: string; avancePct?: number }[],
): NodoGantt[] {
  const avance = new Map<string, number>();
  for (const p of partidas) {
    if (typeof p.avancePct === "number" && Number.isFinite(p.avancePct) && p.avancePct > 0) {
      avance.set(p.id, Math.min(100, Math.round(p.avancePct)));
    }
  }
  return tareas.map((t) => {
    const pct = avance.get(t.partidaId);
    return pct === undefined || pct === t.avanceReal ? t : { ...t, avanceReal: pct };
  });
}

// ── Costo del atraso ─────────────────────────────────────────────────────────

/**
 * Costo del atraso = días de atraso del término × gasto general diario REAL de
 * la obra. Sin ese dato (no existe en el proyecto todavía) devuelve null: la
 * pantalla muestra solo los días y no inventa un monto.
 */
export function costoDelAtraso(diasAtraso: number, costoDiarioGG: number | undefined): number | null {
  if (typeof costoDiarioGG !== "number" || !Number.isFinite(costoDiarioGG) || costoDiarioGG <= 0) return null;
  return Math.max(0, diasAtraso) * costoDiarioGG;
}
