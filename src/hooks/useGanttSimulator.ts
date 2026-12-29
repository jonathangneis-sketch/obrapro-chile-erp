import { useState, useMemo, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  simularEfectoDomino,
  NodoGantt,
  AlertaGantt,
} from "@/lib/domain/programacion/timelineEngine";
import {
  aISODia,
  curvaPlanificada,
  isoAFecha,
  planificarCronograma,
} from "@/lib/domain/programacion/planificador";
import { leerSemanaLaboral, type SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { crearLineaBase, leerLineaBase, type LineaBase } from "@/lib/domain/programacion/edicion";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import type { PuntoCurvaS } from "@/lib/engines/motor-gantt";

type EstadoProgramacion = {
  tareas: NodoGantt[];
  curvaS?: PuntoCurvaS[];
  /** Ausente en documentos antiguos: lunes a viernes. */
  semanaLaboral?: SemanaLaboral;
  lineaBase?: LineaBase;
};

type Ajustes = { semana: SemanaLaboral; lineaBase: LineaBase | null };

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

/** Lo que se guarda: fechas y holguras recalculadas y la curva S en esas mismas fechas. */
function armarEstado(tareasEntrada: NodoGantt[], ajustes: Ajustes): EstadoProgramacion & { curvaS: PuntoCurvaS[] } {
  const plan = planificarCronograma(tareasEntrada, { semana: ajustes.semana });
  return {
    tareas: plan.tareas,
    curvaS: plan.ciclo.length > 0 ? [] : curvaPlanificada(plan.tareas, ajustes.semana),
    semanaLaboral: ajustes.semana,
    ...(ajustes.lineaBase ? { lineaBase: ajustes.lineaBase } : {}),
  };
}

export const useGanttSimulator = (
  proyectoId: string,
  opciones: { costoDiarioGG?: number } = {},
) => {
  const [tareas, setTareas] = useState<NodoGantt[]>([]);
  const [curvaS, setCurvaS] = useState<PuntoCurvaS[]>([]);
  const [ajustes, setAjustes] = useState<Ajustes>({ semana: 5, lineaBase: null });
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
        setAjustes({
          semana: leerSemanaLaboral(estado?.data?.semanaLaboral),
          lineaBase: leerLineaBase(estado?.data?.lineaBase),
        });
      })
      .finally(() => setLoading(false));
  }, [proyectoId]);

  // Programación calculada (fechas, holguras, ruta crítica) sobre lo guardado.
  const plan = useMemo(
    () => planificarCronograma(tareas, { semana: ajustes.semana }),
    [tareas, ajustes.semana],
  );
  const tareasPlanificadas = plan.ciclo.length > 0 ? tareas : plan.tareas;

  // Guardado diferido mientras se edita: junta los cambios seguidos en uno.
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const AUTOSAVE_MS = 800;
  const cancelarDiferido = () => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = null;
  };

  const guardarTareas = async (
    tareasEntrada: NodoGantt[],
    razon = "Actualización de programación",
    cambios: Partial<Ajustes> = {},
  ) => {
    // Un guardado diferido anterior no puede pisar a este.
    cancelarDiferido();
    const nuevos = { ...ajustes, ...cambios };
    const estado = armarEstado(tareasEntrada, nuevos);
    await estadoHerramientaService.guardar<EstadoProgramacion>(
      proyectoId,
      "programacion",
      estado,
      razon,
    );
    setAjustes(nuevos);
    setTareas(estado.tareas);
    setCurvaS(estado.curvaS);
  };

  const scheduleGuardarTareas = (
    tareasEntrada: NodoGantt[],
    razon = "Autosave programación",
    cambios: Partial<Ajustes> = {},
  ) => {
    const nuevos = { ...ajustes, ...cambios };
    const estado = armarEstado(tareasEntrada, nuevos);
    setAjustes(nuevos);
    setTareas(estado.tareas);
    setCurvaS(estado.curvaS);

    cancelarDiferido();
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      void estadoHerramientaService
        .guardar<EstadoProgramacion>(proyectoId, "programacion", estado, razon)
        .catch(() => {
          console.error("[useGanttSimulator] no se pudo guardar la programación");
          toast.error("El último cambio no se guardó. Revisa tu conexión y vuelve a intentarlo.");
        });
    }, AUTOSAVE_MS);
  };

  const simularAtraso = (tareaId: string, dias: number) => {
    const resultado = simularEfectoDomino(tareasPlanificadas, tareaId, dias, {
      costoDiarioGG: opciones.costoDiarioGG,
      semana: ajustes.semana,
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
    semanaLaboral: ajustes.semana,
    cambiarSemanaLaboral: (semana: SemanaLaboral) =>
      scheduleGuardarTareas(tareas, `Semana de ${semana} días`, { semana }),
    lineaBase: ajustes.lineaBase,
    fijarLineaBase: () =>
      guardarTareas(tareas, "Línea base fijada", {
        lineaBase: crearLineaBase(plan.tareas, fechaISOChile()),
      }),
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
