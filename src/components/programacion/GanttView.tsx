"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useGanttSimulator } from "@/hooks/useGanttSimulator";
import {
  Calendar,
  Play,
  Save,
  X,
  Download,
  ListTodo,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import {
  aISODia,
  aplicarAvanceDesdePartidas,
  isoAFecha,
  nodosDesdePartidas,
} from "@/lib/domain/programacion/planificador";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { HudImpactoAtraso, ResumenCronograma } from "./ResumenCronograma";
import dynamic from "next/dynamic";

const GanttChart = dynamic(() => import("./DhtmlxGantt"), { ssr: false });

/** Fecha de calendario local "YYYY-MM-DD" de lo que entrega el Gantt (Date, texto o número). */
function isoLocalDe(valor: unknown): string | null {
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return null;
    const mes = String(valor.getMonth() + 1).padStart(2, "0");
    const dia = String(valor.getDate()).padStart(2, "0");
    return `${valor.getFullYear()}-${mes}-${dia}`;
  }
  return aISODia(valor);
}

export default function GanttView({ projectId }: { projectId: string }) {
  const [importing, setImporting] = useState(false);
  const [partidas, setPartidas] = useState<{ id: string; avancePct?: number }[]>([]);

  const {
    tareas,
    plan,
    loading,
    guardarTareas,
    scheduleGuardarTareas,
    tareasSimuladas,
    modoSimulacion,
    impactoEstimado,
    confirmarReplanificacion,
    activarSimulacion,
    cancelarSimulacion,
  } = useGanttSimulator(projectId);

  const handleImportarItemizado = async () => {
    setImporting(true);
    try {
      const partidas = await presupuestoMaestroService.listPartidas(projectId);
      if (!partidas || partidas.length === 0) {
        toast.error(
          "El presupuesto está vacío. Importa desde cubicaciones primero.",
        );
        return;
      }

      // Borrador: una tarea por partida, en cadena, con duración ESTIMADA
      // (cantidad ÷ 10) y fechas en días hábiles de Chile desde hoy.
      const nuevasTareas: NodoGantt[] = nodosDesdePartidas(partidas);

      await guardarTareas(
        nuevasTareas,
        `Importación desde Presupuesto (${nuevasTareas.length} partidas)`,
      );
      toast.success(
        `${nuevasTareas.length} partidas importadas como borrador: las duraciones son estimadas, corrígelas con los días reales de tu obra.`,
      );
    } catch {
      toast.error("Error al importar desde Presupuesto Maestro.");
    } finally {
      setImporting(false);
    }
  };

  // El parte diario suma metrado a las partidas: la tarea muestra ese avance.
  useEffect(() => {
    let cancelado = false;
    void presupuestoMaestroService
      .listPartidas(projectId)
      .then((lista) => {
        if (!cancelado) setPartidas(lista.map((p) => ({ id: p.id, avancePct: p.avancePct })));
      })
      .catch(() => {
        // Sin acceso al presupuesto el Gantt sigue mostrando el avance guardado.
      });
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  const tareasActivas = useMemo(
    () => aplicarAvanceDesdePartidas(tareas || [], partidas),
    [tareas, partidas],
  );

  // Combina las tareas con sus versiones simuladas para la UI
  const displayTareas = modoSimulacion
    ? tareasActivas.map((t) => {
        const sim = tareasSimuladas.find((s) => s.tareaId === t.tareaId);
        if (sim) {
          return { ...t, isSimulada: true, diasAtraso: sim.diasAtraso };
        }
        return t;
      })
    : tareasActivas;

  const ruta = useMemo(() => new Set(plan.rutaCritica), [plan.rutaCritica]);
  const duracionesEstimadas = tareasActivas.filter((t) => t.duracionEstimada).length;

  const ganttData = React.useMemo(() => {
    const data = displayTareas.map((t) => ({
      id: t.tareaId,
      text: (t.duracionEstimada ? "(estimada) " : "") + (t.partidaId || "Tarea"),
      start_date: aISODia(t.inicioEstimado) ?? aISODia(new Date()),
      duration: t.duracionDias,
      progress: (t.avanceReal || 0) / 100,
      holgura: t.holgura,
      ...(ruta.has(t.tareaId) ? { color: "var(--status-error)" } : {}),
    }));

    const links: Array<{
      id: string;
      source: string;
      target: string;
      type: string;
    }> = [];
    displayTareas.forEach((t) => {
      if (t.predecesoras) {
        t.predecesoras.forEach((pred, idx) => {
          links.push({
            id: `${pred}-${t.tareaId}-${idx}`,
            source: pred,
            target: t.tareaId,
            type: "0", // finish-to-start
          });
        });
      }
    });

    return { data, links };
  }, [displayTareas, ruta]);

  const handleGanttDataUpdate = (
    action: string,
    entityType: string,
    id: string,
    rawItem: unknown,
  ) => {
    const item =
      rawItem && typeof rawItem === "object"
        ? (rawItem as {
            duration?: number;
            progress?: number;
            start_date?: string | number | Date;
            source?: string;
            target?: string;
          })
        : {};
    const nuevasTareas = [...tareasActivas];

    if (entityType === "task") {
      const idx = nuevasTareas.findIndex((t) => t.tareaId === id);
      if (idx >= 0) {
        if (action === "update") {
          const previa = nuevasTareas[idx];
          const duracion = item.duration ?? previa.duracionDias;
          const inicioNuevo = isoLocalDe(item.start_date);
          const cambioInicio = !!inicioNuevo && inicioNuevo !== aISODia(previa.inicioEstimado);
          nuevasTareas[idx] = {
            ...previa,
            duracionDias: duracion,
            // Quien edita los días reemplaza la estimación por un dato propio.
            duracionEstimada: duracion !== previa.duracionDias ? false : previa.duracionEstimada,
            avanceReal: Math.round((item.progress || 0) * 100),
            // Mover la barra fija el inicio; si no se movió, sigue calculándose.
            inicioEstimado: cambioInicio ? isoAFecha(inicioNuevo) : previa.inicioEstimado,
            inicioManual: cambioInicio ? true : previa.inicioManual,
          };
        }
      }
    } else if (entityType === "link") {
      if (action === "create" || action === "update") {
        const targetIdx = nuevasTareas.findIndex(
          (t) => t.tareaId === item.target,
        );
        if (targetIdx >= 0 && item.source) {
          const preds = nuevasTareas[targetIdx].predecesoras || [];
          if (!preds.includes(item.source)) {
            nuevasTareas[targetIdx] = {
              ...nuevasTareas[targetIdx],
              predecesoras: [...preds, item.source],
            };
          }
        }
      } else if (action === "delete") {
        const targetIdx = nuevasTareas.findIndex(
          (t) => t.tareaId === item.target,
        );
        if (targetIdx >= 0) {
          nuevasTareas[targetIdx] = {
            ...nuevasTareas[targetIdx],
            predecesoras: (nuevasTareas[targetIdx].predecesoras || []).filter(
              (p) => p !== item.source,
            ),
          };
        }
      }
    }

    scheduleGuardarTareas(nuevasTareas, "Actualización manual desde Gantt");
  };

  const handleGuardarRealidad = async () => {
    try {
      await confirmarReplanificacion();
      toast.success("Replanificación guardada y alertas generadas.");
    } catch {
      toast.error("Error al guardar la nueva programación.");
    }
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      <Toaster position="bottom-right" />

      {/* Header */}
      <div
        className="px-4 @xl:px-8 py-5 flex flex-col gap-4 @4xl:flex-row @4xl:items-center justify-between shrink-0 sticky top-0 z-10 backdrop-blur-md"
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="min-w-0">
          <h1
            className="text-2xl @xl:text-3xl font-bold tracking-tight flex items-center gap-3 break-words"
            style={{ color: "var(--text-primary)" }}
          >
            <Calendar
              className="w-8 h-8 shrink-0"
              style={{ color: "var(--accent)" }}
            />
            Programación de Obra
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Gantt Simulator y Análisis de Ruta Crítica (CPM)
          </p>
        </div>

        {/* Controles de Sandbox */}
        {!modoSimulacion ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleImportarItemizado}
              disabled={importing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-colors"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
                opacity: importing ? 0.6 : 1,
                cursor: importing ? "wait" : "pointer",
              }}
            >
              <Download size={16} />
              <span>
                {importing ? "Importando..." : "Importar Presupuesto"}
              </span>
            </button>
            <button
              onClick={activarSimulacion}
              disabled={tareas.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-colors"
              style={{
                background:
                  tareas.length === 0 ? "var(--bg-elevated)" : "var(--primary)",
                color: tareas.length === 0 ? "var(--text-muted)" : "#fff",
                border:
                  tareas.length === 0
                    ? "1px solid var(--border-default)"
                    : "none",
                cursor: tareas.length === 0 ? "not-allowed" : "pointer",
              }}
            >
              <Play size={18} fill="currentColor" />
              <span>Activar Modo Simulación</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={cancelarSimulacion}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-colors"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
              }}
            >
              <X size={18} />
              <span>Descartar Simulación</span>
            </button>
            <button
              onClick={handleGuardarRealidad}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-colors"
              style={{
                background: "var(--status-success)",
                color: "#fff",
              }}
            >
              <Save size={18} />
              <span>Confirmar Replanificación</span>
            </button>
          </div>
        )}
      </div>

      {!loading && tareasActivas.length > 0 && (
        <ResumenCronograma
          plan={plan}
          totalTareas={tareasActivas.length}
          duracionesEstimadas={duracionesEstimadas}
        />
      )}

      {/* Workspace Gantt */}
      <div className="flex-1 w-full bg-[var(--bg-surface)] relative">
        {loading ? (
          <div className="flex items-center justify-center h-full min-h-[50dvh] text-[var(--text-muted)] font-mono">
            Cargando Gantt...
          </div>
        ) : displayTareas.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[50dvh] gap-4 px-4 py-12 text-center">
            <ListTodo size={48} className="text-[var(--text-muted)]" />
            <p className="text-lg font-bold">Sin tareas programadas</p>
            <button
              onClick={handleImportarItemizado}
              disabled={importing}
              className="flex items-center gap-2 px-6 py-3 rounded bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold"
            >
              <Download size={18} />
              {importing ? "Importando..." : "Importar Presupuesto Maestro"}
            </button>
          </div>
        ) : (
          <GanttChart
            tasks={ganttData}
            feriados={FERIADOS_NACIONALES}
            onDataUpdated={handleGanttDataUpdate}
          />
        )}
      </div>

      {modoSimulacion && impactoEstimado && (
        <HudImpactoAtraso impacto={impactoEstimado} />
      )}
    </div>
  );
}
