/**
 * Planificador de la Carta Gantt de la pantalla Programación.
 *
 * Método del camino crítico (CPM) en DÍAS HÁBILES DE CHILE (lunes a viernes, o
 * a sábado si la obra trabaja 6 días, sin feriados; ver `calendarioChile`), con
 * las reglas de Microsoft Project para tareas «lo antes posible»:
 *
 *  - Dependencias FC, CC, FF y CF con desfase en días hábiles (positivo o
 *    negativo). Son límites «no antes de»: manda la más exigente.
 *  - Inicio fijado por el usuario = «no comenzar antes del» (SNET).
 *  - Sin nada que la retenga, la tarea parte con la obra.
 *  - Holgura total = días que puede correrse sin atrasar el término de la obra;
 *    holgura libre = sin atrasar a ninguna sucesora. Crítica = holgura total 0.
 *  - Duración 0 = hito: el que sigue al término de una tarea cae ese mismo día.
 *
 * https://support.microsoft.com/en-us/project/link-tasks-in-a-project
 * https://support.microsoft.com/en-us/project/add-lead-or-lag-time-to-a-task
 * https://support.microsoft.com/en-gb/project/critical-fields
 * https://support.microsoft.com/en-gb/project/free-slack-task-field
 *
 * Fuera del modelo: tareas resumen, recursos, calendarios por tarea y
 * reprogramación por avance real (el avance no mueve las fechas planificadas).
 *
 * El inicio de las tareas sin predecesoras queda fijado (`inicioManual: true`)
 * al planificar: es la fecha de partida de la obra y no debe correrse sola cada
 * día. Las tareas con predecesoras se recalculan siempre.
 *
 * Datos antiguos: los documentos guardados sin `inicioManual` siguen leyéndose;
 * si traen `inicioEstimado` se respeta como fecha mínima de inicio. Los que no
 * traen `vinculos` son fin a comienzo sin desfase, como siempre.
 */
import type { NodoGantt, VinculoPredecesora } from "./timelineEngine";
import {
  calendarioCubre,
  diasHabilesEntre,
  leerSemanaLaboral,
  proximoDiaHabil,
  sumarDiasHabiles,
  type SemanaLaboral,
} from "./calendarioChile";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export interface OpcionesPlan {
  /** Hoy en "YYYY-MM-DD" (hora de Chile). Solo se pasa en pruebas. */
  hoyISO?: string;
  /** Días de trabajo por semana. Por defecto 5 (lunes a viernes). */
  semana?: SemanaLaboral;
}

export interface ResultadoPlan {
  /** Tareas con inicio, término (último día de trabajo, inclusive) y holgura calculados. */
  tareas: NodoGantt[];
  /** IDs con holgura 0, en el orden de entrada. */
  rutaCritica: string[];
  inicioISO: string | null;
  terminoISO: string | null;
  /** Holgura libre por tarea, en días hábiles. */
  holguraLibre: ReadonlyMap<string, number>;
  /** Inicio que darían solo las dependencias, para las tareas que las tienen. */
  inicioPorVinculos: ReadonlyMap<string, string>;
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
  holguraLibre: new Map(),
  inicioPorVinculos: new Map(),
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

/** Días hábiles enteros. 0 es un hito; lo ilegible o negativo vale 1. */
function duracionValida(t: NodoGantt): number {
  const crudo: unknown = t.duracionDias;
  if (crudo === null || crudo === undefined || crudo === "") return 1;
  const d = Math.round(Number(crudo));
  return Number.isFinite(d) && d >= 0 ? d : 1;
}

/** Fecha «no comenzar antes del» de la tarea, o null si su inicio es calculado. */
export function inicioFijado(t: NodoGantt): string | null {
  return t.inicioManual === false ? null : (aISODia(t.noAntesDe) ?? aISODia(t.inicioEstimado));
}

/** Tipo y desfase del enlace con `predecesora`; sin dato es fin a comienzo sin desfase. */
export function vinculoCon(t: NodoGantt, predecesora: string): VinculoPredecesora {
  const v = Array.isArray(t.vinculos) ? t.vinculos.find((x) => x?.predecesora === predecesora) : undefined;
  const desfase = Math.round(Number(v?.desfase));
  return {
    predecesora,
    tipo: v?.tipo === "CC" || v?.tipo === "FF" || v?.tipo === "CF" ? v.tipo : "FC",
    desfase: Number.isFinite(desfase) ? desfase : 0,
    ...(v?.supuesto ? { supuesto: true } : {}),
  };
}

export function planificarCronograma(
  tareasEntrada: readonly NodoGantt[],
  opciones: OpcionesPlan = {},
): ResultadoPlan {
  if (tareasEntrada.length === 0) return { ...VACIO };
  const semana = opciones.semana ?? 5;
  const hoy = proximoDiaHabil(opciones.hoyISO ?? fechaISOChile(), semana);

  // Con ids repetidos manda el último, igual que un mapa por id.
  const porId = new Map<string, NodoGantt>();
  for (const t of tareasEntrada) porId.set(t.tareaId, t);
  const ids = [...porId.keys()];
  const dur = new Map(ids.map((id) => [id, duracionValida(porId.get(id)!)]));

  const preds = new Map<string, VinculoPredecesora[]>();
  const sucesores = new Map<string, { id: string; v: VinculoPredecesora }[]>(ids.map((id) => [id, []]));
  for (const id of ids) {
    const t = porId.get(id)!;
    const validas = [...new Set(t.predecesoras ?? [])].filter((p) => porId.has(p)).map((p) => vinculoCon(t, p));
    preds.set(id, validas);
    for (const v of validas) sucesores.get(v.predecesora)!.push({ id, v });
  }

  // Orden topológico (Kahn); lo que no sale del orden está en un ciclo.
  const grado = new Map(ids.map((id) => [id, preds.get(id)!.length]));
  const cola = ids.filter((id) => grado.get(id) === 0);
  const orden: string[] = [];
  while (cola.length > 0) {
    const id = cola.shift()!;
    orden.push(id);
    for (const s of sucesores.get(id)!) {
      grado.set(s.id, grado.get(s.id)! - 1);
      if (grado.get(s.id) === 0) cola.push(s.id);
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
    const iso = inicioFijado(porId.get(id)!);
    if (iso) manual.set(id, proximoDiaHabil(iso, semana));
  }
  // La obra parte con su primera tarea fijada que no depende de otra; si no hay, hoy.
  const partidas = ids.filter((id) => preds.get(id)!.length === 0 && manual.has(id)).map((id) => manual.get(id)!);
  const partidaObra = partidas.sort()[0] ?? hoy;
  const base = [partidaObra, ...manual.values()].sort()[0];
  const indiceDe = (iso: string) => diasHabilesEntre(base, iso, semana);
  const inicioObra = indiceDe(partidaObra);

  // Los índices son instantes: `es` es el comienzo del día hábil n.º `es` y `ef`
  // el comienzo del siguiente al último trabajado (fin exclusivo). `finDeDia`
  // marca los hitos que caen al terminar un día y no al empezar el siguiente.
  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  const finDeDia = new Map<string, boolean>();
  const porVinculos = new Map<string, number>();
  for (const id of orden) {
    const d = dur.get(id)!;
    const piso = manual.has(id) ? indiceDe(manual.get(id)!) : inicioObra;
    let inicio = piso;
    let alCierre = false;
    let soloVinculos = inicioObra;
    for (const { predecesora: p, tipo, desfase } of preds.get(id)!) {
      const desdeFin = tipo === "FC" || tipo === "FF";
      const ref = (desdeFin ? ef.get(p)! : es.get(p)!) + desfase;
      const limite = tipo === "FC" || tipo === "CC" ? ref : ref - d;
      const cierre = dur.get(p) === 0 ? finDeDia.get(p)! : desdeFin;
      soloVinculos = Math.max(soloVinculos, limite);
      if (limite > inicio) {
        inicio = limite;
        alCierre = cierre;
      } else if (limite === inicio && inicio > piso) {
        alCierre = alCierre && cierre;
      }
    }
    es.set(id, inicio);
    ef.set(id, inicio + d);
    finDeDia.set(id, d === 0 && alCierre);
    if (preds.get(id)!.length > 0) porVinculos.set(id, soloVinculos);
  }
  const fin = Math.max(...ef.values());
  const inicioMin = Math.min(...es.values());

  const lf = new Map<string, number>();
  const holguraLibre = new Map<string, number>();
  for (const id of [...orden].reverse()) {
    const d = dur.get(id)!;
    let tardio = fin;
    let libre = Infinity;
    for (const { id: s, v } of sucesores.get(id)!) {
      const alInicio = v.tipo === "FC" || v.tipo === "CC";
      const desdeFin = v.tipo === "FC" || v.tipo === "FF";
      const lfS = lf.get(s)!;
      const limite = (alInicio ? lfS - dur.get(s)! : lfS) - v.desfase;
      tardio = Math.min(tardio, desdeFin ? limite : limite + d);
      const temprano = (alInicio ? es.get(s)! : ef.get(s)!) - v.desfase;
      libre = Math.min(libre, temprano - (desdeFin ? ef.get(id)! : es.get(id)!));
    }
    lf.set(id, tardio);
    const total = tardio - ef.get(id)!;
    holguraLibre.set(id, Math.min(libre, total));
  }

  const fechas = new Map<number, string>();
  const fechaDe = (idx: number) => {
    let f = fechas.get(idx);
    if (f === undefined) {
      f = sumarDiasHabiles(base, idx, semana);
      fechas.set(idx, f);
    }
    return f;
  };

  const tareas: NodoGantt[] = [];
  const rutaCritica: string[] = [];
  const vistas = new Set<string>();
  let inicioISO: string | null = null;
  let terminoISO: string | null = null;
  for (const t of tareasEntrada) {
    const id = t.tareaId;
    if (vistas.has(id) || porId.get(id) !== t) continue;
    vistas.add(id);
    const d = dur.get(id)!;
    const holgura = lf.get(id)! - ef.get(id)!;
    if (holgura === 0) rutaCritica.push(id);
    const primero = fechaDe(finDeDia.get(id) ? es.get(id)! - 1 : es.get(id)!);
    const ultimo = d === 0 ? primero : fechaDe(ef.get(id)! - 1);
    if (!inicioISO || primero < inicioISO) inicioISO = primero;
    if (!terminoISO || ultimo > terminoISO) terminoISO = ultimo;
    const esPartida = preds.get(id)!.length === 0;
    const fijado = manual.has(id) ? inicioFijado(t) : esPartida ? primero : null;
    tareas.push({
      ...t,
      duracionDias: d,
      inicioEstimado: isoAFecha(primero),
      terminoEstimado: isoAFecha(ultimo),
      holgura,
      // La primera tarea (sin predecesoras) ancla el inicio de la obra: se deja
      // fijada para que el cronograma guardado no se corra solo cada día.
      inicioManual: manual.has(id) ? t.inicioManual : esPartida,
      noAntesDe: fijado ?? undefined,
    });
  }

  return {
    tareas,
    rutaCritica,
    inicioISO,
    terminoISO,
    holguraLibre,
    inicioPorVinculos: new Map([...porVinculos].map(([id, idx]) => [id, fechaDe(idx)])),
    duracionTotalDiasHabiles: fin - inicioMin,
    ciclo: [],
    calendarioInsuficiente: !!terminoISO && !calendarioCubre(terminoISO),
  };
}

// ── Avance planificado (curva S) ─────────────────────────────────────────────

/**
 * Avance planificado acumulado, en las MISMAS fechas que muestra el Gantt: cada
 * tarea pesa su duración y avanza parejo por día hábil. Cada punto vale al
 * cierre de su día: 0 % el día anterior al inicio, uno por semana y 100 % el día
 * del término. Antes se contaba en días corridos y terminaba semanas antes.
 */
export function curvaPlanificada(
  tareas: readonly NodoGantt[],
  semana: SemanaLaboral = 5,
): { fecha: Date; avancePct: number }[] {
  const tramos = tareas.flatMap((t) => {
    const inicio = aISODia(t.inicioEstimado);
    const termino = aISODia(t.terminoEstimado);
    const dias = duracionValida(t);
    return inicio && termino && dias > 0 ? [{ inicio, termino, dias }] : [];
  });
  if (tramos.length === 0) return [];
  const inicio = tramos.map((t) => t.inicio).sort()[0];
  const termino = tramos.map((t) => t.termino).sort().at(-1)!;
  const total = tramos.reduce((s, t) => s + t.dias, 0);
  const desde = tramos.map((t) => ({ dias: t.dias, idx: diasHabilesEntre(inicio, t.inicio, semana) }));
  const masDias = (iso: string, n: number) => {
    const d = isoAFecha(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const puntos = [{ fecha: isoAFecha(masDias(inicio, -1)), avancePct: 0 }];
  for (let corte = masDias(inicio, 6); corte < termino; corte = masDias(corte, 7)) {
    const hechos = diasHabilesEntre(inicio, corte, semana) + 1;
    const suma = desde.reduce((s, t) => s + Math.min(t.dias, Math.max(0, hechos - t.idx)), 0);
    puntos.push({ fecha: isoAFecha(corte), avancePct: Math.round((suma / total) * 10000) / 100 });
  }
  puntos.push({ fecha: isoAFecha(termino), avancePct: 100 });
  return puntos;
}

/**
 * Tareas de un documento guardado de Programación con las fechas recalculadas
 * (las mismas que muestra el Gantt), o null si no traen lo necesario o tienen
 * un ciclo de dependencias.
 */
export function tareasVigentes(
  data: { tareas?: unknown; semanaLaboral?: unknown } | null | undefined,
): NodoGantt[] | null {
  const tareas = (Array.isArray(data?.tareas) ? data.tareas : []) as NodoGantt[];
  const calculable =
    tareas.length > 0 &&
    tareas.every(
      (t) =>
        typeof t?.duracionDias === "number" &&
        Array.isArray(t.predecesoras) &&
        (t.predecesoras.length > 0 || aISODia(t.inicioEstimado) !== null),
    );
  if (!calculable) return null;
  const plan = planificarCronograma(tareas, { semana: leerSemanaLaboral(data?.semanaLaboral) });
  return plan.ciclo.length === 0 ? plan.tareas : null;
}

/**
 * Curva planificada de un documento guardado de Programación, pesada por
 * DURACIÓN (la que muestra la Carta Gantt). Si sus tareas alcanzan para
 * recalcular, se recalcula (los guardados antes del 29-dic-2026 traen la curva
 * en días corridos); si no, se usa la guardada. Para comparar contra el valor
 * ganado (SPI) se usa `calcularBaseProgramada`, que pesa por monto.
 */
export function curvaVigente(
  data: { tareas?: unknown; curvaS?: unknown; semanaLaboral?: unknown } | null | undefined,
): { fecha: string; avancePct: number }[] {
  const tareas = tareasVigentes(data);
  if (tareas) {
    return curvaPlanificada(tareas, leerSemanaLaboral(data?.semanaLaboral)).map((p) => ({
      fecha: p.fecha.toISOString().slice(0, 10),
      avancePct: p.avancePct,
    }));
  }
  return (Array.isArray(data?.curvaS) ? data.curvaS : []).flatMap((p: { fecha?: unknown; avancePct?: unknown }) => {
    const fecha = aISODia(p?.fecha);
    return fecha && typeof p.avancePct === "number" && Number.isFinite(p.avancePct)
      ? [{ fecha, avancePct: p.avancePct }]
      : [];
  });
}

// ── Cronograma importado ─────────────────────────────────────────────────────

/**
 * Tareas que vienen con fechas de otro programa. Si la fecha del archivo es la
 * que ya dan sus dependencias, el inicio queda calculado y se moverá con ellas;
 * si es posterior, se respeta como «no comenzar antes del».
 */
export function planificarImportadas(tareas: readonly NodoGantt[], semana: SemanaLaboral = 5): NodoGantt[] {
  const plan = planificarCronograma(tareas, { semana });
  if (plan.ciclo.length > 0) return [...tareas];
  const sueltas = plan.tareas.map((t) => {
    const calculado = plan.inicioPorVinculos.get(t.tareaId);
    const original = aISODia(t.inicioEstimado);
    return calculado && original && original <= calculado ? { ...t, inicioManual: false } : t;
  });
  return planificarCronograma(sueltas, { semana }).tareas;
}

// ── Borrador desde el presupuesto ────────────────────────────────────────────

export interface PartidaParaCronograma {
  id: string;
  codigo?: string;
  cantidad: number;
  avancePct?: number;
}

/**
 * Borrador desde el presupuesto: una tarea por partida, una después de otra. El
 * presupuesto no trae rendimientos ni cuadrillas, así que NO se inventan
 * duraciones: cada tarea parte en 1 día y marcada como estimada, igual que «1
 * día?» en Microsoft Project, y cada enlace queda marcado como supuesto.
 * https://support.microsoft.com/en-gb/project/estimated-task-field
 */
export function nodosDesdePartidas(
  entrada: readonly PartidaParaCronograma[],
  opciones: OpcionesPlan = {},
): NodoGantt[] {
  // Firestore las entrega por id interno: se ordenan por código (1.2 antes de 1.10).
  const partidas = [...entrada].sort((a, b) =>
    a.codigo && b.codigo
      ? a.codigo.localeCompare(b.codigo, "es", { numeric: true })
      : Number(!a.codigo) - Number(!b.codigo),
  );
  // El código identifica la tarea, salvo que venga vacío o repetido: con ids
  // iguales se perdían partidas o el cronograma quedaba en círculo.
  const usados = new Set<string>();
  const ids = partidas.map((p) => {
    const id = p.codigo && !usados.has(p.codigo) ? p.codigo : p.id;
    usados.add(id);
    return id;
  });
  const nodos: NodoGantt[] = partidas.map((p, idx) => ({
    tareaId: ids[idx],
    partidaId: p.id,
    duracionDias: 1,
    duracionEstimada: true,
    predecesoras: idx > 0 ? [ids[idx - 1]] : [],
    ...(idx > 0
      ? { vinculos: [{ predecesora: ids[idx - 1], tipo: "FC" as const, desfase: 0, supuesto: true }] }
      : {}),
    recursos: [],
    avanceReal: p.avancePct || 0,
    holgura: 0,
    inicioManual: false,
  }));
  return planificarCronograma(nodos, opciones).tareas;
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
