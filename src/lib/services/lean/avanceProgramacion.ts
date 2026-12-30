/**
 * Puente entre el Plan semanal y la carta Gantt de la pantalla Programación.
 *
 * La pantalla Programación guarda su Gantt en `proyectos/{obra}/herramientas/
 * programacion` (lista de `NodoGantt`). El Plan semanal leía y escribía en otra
 * colección, `proyectos/{obra}/cronograma`, que esa pantalla no usa: las
 * tarjetas se vinculaban a tareas que el Gantt no mostraba y el avance nunca
 * llegaba a la carta. Ahora:
 *  - las tareas para vincular salen del Gantt de Programación; si la obra no
 *    tiene ninguna ahí, de `cronograma` (obras antiguas), igual que el asistente
 *    de planificación a 3 semanas;
 *  - el avance promedio de las tarjetas se escribe en el `avanceReal` de esa
 *    tarea del Gantt, con control de versión para no pisar un cambio hecho al
 *    mismo tiempo en Programación.
 */

import {
  ConflictoVersionError,
  estadoHerramientaService,
} from "@/lib/services/estadoHerramientaService";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { ProgramacionRepository } from "@/lib/repositories/ProgramacionRepo";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";

export interface TareaParaVincular {
  id: string;
  nombre: string;
}

type EstadoProgramacionGuardado = { tareas?: NodoGantt[] } & Record<string, unknown>;

/** Avance entero entre 0 y 100. */
function acotar(avance: number): number {
  if (!Number.isFinite(avance)) return 0;
  return Math.min(100, Math.max(0, Math.round(avance)));
}

/**
 * Tareas con el avance de `tareaId` cambiado, o `null` si la tarea no está o ya
 * tenía ese avance (no hay nada que guardar). Función pura.
 */
export function conAvanceDeTarea(
  tareas: readonly NodoGantt[],
  tareaId: string,
  avance: number,
): NodoGantt[] | null {
  const valor = acotar(avance);
  const i = tareas.findIndex((t) => t.tareaId === tareaId);
  if (i < 0) return null;
  if ((tareas[i].avanceReal ?? 0) === valor) return null;
  const copia = [...tareas];
  copia[i] = { ...tareas[i], avanceReal: valor };
  return copia;
}

/** Nombre que muestra la carta Gantt para una tarea (mismo orden que Programación). */
export function nombreTareaGantt(
  t: NodoGantt,
  partidas: ReadonlyMap<string, { codigo?: string; descripcion?: string }>,
): string {
  const p = partidas.get(t.partidaId);
  return (
    t.nombre ||
    (p?.descripcion ? [p.codigo, p.descripcion].filter(Boolean).join(" ") : "") ||
    t.partidaId ||
    t.tareaId
  );
}

/** Tareas para vincular tarjetas: las del Gantt de Programación o, si no hay, las de `cronograma`. */
export async function tareasParaVincular(
  organizationId: string,
  proyectoId: string,
): Promise<TareaParaVincular[]> {
  const { estado } = await estadoHerramientaService.cargar<EstadoProgramacionGuardado>(
    proyectoId,
    "programacion",
  );
  const nodos = Array.isArray(estado?.data?.tareas) ? estado.data.tareas : [];
  if (nodos.length > 0) {
    let partidas = new Map<string, { codigo?: string; descripcion?: string }>();
    try {
      const lista = await presupuestoMaestroService.listPartidas(proyectoId);
      partidas = new Map(lista.map((p) => [p.id, p]));
    } catch {
      // Sin presupuesto legible se muestra el nombre propio o el id de la tarea.
    }
    return nodos
      .filter((t) => typeof t.tareaId === "string" && t.tareaId)
      .map((t) => ({ id: t.tareaId, nombre: nombreTareaGantt(t, partidas) }));
  }
  const antiguas = await ProgramacionRepository.getTareas(organizationId, proyectoId);
  return antiguas.map((t) => ({ id: t.id, nombre: t.nombre ?? t.id }));
}

/**
 * Escribe el avance en la tarea del Gantt de Programación. Devuelve `true` si
 * la tarea está en ese Gantt (se haya guardado o ya tuviera ese avance) y
 * `false` si no está, para que quien llama use `cronograma`.
 */
export async function actualizarAvanceEnProgramacion(
  proyectoId: string,
  tareaId: string,
  avance: number,
): Promise<boolean> {
  for (let intento = 0; intento < 2; intento++) {
    const { estado } = await estadoHerramientaService.cargar<EstadoProgramacionGuardado>(
      proyectoId,
      "programacion",
    );
    const tareas = Array.isArray(estado?.data?.tareas) ? estado.data.tareas : [];
    if (!estado || !tareas.some((t) => t.tareaId === tareaId)) return false;
    const nuevas = conAvanceDeTarea(tareas, tareaId, avance);
    if (!nuevas) return true;
    try {
      await estadoHerramientaService.guardar<EstadoProgramacionGuardado>(
        proyectoId,
        "programacion",
        { ...estado.data, tareas: nuevas },
        "Avance desde el Plan semanal",
        { versionEsperada: estado.version },
      );
      return true;
    } catch (error) {
      // Otro cambio entró entre la lectura y el guardado: se relee una vez.
      if (error instanceof ConflictoVersionError && intento === 0) continue;
      throw error;
    }
  }
  return true;
}
