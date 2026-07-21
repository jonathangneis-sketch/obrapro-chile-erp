import { useState, useMemo, useEffect } from "react";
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!proyectoId) {
      setLoading(false);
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
