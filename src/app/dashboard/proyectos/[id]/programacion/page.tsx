"use client";
import { toast } from "sonner";

import React, { useEffect, useState, useMemo } from "react";
import { ProgramacionRepository } from "@/lib/repositories/ProgramacionRepo";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { TareaGantt } from "@/types/programacion";
import {
  sumarDiasHabiles,
  diasHabilesEntre,
  fijarLineaBase,
  calcularDesviacionDias,
  generarCronogramaDesdeItemizado,
} from "@/lib/services/programacionService";
import { KPIDashboardHeader } from "@/components/ui/KPIDashboardHeader";
import {
  AlertTriangle,
  Clock,
  Target,
  CalendarDays,
  CheckCircle2,
  Lock,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function ProgramacionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: proyectoId } = React.use(params);
  const { sesion, loading: authLoading } = useAuth();
  const empresaId = sesion?.organizationId || "";

  const [tareas, setTareas] = useState<TareaGantt[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBase, setSavingBase] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [errorGeneracion, setErrorGeneracion] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId || !proyectoId) return;

    const unsub = ProgramacionRepository.subscribeTareas(
      empresaId,
      proyectoId,
      (arr) => {
        // Sort tasks roughly by start date
        arr.sort((a, b) =>
          a.fechaInicioPlanificada.localeCompare(b.fechaInicioPlanificada),
        );
        setTareas(arr);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [empresaId, proyectoId]);

  const {
    fechas,
    fechaMinima,
    fechaMaxima,
    tareasAtrasadas,
    progresoGlobal,
    desviacionGlobal,
  } = useMemo(() => {
    let min = "";
    let max = "";
    let atrasadas = 0;
    let sumaProgreso = 0;
    let sumaDesviacion = 0;

    const hoy = new Date().toISOString().split("T")[0];

    tareas.forEach((t) => {
      const inicio = t.fechaInicioPlanificada;
      const fin = t.fechaFinPlanificada;

      if (!min || inicio < min) min = inicio;
      if (!max || fin > max) max = fin;

      // Status check
      if (t.avanceCalculado < 100 && fin < hoy) {
        atrasadas++;
      }

      sumaProgreso += t.avanceCalculado || 0;
      sumaDesviacion += calcularDesviacionDias(t);
    });

    const prom = tareas.length > 0 ? sumaProgreso / tareas.length : 0;
    const promDesviacion =
      tareas.length > 0 ? Math.round(sumaDesviacion / tareas.length) : 0;

    const arrFechas: string[] = [];
    if (min && max) {
      // Ajustar min y max para que sean hábiles (por si aca)
      let curr = sumarDiasHabiles(min, 0);
      const finHab = sumarDiasHabiles(max, 0);

      while (curr <= finHab) {
        arrFechas.push(curr);
        curr = sumarDiasHabiles(curr, 1);
        if (arrFechas.length > 500) break; // sanity check infinite loop
      }
    }

    return {
      fechas: arrFechas,
      fechaMinima: min,
      fechaMaxima: max,
      tareasAtrasadas: atrasadas,
      progresoGlobal: Math.round(prom),
      desviacionGlobal: promDesviacion,
    };
  }, [tareas]);

  const kpis = [
    {
      title: "Desviación Global",
      value: `${desviacionGlobal > 0 ? "+" : ""}${desviacionGlobal} Días`,
      icon: <Target className="w-5 h-5" />,
      status: (desviacionGlobal > 0 ? "error" : "success") as
        | "neutral"
        | "error"
        | "warning"
        | "success",
    },
    {
      title: "Ruta Crítica (Atrasos)",
      value: tareasAtrasadas.toString(),
      icon: <AlertTriangle className="w-5 h-5" />,
      status: (tareasAtrasadas > 0 ? "error" : "neutral") as
        | "neutral"
        | "error"
        | "warning"
        | "success",
    },
    {
      title: "Avance Global",
      value: `${progresoGlobal}%`,
      icon: <Clock className="w-5 h-5" />,
      status: "neutral" as "neutral" | "error" | "warning" | "success",
    },
  ];

  const hoy = new Date().toISOString().split("T")[0];

  const handleFijarLineaBase = async () => {
    if (
      !confirm(
        "¿Estás seguro de congelar las fechas planificadas actuales como Línea Base?",
      )
    )
      return;
    setSavingBase(true);
    try {
      await fijarLineaBase(empresaId, proyectoId);
    } catch (e) {
      console.error(e);
      toast.error("Ocurrió un error en la operación.");
      alert("Error al fijar la línea base.");
    } finally {
      setSavingBase(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <KPIDashboardHeader title="Gantt Dinámico" kpis={kpis}>
          <div className="flex items-center justify-between w-full">
            <p className="text-[var(--text-secondary)] text-sm">
              Control de Ruta Crítica, Avance Físico y Línea Base
            </p>
            {tareas.length > 0 && (
              <button
                onClick={handleFijarLineaBase}
                disabled={savingBase}
                className="flex items-center space-x-2 px-4 py-2 bg-[var(--bg-base)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg transition-colors text-sm font-medium disabled:opacity-50 border border-[var(--border-default)]"
              >
                <Lock className="w-4 h-4" />
                <span>{savingBase ? "Fijando..." : "Fijar Línea Base"}</span>
              </button>
            )}
          </div>
        </KPIDashboardHeader>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--border-focus)]"></div>
          </div>
        ) : tareas.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-secondary)] border border-[var(--border-default)] rounded-xl m-6 bg-[var(--bg-base)]/20">
            <CalendarDays className="w-12 h-12 mb-4 text-[var(--text-secondary)]" />
            <p className="mb-1 font-medium text-[var(--text-primary)]">
              No hay tareas programadas.
            </p>
            <p className="text-sm mb-6 max-w-md text-center">
              Genera el cronograma inicial desde el itemizado: cada partida se
              convierte en una tarea secuencial de 5 días hábiles, editable.
            </p>
            <button
              onClick={async () => {
                setGenerando(true);
                setErrorGeneracion(null);
                try {
                  const res = await generarCronogramaDesdeItemizado(
                    empresaId,
                    proyectoId,
                  );
                  if ("error" in res) setErrorGeneracion(res.error);
                } catch {
                  setErrorGeneracion(
                    "No se pudo generar el cronograma. Revisa tu conexión e inténtalo de nuevo.",
                  );
                } finally {
                  setGenerando(false);
                }
              }}
              disabled={generando}
              className="flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-bold transition-all disabled:opacity-50"
              style={{
                background: "var(--primary)",
                color: "#fff",
              }}
            >
              <CalendarDays className="w-4 h-4" />
              {generando
                ? "Generando cronograma..."
                : "Generar cronograma desde Itemizado"}
            </button>
            {errorGeneracion && (
              <p
                className="mt-4 text-sm font-medium px-4 py-2 rounded-lg"
                style={{
                  color: "var(--status-error)",
                  background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
                }}
              >
                {errorGeneracion}
              </p>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-auto m-6 border border-[var(--border-default)] rounded-xl bg-[var(--bg-base)]/50 flex flex-col">
            <div className="min-w-max flex flex-col p-4 space-y-2">
              {/* Header Fechas (X-Axis) */}
              <div className="flex">
                <div className="w-64 flex-shrink-0 font-medium text-[var(--text-muted)] text-sm py-2 px-4 sticky left-0 bg-[var(--bg-base)]/95 z-20 border-r border-[var(--border-default)] backdrop-blur">
                  Tarea / Partida
                </div>
                <div className="flex-1 relative">
                  <div
                    className="grid gap-[2px]"
                    style={{
                      gridTemplateColumns: `repeat(${fechas.length}, minmax(32px, 1fr))`,
                    }}
                  >
                    {fechas.map((f, i) => {
                      const dateObj = new Date(f + "T12:00:00Z");
                      const dayName = dateObj.toLocaleDateString("es-CL", {
                        weekday: "short",
                      });
                      const dayNum = dateObj.toLocaleDateString("es-CL", {
                        day: "numeric",
                      });
                      const isToday = f === hoy;
                      return (
                        <div
                          key={i}
                          className={`flex flex-col items-center justify-center text-[10px] uppercase border-l border-[var(--border-default)]/50 py-1 ${isToday ? "bg-blue-500/20 text-blue-400 font-bold" : "text-[var(--text-secondary)]"}`}
                        >
                          <span>{dayName}</span>
                          <span>{dayNum}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Rows (Y-Axis) */}
              <div className="flex flex-col space-y-1">
                {tareas.map((tarea) => {
                  const inicioIdx = fechas.findIndex(
                    (f) => f === tarea.fechaInicioPlanificada,
                  );
                  const finIdx = fechas.findIndex(
                    (f) => f >= tarea.fechaFinPlanificada,
                  );

                  // fallback
                  const startCol = inicioIdx !== -1 ? inicioIdx + 1 : 1;
                  // +1 span
                  const span = finIdx !== -1 ? finIdx - startCol + 2 : 1;

                  const isAtrasada =
                    tarea.avanceCalculado < 100 &&
                    tarea.fechaFinPlanificada < hoy;
                  const isCompletada = tarea.avanceCalculado >= 100;

                  // Baseline logic
                  let startColBase = 0;
                  let spanBase = 0;
                  if (tarea.fechaInicioLineaBase && tarea.fechaFinLineaBase) {
                    const iBase = fechas.findIndex(
                      (f) => f === tarea.fechaInicioLineaBase,
                    );
                    const fBase = fechas.findIndex(
                      (f) => f >= (tarea.fechaFinLineaBase as string),
                    );
                    if (iBase !== -1) {
                      startColBase = iBase + 1;
                      spanBase = fBase !== -1 ? fBase - startColBase + 2 : 1;
                    }
                  }

                  // Color principal
                  const barBorder = isAtrasada
                    ? "border-red-500/50"
                    : isCompletada
                      ? "border-emerald-500/50"
                      : "border-blue-500/50";
                  const barBg = isAtrasada
                    ? "bg-red-500/10"
                    : isCompletada
                      ? "bg-emerald-500/10"
                      : "bg-blue-500/10";
                  const barFill = isAtrasada
                    ? "bg-red-500"
                    : isCompletada
                      ? "bg-emerald-500"
                      : "bg-blue-500";

                  return (
                    <div
                      key={tarea.id}
                      className="flex group hover:bg-[var(--bg-base)]/30 rounded transition-colors"
                    >
                      {/* Fixed Task Info */}
                      <div className="w-64 flex-shrink-0 flex items-center px-4 py-2 sticky left-0 bg-[var(--bg-base)]/95 group-hover:bg-[var(--bg-base)]/95 z-20 border-r border-[var(--border-default)] backdrop-blur">
                        <div className="flex items-center space-x-2 overflow-hidden">
                          {isCompletada ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                          ) : (
                            <div className="w-4 h-4 flex-shrink-0" />
                          )}
                          <span className="text-sm text-[var(--text-primary)] truncate">
                            {tarea.nombre}
                          </span>
                        </div>
                      </div>

                      {/* Grid Line */}
                      <div className="flex-1 relative py-2">
                        {/* Background Grid Lines */}
                        <div
                          className="absolute inset-0 grid gap-[2px] pointer-events-none"
                          style={{
                            gridTemplateColumns: `repeat(${fechas.length}, minmax(32px, 1fr))`,
                          }}
                        >
                          {fechas.map((_, i) => (
                            <div
                              key={i}
                              className="border-l border-[var(--border-default)]/30 h-full"
                            />
                          ))}
                        </div>

                        {/* Task Bar */}
                        <div
                          className="relative grid gap-[2px] w-full"
                          style={{
                            gridTemplateColumns: `repeat(${fechas.length}, minmax(32px, 1fr))`,
                          }}
                        >
                          {/* Baseline Bar Ghost */}
                          {startColBase > 0 && (
                            <div
                              className="absolute mt-8 h-[6px] rounded-sm bg-[var(--bg-surface)]/40 border border-[var(--border-default)]/50 z-0 pointer-events-none"
                              style={{
                                gridColumnStart: startColBase,
                                gridColumnEnd: `span ${Math.max(1, spanBase)}`,
                              }}
                            />
                          )}

                          <Tooltip>
                            <TooltipTrigger>
                              <div
                                className={`h-8 rounded overflow-hidden border relative cursor-default z-10 ${barBg} ${barBorder}`}
                                style={{
                                  gridColumnStart: startCol,
                                  gridColumnEnd: `span ${Math.max(1, span)}`,
                                }}
                              >
                                <div
                                  className={`absolute top-0 left-0 bottom-0 ${barFill} opacity-80`}
                                  style={{ width: `${tarea.avanceCalculado}%` }}
                                />
                                <div className="absolute inset-0 flex items-center justify-end px-2 pointer-events-none">
                                  <span className="text-[10px] font-bold text-[var(--text-primary)] drop-shadow-md">
                                    {Math.round(tarea.avanceCalculado)}%
                                  </span>
                                </div>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent
                              side="top"
                              className="bg-[var(--bg-base)] border-[var(--border-default)] text-[var(--text-primary)]"
                            >
                              <p className="font-medium text-[var(--text-primary)] mb-1">
                                {tarea.nombre}
                              </p>
                              <p className="text-xs">
                                Inicio: {tarea.fechaInicioPlanificada}
                              </p>
                              <p className="text-xs">
                                Fin: {tarea.fechaFinPlanificada}
                              </p>
                              {tarea.fechaInicioLineaBase && (
                                <p className="text-xs text-[var(--text-muted)] border-t border-[var(--border-default)] mt-1 pt-1">
                                  Línea Base: {tarea.fechaInicioLineaBase} a{" "}
                                  {tarea.fechaFinLineaBase}
                                </p>
                              )}
                              <p className="text-xs text-blue-400 font-semibold mt-1">
                                Avance: {Math.round(tarea.avanceCalculado)}%
                              </p>
                              <p className="text-xs text-[var(--text-muted)]">
                                Desviación:{" "}
                                {calcularDesviacionDias(tarea) > 0
                                  ? `+${calcularDesviacionDias(tarea)} días (Atraso)`
                                  : `${calcularDesviacionDias(tarea)} días`}
                              </p>
                              {tarea.predecesoras?.length > 0 && (
                                <p className="text-xs text-[var(--text-muted)] mt-1">
                                  Predecesoras: {tarea.predecesoras.length}
                                </p>
                              )}
                              {isAtrasada && (
                                <p className="text-xs text-red-400 font-bold mt-1">
                                  ATRASADA
                                </p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
