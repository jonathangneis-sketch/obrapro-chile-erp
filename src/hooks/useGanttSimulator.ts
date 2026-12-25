import { useState, useMemo, useEffect, useRef } from "react";
import {
  simularEfectoDomino,
  NodoGantt,
  AlertaGantt,
} from "@/lib/domain/programacion/timelineEngine";
import {
  aISODia,
  isoAFecha,
  planificarCronograma,
} from "@/lib/domain/programacion/planificador";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { MotorGantt } from "@/lib/engines/motor-gantt";
import type { Tarea, PuntoCurvaS } from "@/lib/engines/motor-gantt";

type EstadoProgramacion = { tareas: NodoGantt[]; curvaS?: PuntoCurvaS[] };

type ImpactoEstimado = {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  /** null = no hay gasto general diario real para valorizar el atraso. */
  impactoCostoTotal: number | null;
  nuevaFechaTermino: Date;
  diasAtrasoTermino: number;
  tareasResultantes: NodoGantt[];
  alertas: AlertaGantt[];
};

/** Las fechas llegan de Firestore como Timestamp: se dejan siempre como Date (mediodía UTC). */
function normalizarFechas(tareas: NodoGantt[]): NodoGantt[] {
  return tareas.map((t) => {
    const inicio = aISODia(t.inicioEstimado);
    const termino = aISODia(t.terminoEstimado);
    return {
      ...t,
      inicioEstimado: inicio ? isoAFecha(inicio) : undefined,
      terminoEstimado: termino ? isoAFecha(termino) : undefined,
    };
  });
}

/** Fechas, holguras y ruta crítica recalculadas en días hábiles de Chile antes de guardar. */
const planificar = (tareas: NodoGantt[]): NodoGantt[] => planificarCronograma(tareas).tareas;

export const useGanttSimulator = (
  proyectoId: string,
  opciones: { costoDiarioGG?: number } = {},
) => {
  const [tareas, setTareas] = useState<NodoGantt[]>([]);
  const [curvaS, setCurvaS] = useState<PuntoCurvaS[]>([]);
  const [loading, setLoading] = useState(true);
  const [modoSimulacion, setModoSimulacion] = useState(false);
  const [tareasSimuladas, setTareasSimuladas] = useState<
    { tareaId: string; nuevaFecha: Date; diasAtraso: number }[]
  >([]);
  const [impactoEstimado, setImpactoEstimado] =
    useState<ImpactoEstimado | null>(null);

  useEffect(() => {
    if (!proyectoId) {
      // Evitar setState síncrono en efecto para no provocar renders encadenados
      setTimeout(() => setLoading(false), 0);
      return;
    }
    void estadoHerramientaService
      .cargar<EstadoProgramacion>(proyectoId, "programacion")
      .then(({ estado }) => {
        if (estado?.data?.tareas?.length) setTareas(normalizarFechas(estado.data.tareas));
        if (estado?.data?.curvaS?.length) setCurvaS(estado.data.curvaS);
      })
      .finally(() => setLoading(false));
  }, [proyectoId]);

  // Programación calculada (fechas, holguras, ruta crítica) sobre lo guardado.
  const plan = useMemo(() => planificarCronograma(tareas), [tareas]);
  const tareasPlanificadas = plan.ciclo.length > 0 ? tareas : plan.tareas;

  const guardarTareas = async (
    tareasEntrada: NodoGantt[],
    razon = "Actualización de programación",
  ) => {
    const nuevasTareas = planificar(tareasEntrada);
    // Calcular curva S con el motor CPM para persistirla junto a las tareas.
    let nuevaCurvaS: PuntoCurvaS[] = [];
    try {
      const tareasMotor: Tarea[] = nuevasTareas
        .filter((n) => n.inicioEstimado)
        .map((n) => ({
          id: n.tareaId,
          nombre: n.partidaId,
          inicio: n.inicioEstimado!,
          duracion: n.duracionDias,
          dependencias: n.predecesoras,
          avance: n.avanceReal,
        }));
      if (tareasMotor.length > 0) {
        const calculadas = MotorGantt.calcularFechas(tareasMotor);
        nuevaCurvaS = MotorGantt.calcularCurvaS(calculadas, 7);
      }
    } catch {
      // La curva S es best-effort — no bloquear el guardado si falla.
    }

    await estadoHerramientaService.guardar<EstadoProgramacion>(
      proyectoId,
      "programacion",
      { tareas: nuevasTareas, curvaS: nuevaCurvaS },
      razon,
    );
    setTareas(nuevasTareas);
    setCurvaS(nuevaCurvaS);
  };

  // Debounced autosave: schedule a save after a short delay to avoid
  // frequent writes during interactive edits. Call `scheduleGuardarTareas`
  // for background saves and `flushGuardarTareas` to force immediate save.
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const AUTOSAVE_MS = 800;

  const scheduleGuardarTareas = (tareasEntrada: NodoGantt[], razon?: string) => {
    const nuevasTareas = planificar(tareasEntrada);
    // Update UI immediately
    setTareas(nuevasTareas);
    // Recompute curve S optimistically on schedule (best-effort)
    try {
      const tareasMotor: Tarea[] = nuevasTareas
        .filter((n) => n.inicioEstimado)
        .map((n) => ({
          id: n.tareaId,
          nombre: n.partidaId,
          inicio: n.inicioEstimado!,
          duracion: n.duracionDias,
          dependencias: n.predecesoras,
          avance: n.avanceReal,
        }));
      if (tareasMotor.length > 0) {
        const calculadas = MotorGantt.calcularFechas(tareasMotor);
        const nuevaCurvaS = MotorGantt.calcularCurvaS(calculadas, 7);
        setCurvaS(nuevaCurvaS);
      }
    } catch {}

    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      void estadoHerramientaService
        .guardar<EstadoProgramacion>(proyectoId, "programacion", {
          tareas: nuevasTareas,
          curvaS: curvaS,
        }, razon ?? "Autosave programación")
        .catch((err) => console.error("Autosave fallo:", err));
      autosaveTimer.current = null;
    }, AUTOSAVE_MS);
  };

  const flushGuardarTareas = async (nuevasTareas?: NodoGantt[], razon?: string) => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    const toSave = planificar(nuevasTareas ?? tareas);
    // Recompute curva S synchronously
    let nuevaCurvaS: PuntoCurvaS[] = [];
    try {
      const tareasMotor: Tarea[] = toSave
        .filter((n) => n.inicioEstimado)
        .map((n) => ({
          id: n.tareaId,
          nombre: n.partidaId,
          inicio: n.inicioEstimado!,
          duracion: n.duracionDias,
          dependencias: n.predecesoras,
          avance: n.avanceReal,
        }));
      if (tareasMotor.length > 0) {
        const calculadas = MotorGantt.calcularFechas(tareasMotor);
        nuevaCurvaS = MotorGantt.calcularCurvaS(calculadas, 7);
      }
    } catch {}

    await estadoHerramientaService.guardar<EstadoProgramacion>(
      proyectoId,
      "programacion",
      { tareas: toSave, curvaS: nuevaCurvaS },
      razon ?? "Flush guardado programación",
    );
    setTareas(toSave);
    setCurvaS(nuevaCurvaS);
  };

  const simularAtraso = (tareaId: string, dias: number) => {
    const resultado = simularEfectoDomino(tareasPlanificadas, tareaId, dias, {
      costoDiarioGG: opciones.costoDiarioGG,
    });
    setTareasSimuladas(resultado.tareasImpactadas);
    setImpactoEstimado(resultado);
    return resultado;
  };

  const confirmarReplanificacion = async () => {
    if (!impactoEstimado) return;
    await guardarTareas(
      impactoEstimado.tareasResultantes,
      "Replanificación confirmada (efecto dominó)",
    );
    setModoSimulacion(false);
    setTareasSimuladas([]);
    setImpactoEstimado(null);
  };

  return {
    tareas: tareasPlanificadas,
    plan,
    curvaS,
    loading,
    guardarTareas,
    scheduleGuardarTareas,
    flushGuardarTareas,
    tareasSimuladas,
    modoSimulacion,
    rutaCritica: plan.rutaCritica,
    impactoEstimado,
    simularAtraso,
    confirmarReplanificacion,
    activarSimulacion: () => setModoSimulacion(true),
    cancelarSimulacion: () => {
      setTareasSimuladas([]);
      setImpactoEstimado(null);
      setModoSimulacion(false);
    },
  };
};
