import { useState, useMemo, useEffect, useRef } from "react";
import {
  calcularRutaCritica,
  simularEfectoDomino,
  NodoGantt,
  AlertaGantt,
} from "@/lib/domain/programacion/timelineEngine";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { MotorGantt } from "@/lib/engines/motor-gantt";
import type { Tarea, PuntoCurvaS } from "@/lib/engines/motor-gantt";

type EstadoProgramacion = { tareas: NodoGantt[]; curvaS?: PuntoCurvaS[] };

type ImpactoEstimado = {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  impactoCostoTotal: number;
  nuevaFechaTermino: Date;
  alertas: AlertaGantt[];
};

export const useGanttSimulator = (proyectoId: string) => {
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
        if (estado?.data?.tareas?.length) setTareas(estado.data.tareas);
        if (estado?.data?.curvaS?.length) setCurvaS(estado.data.curvaS);
      })
      .finally(() => setLoading(false));
  }, [proyectoId]);

  const guardarTareas = async (
    nuevasTareas: NodoGantt[],
    razon = "Actualización de programación",
  ) => {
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

  const scheduleGuardarTareas = (nuevasTareas: NodoGantt[], razon?: string) => {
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
    const toSave = nuevasTareas ?? tareas;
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
    const resultado = simularEfectoDomino(tareas, tareaId, dias);
    setTareasSimuladas(resultado.tareasImpactadas);
    setImpactoEstimado(resultado);
    return resultado;
  };

  const confirmarReplanificacion = async () => {
    const tareasActualizadas = tareas.map((t) => {
      const sim = tareasSimuladas.find((s) => s.tareaId === t.tareaId);
      if (!sim) return t;
      return {
        ...t,
        inicioEstimado: sim.nuevaFecha,
        terminoEstimado: new Date(
          sim.nuevaFecha.getTime() + t.duracionDias * 86_400_000,
        ),
      };
    });
    await guardarTareas(
      tareasActualizadas,
      "Replanificación confirmada (efecto dominó)",
    );
    setModoSimulacion(false);
    setTareasSimuladas([]);
    setImpactoEstimado(null);
  };

  const rutaCritica = useMemo(
    () => calcularRutaCritica(tareas).rutaCritica,
    [tareas],
  );

  return {
    tareas,
    curvaS,
    loading,
    guardarTareas,
    scheduleGuardarTareas,
    flushGuardarTareas,
    tareasSimuladas,
    modoSimulacion,
    rutaCritica,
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
