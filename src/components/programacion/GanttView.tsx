"use client";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { useState } from "react";
import { useGanttSimulator } from "@/hooks/useGanttSimulator";
import {
  Calendar,
  Play,
  Save,
  X,
  AlertTriangle,
  ArrowRight,
  Download,
  ListTodo,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import dynamic from "next/dynamic";

const GanttChart = dynamic(() => import("./DhtmlxGantt"), { ssr: false });

export default function GanttView({ projectId }: { projectId: string }) {
  const [importing, setImporting] = useState(false);

  const {
    tareas,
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

      const nuevasTareas: NodoGantt[] = partidas.map((partida, idx) => ({
        tareaId: partida.codigo || partida.id,
        partidaId: partida.id,
        duracionDias: Math.max(1, Math.round(partida.cantidad / 10)),
        predecesoras:
          idx > 0 ? [partidas[idx - 1].codigo || partidas[idx - 1].id] : [],
        recursos: [],
        avanceReal: partida.avancePct || 0,
        holgura: 0,
      }));

      await guardarTareas(
        nuevasTareas,
        `Importación desde Presupuesto (${nuevasTareas.length} partidas)`,
      );
      toast.success(
        `${nuevasTareas.length} partidas importadas al Gantt desde Presupuesto Maestro.`,
      );
    } catch {
      toast.error("Error al importar desde Presupuesto Maestro.");
    } finally {
      setImporting(false);
    }
  };

  // Combina las tareas con sus versiones simuladas para la UI
  const tareasActivas = tareas || [];
  const displayTareas = modoSimulacion
    ? tareasActivas.map((t) => {
        const sim = tareasSimuladas.find((s) => s.tareaId === t.tareaId);
        if (sim) {
          return { ...t, isSimulada: true, diasAtraso: sim.diasAtraso };
        }
        return t;
      })
    : tareasActivas;

  const ganttData = React.useMemo(() => {
    const data = displayTareas.map((t) => ({
      id: t.tareaId,
      text: t.partidaId || "Tarea",
      start_date: t.inicioEstimado
        ? new Date(t.inicioEstimado).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      duration: t.duracionDias,
      progress: (t.avanceReal || 0) / 100,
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
  }, [displayTareas]);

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
          nuevasTareas[idx] = {
            ...nuevasTareas[idx],
            duracionDias: item.duration ?? nuevasTareas[idx].duracionDias,
            avanceReal: Math.round((item.progress || 0) * 100),
            inicioEstimado: item.start_date
              ? new Date(item.start_date)
              : nuevasTareas[idx].inicioEstimado,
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
          <GanttChart tasks={ganttData} onDataUpdated={handleGanttDataUpdate} />
        )}
      </div>

      {/* HUD de Impacto (Aparece en Sandbox) */}
      {modoSimulacion && impactoEstimado && (
        <div
          className="fixed bottom-[calc(48px+env(safe-area-inset-bottom))] lg:bottom-0 left-0 right-0 min-h-24 max-h-[50dvh] overflow-y-auto backdrop-blur-xl flex items-center px-4 sm:px-8 py-3 z-50 animate-in slide-in-from-bottom"
          style={{
            background: "rgba(0,0,0,0.9)",
            borderTop: "1px solid rgba(217,119,6,0.3)",
          }}
        >
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 w-full max-w-7xl mx-auto">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className="w-14 h-14 shrink-0 rounded-xl flex items-center justify-center"
                style={{
                  background: "rgba(217,119,6,0.2)",
                  color: "var(--status-warning)",
                }}
              >
                <AlertTriangle size={28} />
              </div>
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-widest mb-1"
                  style={{ color: "var(--text-muted)" }}
                >
                  Impacto Calculado (Efecto Dominó)
                </p>
                <div
                  className="text-xl font-black tabular-nums"
                  style={{ color: "var(--status-warning)" }}
                >
                  Afecta a {impactoEstimado.tareasImpactadas.length} tareas
                  sucesoras
                </div>
              </div>
            </div>

            <div
              className="hidden sm:block h-10 w-px"
              style={{ background: "var(--border-subtle)" }}
            />

            <div>
              <p
                className="text-xs font-bold uppercase tracking-widest mb-1"
                style={{ color: "var(--text-muted)" }}
              >
                Impacto Financiero Global
              </p>
              <div
                className="text-2xl font-black tabular-nums font-mono flex flex-wrap items-center gap-2 break-all"
                style={{ color: "var(--status-error)" }}
              >
                +{formatCLPCanonical(impactoEstimado.impactoCostoTotal)} CLP
                <ArrowRight size={20} className="rotate-45" />
              </div>
            </div>

            <div
              className="ml-auto text-xs max-w-xs leading-relaxed font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              El motor CPM re-calculó todas las dependencias. La tensión
              cronológica desplazará la fecha de término real de la obra a{" "}
              {formatFechaConOpciones(impactoEstimado.nuevaFechaTermino)}.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
