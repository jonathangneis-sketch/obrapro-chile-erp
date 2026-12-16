import { useState, useMemo } from "react";
import { TareaGantt } from "@/types/programacion";
import { costoDelAtraso } from "@/lib/domain/programacion/planificador";

export const useTimelineHacker = (
  tareasOriginales: TareaGantt[],
  /** Gasto general diario REAL de la obra (CLP). Sin él no se calcula monto. */
  opciones: { costoDiarioGG?: number } = {},
) => {
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [tareasHacker, setTareasHacker] = useState<TareaGantt[]>([]);

  // Activa el mundo paralelo
  const triggerSandbox = () => {
    // Clonación profunda básica
    setTareasHacker(JSON.parse(JSON.stringify(tareasOriginales)));
    setIsSandboxMode(true);
  };

  const cancelarSandbox = () => {
    setIsSandboxMode(false);
    setTareasHacker([]);
  };

  // Motor de efecto dominó (Ruta Crítica Simplificada)
  const aplicarTensionCronologica = (
    tareaId: string,
    diasDesplazamiento: number,
  ) => {
    if (diasDesplazamiento === 0) return;

    setTareasHacker((prevTareas) => {
      const nuevasTareas = JSON.parse(
        JSON.stringify(prevTareas),
      ) as TareaGantt[];

      const moverRecursivo = (id: string, dias: number) => {
        const idx = nuevasTareas.findIndex((t) => t.id === id);
        if (idx === -1) return;

        // Desplazar fechas de esta tarea
        const inicio = new Date(nuevasTareas[idx].fechaInicioPlanificada);
        const fin = new Date(nuevasTareas[idx].fechaFinPlanificada);

        inicio.setDate(inicio.getDate() + dias);
        fin.setDate(fin.getDate() + dias);

        nuevasTareas[idx].fechaInicioPlanificada = inicio
          .toISOString()
          .split("T")[0];
        nuevasTareas[idx].fechaFinPlanificada = fin.toISOString().split("T")[0];

        // Encontrar hijos (tareas que dependen de esta)
        const hijos = nuevasTareas.filter((t) => t.predecesoras?.includes(id));
        hijos.forEach((hijo) => moverRecursivo(hijo.id, dias));
      };

      moverRecursivo(tareaId, diasDesplazamiento);
      return nuevasTareas;
    });
  };

  // Cálculo de Sangrado Financiero
  const metricasSandbox = useMemo(() => {
    if (
      !isSandboxMode ||
      tareasOriginales.length === 0 ||
      tareasHacker.length === 0
    )
      return null;

    // Encontrar el último día original vs hacker
    const getMaxDate = (arr: TareaGantt[]) => {
      let max = 0;
      arr.forEach((t) => {
        const tTime = new Date(t.fechaFinPlanificada).getTime();
        if (tTime > max) max = tTime;
      });
      return max;
    };

    const finOriginal = getMaxDate(tareasOriginales);
    const finHacker = getMaxDate(tareasHacker);

    // Diferencia en días
    const diffMs = finHacker - finOriginal;
    const diasRetraso = Math.round(diffMs / (1000 * 60 * 60 * 24));

    // Impacto financiero solo con un gasto general diario real; sin él, null.
    const impactoFinanciero = costoDelAtraso(diasRetraso, opciones.costoDiarioGG);

    return {
      diasRetraso,
      impactoFinanciero,
      isRetrasado: diasRetraso > 0,
      isAdelantado: diasRetraso < 0,
    };
  }, [isSandboxMode, tareasHacker, tareasOriginales, opciones.costoDiarioGG]);

  return {
    isSandboxMode,
    tareasActivas: isSandboxMode ? tareasHacker : tareasOriginales,
    metricasSandbox,
    triggerSandbox,
    cancelarSandbox,
    aplicarTensionCronologica,
  };
};
