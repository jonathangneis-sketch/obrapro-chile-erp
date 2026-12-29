/**
 * Edición del cronograma: lo que hace cada acción de la pantalla Programación
 * sobre las tareas, y las cifras que se muestran junto al Gantt. Todo puro.
 *
 * La edición instalada de dhtmlx-gantt (Community, MIT) no trae calendario
 * laboral, programación automática, ruta crítica, holguras ni línea base (ver su
 * README, «Community vs PRO»): solo dibuja y deja arrastrar en días corridos.
 * Por eso la conversión a días hábiles se hace aquí.
 */
import type { NodoGantt, TipoVinculo } from "./timelineEngine";
import { aISODia, isoAFecha, vinculoCon } from "./planificador";
import {
  diasHabilesEntre,
  diasHabilesIncluidos,
  proximoDiaHabil,
  type SemanaLaboral,
} from "./calendarioChile";

const UN_DIA_MS = 86_400_000;
const masDias = (iso: string, n: number) =>
  new Date(isoAFecha(iso).getTime() + n * UN_DIA_MS).toISOString().slice(0, 10);

// ── Enlaces ──────────────────────────────────────────────────────────────────

/** Tipos de enlace de dhtmlx-gantt: 0 fin-comienzo, 1 comienzo-comienzo, 2 fin-fin, 3 comienzo-fin. */
const TIPO_DHTMLX: Record<TipoVinculo, string> = { FC: "0", CC: "1", FF: "2", CF: "3" };

export function tipoADhtmlx(tipo: TipoVinculo): string {
  return TIPO_DHTMLX[tipo];
}

export function tipoDesdeDhtmlx(tipo: unknown): TipoVinculo {
  const par = Object.entries(TIPO_DHTMLX).find(([, n]) => n === String(tipo));
  return (par?.[0] as TipoVinculo | undefined) ?? "FC";
}

/** ¿Hacer que `sucesora` dependa de `predecesora` cerraría un círculo? */
export function creaCiclo(tareas: readonly NodoGantt[], predecesora: string, sucesora: string): boolean {
  const porId = new Map(tareas.map((t) => [t.tareaId, t]));
  const pendientes = [predecesora];
  const vistas = new Set<string>();
  while (pendientes.length > 0) {
    const id = pendientes.pop()!;
    if (id === sucesora) return true;
    if (vistas.has(id)) continue;
    vistas.add(id);
    pendientes.push(...(porId.get(id)?.predecesoras ?? []));
  }
  return false;
}

export function agregarVinculo(
  tareas: readonly NodoGantt[],
  predecesora: string,
  sucesora: string,
  tipo: TipoVinculo = "FC",
  desfase = 0,
): NodoGantt[] {
  return tareas.map((t) => {
    if (t.tareaId !== sucesora) return t;
    const preds = t.predecesoras ?? [];
    return {
      ...t,
      predecesoras: preds.includes(predecesora) ? preds : [...preds, predecesora],
      vinculos: [
        ...preds.filter((p) => p !== predecesora).map((p) => vinculoCon(t, p)),
        { predecesora, tipo, desfase },
      ],
    };
  });
}

export function quitarVinculo(tareas: readonly NodoGantt[], predecesora: string, sucesora: string): NodoGantt[] {
  return tareas.map((t) =>
    t.tareaId !== sucesora
      ? t
      : {
          ...t,
          predecesoras: (t.predecesoras ?? []).filter((p) => p !== predecesora),
          ...(t.vinculos ? { vinculos: t.vinculos.filter((v) => v.predecesora !== predecesora) } : {}),
        },
  );
}

/** Tarea en blanco para el formulario, con un id que no choca. No se guarda hasta confirmar. */
export function nuevaTarea(tareas: readonly NodoGantt[], inicioISO: string): NodoGantt {
  const usados = new Set(tareas.map((t) => t.tareaId));
  let n = tareas.length + 1;
  while (usados.has(`T${n}`)) n++;
  return {
    tareaId: `T${n}`,
    partidaId: "",
    nombre: "Nueva tarea",
    duracionDias: 1,
    predecesoras: [],
    recursos: [],
    avanceReal: 0,
    holgura: 0,
    inicioEstimado: isoAFecha(inicioISO),
    inicioManual: true,
  };
}

/** Borra la tarea y los enlaces que la usaban. */
export function eliminarTarea(tareas: readonly NodoGantt[], tareaId: string): NodoGantt[] {
  return tareas
    .filter((t) => t.tareaId !== tareaId)
    .map((t) => ((t.predecesoras ?? []).includes(tareaId) ? quitarVinculo([t], tareaId, t.tareaId)[0] : t));
}

// ── Barras ───────────────────────────────────────────────────────────────────

/** Fecha de calendario local de lo que entrega el Gantt. Suma 2 h por si el cambio de hora dejó 23:00 o 01:00. */
export function isoLocal(valor: Date): string | null {
  if (Number.isNaN(valor.getTime())) return null;
  const d = new Date(valor.getTime() + 2 * 3_600_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Fechas que se le pasan a dhtmlx: su `end_date` es exclusivo (el día siguiente al último trabajado). */
export function barraParaDhtmlx(t: NodoGantt): { start_date: string; end_date: string } | null {
  const inicio = aISODia(t.inicioEstimado);
  if (!inicio) return null;
  const termino = aISODia(t.terminoEstimado) ?? inicio;
  return { start_date: inicio, end_date: t.duracionDias === 0 ? inicio : masDias(termino, 1) };
}

/**
 * Aplica lo que la persona hizo con la barra. `inicio` y `finExclusivo` son las
 * fechas que devuelve dhtmlx.
 *  - Moverla fija «no comenzar antes del» y conserva los días hábiles.
 *  - Estirar un extremo cambia la duración: días hábiles que cubre la barra.
 */
export function aplicarBarra(
  t: NodoGantt,
  barra: { inicio: string; finExclusivo: string },
  semana: SemanaLaboral = 5,
): NodoGantt {
  const actual = barraParaDhtmlx(t);
  if (!actual) return t;
  const cambioInicio = barra.inicio !== actual.start_date;
  const cambioFin = barra.finExclusivo !== actual.end_date;
  if (!cambioInicio && !cambioFin) return t;
  const largo = (a: string, b: string) => Math.round((isoAFecha(b).getTime() - isoAFecha(a).getTime()) / UN_DIA_MS);
  const fijarInicio = cambioInicio
    ? {
        inicioEstimado: isoAFecha(proximoDiaHabil(barra.inicio, semana)),
        noAntesDe: proximoDiaHabil(barra.inicio, semana),
        inicioManual: true,
      }
    : {};
  if (t.duracionDias === 0 || largo(barra.inicio, barra.finExclusivo) === largo(actual.start_date, actual.end_date)) {
    return { ...t, ...fijarInicio };
  }
  return {
    ...t,
    ...fijarInicio,
    duracionDias: Math.max(1, diasHabilesIncluidos(barra.inicio, masDias(barra.finExclusivo, -1), semana)),
    duracionEstimada: false,
  };
}

// ── Cifras ───────────────────────────────────────────────────────────────────

/**
 * Avance de la obra como el «% completado» de una tarea resumen en Microsoft
 * Project: suma de duración avanzada ÷ suma de duración.
 * https://learn.microsoft.com/en-us/answers/questions/5110117/
 */
export function avancePorDuracion(tareas: readonly NodoGantt[]): number | null {
  const total = tareas.reduce((s, t) => s + (t.duracionDias || 0), 0);
  if (total <= 0) return null;
  const hecho = tareas.reduce(
    (s, t) => s + (t.duracionDias || 0) * Math.min(100, Math.max(0, t.avanceReal || 0)),
    0,
  );
  return Math.round((hecho / total) * 10) / 10;
}

// ── Línea base ───────────────────────────────────────────────────────────────

export interface LineaBase {
  /** Día en que se fijó, "YYYY-MM-DD". */
  fijadaEl: string;
  tareas: { tareaId: string; inicio: string; termino: string }[];
}

export function crearLineaBase(tareas: readonly NodoGantt[], hoyISO: string): LineaBase {
  return {
    fijadaEl: hoyISO,
    tareas: tareas.flatMap((t) => {
      const inicio = aISODia(t.inicioEstimado);
      const termino = aISODia(t.terminoEstimado);
      return inicio && termino ? [{ tareaId: t.tareaId, inicio, termino }] : [];
    }),
  };
}

/** Lo guardado como línea base, o null si falta o está incompleto. */
export function leerLineaBase(valor: unknown): LineaBase | null {
  const v = valor as Partial<LineaBase> | null | undefined;
  if (!v || typeof v.fijadaEl !== "string" || !Array.isArray(v.tareas)) return null;
  const tareas = v.tareas.filter(
    (t) => typeof t?.tareaId === "string" && !!aISODia(t.inicio) && !!aISODia(t.termino),
  );
  return tareas.length > 0 ? { fijadaEl: v.fijadaEl, tareas } : null;
}

/**
 * Variación del término en días hábiles: término actual − término de la línea
 * base (positivo = atraso), como «Finish Variance» de Microsoft Project.
 * https://support.microsoft.com/en-us/office/finish-variance-fields-2b630199-4211-4b5a-b5f2-d1efc24ec4e7
 */
export function variacionTermino(
  tareas: readonly NodoGantt[],
  base: LineaBase,
  semana: SemanaLaboral = 5,
): { porTarea: Map<string, number>; obra: number | null } {
  const termino = new Map(base.tareas.map((t) => [t.tareaId, t.termino]));
  const porTarea = new Map<string, number>();
  let ultimo: string | null = null;
  for (const t of tareas) {
    const actual = aISODia(t.terminoEstimado);
    if (!actual) continue;
    if (!ultimo || actual > ultimo) ultimo = actual;
    const previo = termino.get(t.tareaId);
    if (previo) porTarea.set(t.tareaId, diasHabilesEntre(previo, actual, semana));
  }
  const ultimoBase = [...termino.values()].sort().at(-1) ?? null;
  return { porTarea, obra: ultimo && ultimoBase ? diasHabilesEntre(ultimoBase, ultimo, semana) : null };
}
