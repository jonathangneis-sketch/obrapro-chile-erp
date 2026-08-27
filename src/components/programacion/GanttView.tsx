"use client";

import React, { useState } from "react";
import { useGanttSimulator } from "@/hooks/useGanttSimulator";
import { useAuth } from "@/contexts/AuthContext";
import {
  Calendar,
  Play,
  Save,
  X,
  AlertTriangle,
  ArrowRight,
  Activity,
  Download,
  ListTodo,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import { cn } from "@/lib/utils";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";

export default function GanttView({ projectId }: { projectId: string }) {
  const { sesion } = useAuth();
  const [importing, setImporting] = useState(false);

  const {
    tareas,
    loading,
    guardarTareas,
    tareasSimuladas,
    modoSimulacion,
    rutaCritica,
    impactoEstimado,
    simularAtraso,
    confirmarReplanificacion,
    activarSimulacion,
    cancelarSimulacion,
  } = useGanttSimulator(projectId);

  const handleImportarItemizado = async () => {
    setImporting(true);
    try {
      const partidas = await presupuestoMaestroService.listPartidas(projectId);
      if (!partidas || partidas.length === 0) {
        toast.error("El presupuesto está vacío. Importa desde cubicaciones primero.");
        return;
      }
      
      const nuevasTareas: NodoGantt[] = partidas.map((partida, idx) => ({
        tareaId: partida.codigo || partida.id,
        partidaId: partida.id,
        duracionDias: Math.max(1, Math.round(partida.cantidad / 10)),
        predecesoras: idx > 0 ? [partidas[idx - 1].codigo || partidas[idx - 1].id] : [],
        recursos: [],
        avanceReal: partida.avancePct || 0,
        holgura: 0,
      }));
      
      await guardarTareas(
        nuevasTareas,
        `Importación desde Presupuesto (${nuevasTareas.length} partidas)`,
      );
      toast.success(`${nuevasTareas.length} partidas importadas al Gantt desde Presupuesto Maestro.`);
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

  const handleGuardarRealidad = async () => {
    try {
      await confirmarReplanificacion();
      toast.success("Replanificación guardada y alertas generadas.");
    } catch (e) {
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
        className="px-8 py-5 flex items-center justify-between shrink-0 sticky top-0 z-10 backdrop-blur-md"
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div>
          <h1
            className="text-3xl font-bold tracking-tight flex items-center gap-3"
            style={{ color: "var(--text-primary)" }}
          >
            <Calendar className="w-8 h-8" style={{ color: "var(--accent)" }} />
            Programación de Obra
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Gantt Simulator y Análisis de Ruta Crítica (CPM)
          </p>
        </div>

        {/* Controles de Sandbox */}
        {!modoSimulacion ? (
          <div className="flex items-center gap-3">
            <button
              onClick={handleImportarItemizado}
              disabled={importing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
                opacity: importing ? 0.6 : 1,
                cursor: importing ? "wait" : "pointer",
              }}
            >
              <Download size={16} />
              <span>{importing ? "Importando..." : "Importar Presupuesto"}</span>
            </button>
            <button
              onClick={activarSimulacion}
              disabled={tareas.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all"
              style={{
                background:
                  tareas.length === 0 ? "var(--bg-elevated)" : "var(--primary)",
                color: tareas.length === 0 ? "var(--text-muted)" : "#fff",
                boxShadow:
                  tareas.length > 0 ? "0 0 15px rgba(45,107,228,0.3)" : "none",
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
          <div className="flex items-center gap-3">
            <button
              onClick={cancelarSimulacion}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all"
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
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all"
              style={{
                background: "var(--status-success)",
                color: "#fff",
                boxShadow: "0 0 15px rgba(22,163,74,0.4)",
              }}
            >
              <Save size={18} />
              <span>Confirmar Replanificación</span>
            </button>
          </div>
        )}
      </div>

      {/* Workspace Gantt */}
      <div
        className={cn(
          "flex-1 overflow-auto p-8 transition-colors duration-500",
        )}
        style={
          modoSimulacion
            ? {
                background: "var(--bg-base)",
                border: "3px solid rgba(45,107,228,0.3)",
              }
            : { background: "var(--bg-base)" }
        }
      >
        {modoSimulacion && (
          <div
            className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-sm font-bold animate-pulse"
            style={{
              background: "var(--primary-muted)",
              color: "var(--primary)",
              border: "1px solid rgba(45,107,228,0.3)",
            }}
          >
            <Activity size={16} /> MODO SIMULACIÓN ACTIVO
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-12 gap-6">
            {[...Array(2)].map((_, i) => (
              <div
                key={i}
                className={cn(
                  i === 0 ? "col-span-4" : "col-span-8",
                  "rounded-2xl",
                )}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  height: 320,
                }}
              >
                <div className="p-4 space-y-3">
                  {[...Array(5)].map((__, j) => (
                    <div
                      key={j}
                      style={{
                        height: 28,
                        borderRadius: 6,
                        background: "var(--bg-elevated)",
                        opacity: 1 - j * 0.15,
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && displayTareas.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ListTodo size={28} style={{ color: "var(--text-muted)" }} />
            </div>
            <p
              className="font-semibold text-base"
              style={{ color: "var(--text-primary)", margin: 0 }}
            >
              Sin tareas programadas
            </p>
            <p
              className="text-sm text-center max-w-xs"
              style={{ color: "var(--text-muted)", margin: 0 }}
            >
              Importa las partidas del Presupuesto Maestro o agrega tareas manualmente
              para comenzar la programación.
            </p>
            <button
              onClick={handleImportarItemizado}
              disabled={importing}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold mt-2"
              style={{
                background: "var(--primary)",
                color: "#fff",
                border: "none",
                cursor: importing ? "wait" : "pointer",
              }}
            >
              <Download size={16} />
              {importing ? "Importando..." : "Importar desde Presupuesto"}
            </button>
          </div>
        )}

        {!loading && displayTareas.length > 0 && (
          <div className="grid grid-cols-12 gap-6">
            {/* Listado de Tareas (Izquierda) */}
            <div
              className="col-span-4 rounded-2xl overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div
                className="grid grid-cols-4 gap-2 p-3 text-xs font-bold uppercase tracking-wider"
                style={{
                  background: "var(--bg-elevated)",
                  borderBottom: "1px solid var(--border-subtle)",
                  color: "var(--text-muted)",
                }}
              >
                <div className="col-span-2">Partida / Tarea</div>
                <div>Dur.</div>
                <div>Avance</div>
              </div>
              <div className="p-2 space-y-1">
                {displayTareas.map((tarea) => (
                  <div
                    key={tarea.tareaId}
                    className="grid grid-cols-4 gap-2 items-center p-2 rounded-lg transition-colors text-sm"
                    style={{ color: "var(--text-secondary)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "var(--bg-elevated)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    <div
                      className="col-span-2 font-semibold truncate flex items-center gap-2"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {tarea.tareaId}
                      {(tarea as { isSimulada?: boolean }).isSimulada && (
                        <span
                          className="text-[10px] px-1 rounded"
                          style={{
                            background: "rgba(6,182,212,0.15)",
                            color: "var(--primary)",
                          }}
                        >
                          MODIFICADA
                        </span>
                      )}
                    </div>
                    <div
                      className="font-mono"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {tarea.duracionDias}d
                    </div>
                    <div
                      className="font-mono"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {tarea.avanceReal}%
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Gráfico Gantt Visual (Derecha) */}
            <div
              className="col-span-8 rounded-2xl p-4 overflow-x-auto"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div className="min-w-[800px]">
                {/* Timeline Header (Mocked scale) */}
                <div
                  className="flex pb-2 mb-4 text-xs font-mono"
                  style={{
                    borderBottom: "1px solid var(--border-default)",
                    color: "var(--text-muted)",
                  }}
                >
                  <div className="flex-1">Semana 1</div>
                  <div className="flex-1">Semana 2</div>
                  <div className="flex-1">Semana 3</div>
                  <div className="flex-1">Semana 4</div>
                  <div className="flex-1">Semana 5</div>
                </div>

                {/* Tareas Barras */}
                <div className="space-y-4">
                  {displayTareas.map((tarea, index) => {
                    const leftPercent = (index / displayTareas.length) * 50;
                    const widthPercent = (tarea.duracionDias / 30) * 100;
                    const isCritica = rutaCritica.includes(tarea.tareaId);
                    const isSimulada = (tarea as { isSimulada?: boolean })
                      .isSimulada;

                    return (
                      <div
                        key={tarea.tareaId}
                        className="relative h-8 flex items-center group"
                      >
                        <div
                          className="absolute h-6 rounded-md shadow-lg transition-all duration-300 flex items-center px-2 cursor-col-resize"
                          style={{
                            left: `${leftPercent}%`,
                            width: `${widthPercent}%`,
                            background:
                              modoSimulacion && isSimulada
                                ? `linear-gradient(to right, var(--primary), #22d3ee)`
                                : isCritica && !modoSimulacion
                                  ? "var(--status-error)"
                                  : "var(--bg-elevated)",
                            border:
                              modoSimulacion && isSimulada
                                ? "1px solid rgba(34,211,238,0.5)"
                                : isCritica && !modoSimulacion
                                  ? "2px solid var(--status-error)"
                                  : "1px solid var(--border-default)",
                            opacity: modoSimulacion && isSimulada ? 0.7 : 1,
                            transform:
                              modoSimulacion && isSimulada
                                ? "translateX(1rem)"
                                : undefined,
                          }}
                          onClick={() =>
                            modoSimulacion
                              ? simularAtraso(tarea.tareaId, 2)
                              : toast("Activa el Simualador para modificar")
                          }
                        >
                          {modoSimulacion && (
                            <div className="absolute right-0 translate-x-full pl-2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                              <span
                                className="text-xs font-bold px-2 py-1 rounded"
                                style={{
                                  color: "var(--primary)",
                                  background: "var(--bg-elevated)",
                                }}
                              >
                                Click para +2 Días (Arrastrar)
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* HUD de Impacto (Aparece en Sandbox) */}
      {modoSimulacion && impactoEstimado && (
        <div
          className="fixed bottom-0 left-0 right-0 h-24 backdrop-blur-xl flex items-center px-8 z-50 animate-in slide-in-from-bottom"
          style={{
            background: "rgba(0,0,0,0.9)",
            borderTop: "1px solid rgba(217,119,6,0.3)",
            boxShadow: "0 -10px 40px rgba(217,119,6,0.15)",
          }}
        >
          <div className="flex items-center gap-8 w-full max-w-7xl mx-auto">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center"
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
              className="h-10 w-px"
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
                className="text-2xl font-black tabular-nums font-mono flex items-center gap-2"
                style={{ color: "var(--status-error)" }}
              >
                +${impactoEstimado.impactoCostoTotal.toLocaleString("es-CL")}{" "}
                CLP
                <ArrowRight size={20} className="rotate-45" />
              </div>
            </div>

            <div
              className="ml-auto text-xs max-w-xs leading-relaxed font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              El motor CPM re-calculó todas las dependencias. La tensión
              cronológica desplazará la fecha de término real de la obra a{" "}
              {impactoEstimado.nuevaFechaTermino.toLocaleDateString()}.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
