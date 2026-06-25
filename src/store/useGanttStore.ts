import { create } from "zustand";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import type { Tarea, TareaCalculada, PuntoCurvaS } from "@/lib/types/gantt";

/** Mismo umbral que useEstadoHerramienta.ts — estándar de debounce del proyecto. */
const GUARDAR_DEBOUNCE_MS = 800;

let worker: Worker | null = null;
if (typeof window !== "undefined") {
  worker = new Worker(new URL("../workers/cpm.worker.ts", import.meta.url));
}

// ── Debounce de persistencia ────────────────────────────────────────────────
// El store de Zustand es un singleton de módulo, así que el estado del
// debounce vive aquí (no en un useRef de React, que no aplica fuera de un
// componente). Antes, cada agregarTarea/actualizarTarea/eliminarTarea
// disparaba de inmediato 1 getDoc + writeBatch de 3 documentos (principal +
// historial + audit_log) — un arrastre de barra en el Gantt podía disparar
// decenas de escrituras por segundo. Ahora se colapsan en una sola.
let guardarTimer: ReturnType<typeof setTimeout> | null = null;
let pendingProyectoId: string | null = null;
let pendingTareas: Tarea[] | null = null;

/** Ejecuta el guardado pendiente de inmediato, cancelando el debounce en curso. */
function flushGuardadoPendiente(): void {
  if (guardarTimer) {
    clearTimeout(guardarTimer);
    guardarTimer = null;
  }
  if (!pendingProyectoId || !pendingTareas) return;

  const proyectoId = pendingProyectoId;
  const tareas = pendingTareas;
  pendingProyectoId = null;
  pendingTareas = null;

  void estadoHerramientaService
    .guardar(proyectoId, "programacion", { tareas }, "Actualización de tareas Gantt")
    .catch((err) => console.error("[useGanttStore] Error guardando (flush)", err));
}

if (typeof window !== "undefined") {
  // Paracaídas: si el usuario cierra la pestaña con un guardado pendiente,
  // se fuerza la escritura antes de descargar (mismo patrón que useEstadoHerramienta).
  window.addEventListener("beforeunload", flushGuardadoPendiente);
}

interface GanttState {
  proyectoId: string | null;
  tareas: Tarea[];
  calculadas: TareaCalculada[];
  rutaCritica: string[];
  curvaS: PuntoCurvaS[];
  isLoading: boolean;
  error: string | null;

  setProyectoId: (id: string | null) => Promise<void>;
  agregarTarea: () => Promise<void>;
  actualizarTarea: (id: string, updates: Partial<Tarea>) => Promise<void>;
  eliminarTarea: (id: string) => Promise<void>;
  _recalcular: (tareas: Tarea[]) => void;
  /** Programa la persistencia con debounce de 800ms. No bloquea al llamador. */
  _guardar: (tareas: Tarea[]) => void;
}

export const useGanttStore = create<GanttState>((set, get) => {
  if (worker) {
    worker.onmessage = (e) => {
      const { success, data, error } = e.data;
      if (success) {
        set({
          calculadas: data.calculadas,
          rutaCritica: data.rutaCritica,
          curvaS: data.curvaS,
          error: null,
        });
      } else {
        set({ error });
      }
    };
  }

  return {
    proyectoId: null,
    tareas: [],
    calculadas: [],
    rutaCritica: [],
    curvaS: [],
    isLoading: false,
    error: null,

    _recalcular: (tareas: Tarea[]) => {
      if (worker) {
        worker.postMessage({ action: "CALCULATE", payload: { tareas } });
      } else {
        set({ error: "Worker not initialized" });
      }
    },

    _guardar: (tareas: Tarea[]) => {
      const { proyectoId } = get();
      if (!proyectoId) return;

      // Si quedó un guardado pendiente de OTRO proyecto (cambio rápido de
      // contexto), se fuerza antes de reemplazarlo — nunca se pierde una escritura.
      if (pendingProyectoId && pendingProyectoId !== proyectoId) {
        flushGuardadoPendiente();
      }

      pendingProyectoId = proyectoId;
      pendingTareas = tareas;

      if (guardarTimer) clearTimeout(guardarTimer);
      guardarTimer = setTimeout(() => {
        guardarTimer = null;
        flushGuardadoPendiente();
      }, GUARDAR_DEBOUNCE_MS);
    },

    setProyectoId: async (id: string | null) => {
      // Cambiar de proyecto no debe perder un guardado pendiente del anterior.
      flushGuardadoPendiente();

      if (!id) {
        set({ proyectoId: null, tareas: [], calculadas: [], rutaCritica: [], curvaS: [] });
        return;
      }
      set({ isLoading: true, proyectoId: id, error: null });
      try {
        const cargado = await estadoHerramientaService.cargar<{ tareas: Tarea[] }>(id, "programacion");
        const tareas = cargado.estado?.data.tareas || [];
        set({ tareas, isLoading: false });
        get()._recalcular(tareas);
      } catch (err) {
        console.error("Error loading from estadoHerramientaService", err);
        set({ isLoading: false, error: "Error loading data" });
      }
    },

    agregarTarea: async () => {
      const { tareas, calculadas } = get();
      const ultimaFin = calculadas.length > 0
        ? new Date(Math.max(...calculadas.map(t => t.finTemprano.getTime())))
        : new Date();

      const nuevaTarea: Tarea = {
        id: crypto.randomUUID(),
        nombre: "Nueva Tarea",
        inicio: ultimaFin,
        duracion: 7,
        dependencias: [],
        avance: 0,
      };

      const nuevasTareas = [...tareas, nuevaTarea];
      set({ tareas: nuevasTareas });
      get()._recalcular(nuevasTareas);
      get()._guardar(nuevasTareas);
    },

    actualizarTarea: async (id: string, updates: Partial<Tarea>) => {
      const { tareas } = get();
      const nuevasTareas = tareas.map(t => t.id === id ? { ...t, ...updates } : t);
      set({ tareas: nuevasTareas });
      get()._recalcular(nuevasTareas);
      get()._guardar(nuevasTareas);
    },

    eliminarTarea: async (id: string) => {
      const { tareas } = get();
      const nuevasTareas = tareas
        .filter(t => t.id !== id)
        .map(t => ({
          ...t,
          dependencias: t.dependencias.filter(d => d.tareaId !== id)
        }));

      set({ tareas: nuevasTareas });
      get()._recalcular(nuevasTareas);
      get()._guardar(nuevasTareas);
    },
  };
});
