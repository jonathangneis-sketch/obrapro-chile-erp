"use client";

import React from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { formatCLP as formatCLPCanonical, formatFechaConOpciones } from "@/lib/formato";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import type { ResultadoPlan } from "@/lib/domain/programacion/planificador";

/** Resultado de simular el atraso de una tarea (ver `simularEfectoDomino`). */
export interface ImpactoAtraso {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  /** null = no hay gasto general diario real para valorizar el atraso. */
  impactoCostoTotal: number | null;
  nuevaFechaTermino: Date;
  diasAtrasoTermino: number;
  tareasResultantes: NodoGantt[];
}

/**
 * Resumen honesto del cronograma: término y ruta crítica calculados en días
 * hábiles de Chile, y aviso de que parte de las duraciones son estimadas.
 */
export function ResumenCronograma({
  plan,
  totalTareas,
  duracionesEstimadas,
}: {
  plan: ResultadoPlan;
  totalTareas: number;
  duracionesEstimadas: number;
}) {
  return (
    <B2BPanel relleno="compacto" className="mx-4 @xl:mx-8 mt-4 space-y-2 text-sm">
      {plan.ciclo.length > 0 ? (
        <p style={{ color: "var(--status-error)" }}>
          Hay dependencias circulares entre las tareas {plan.ciclo.slice(0, 6).join(", ")}: no se pueden calcular fechas ni ruta crítica. Quita una de las flechas que se cierran en círculo.
        </p>
      ) : (
        <p style={{ color: "var(--text-secondary)" }}>
          <strong>Término estimado: {formatFechaConOpciones(plan.terminoISO)}</strong>
          {" · "}
          {plan.duracionTotalDiasHabiles} días hábiles (lunes a viernes, sin feriados de Chile)
          {" · "}
          Ruta crítica: {plan.rutaCritica.length} de {totalTareas} tareas, en rojo
        </p>
      )}
      {duracionesEstimadas > 0 && (
        <p style={{ color: "var(--text-muted)" }}>
          <B2BBadge tono="alerta">Borrador</B2BBadge>{" "}
          {duracionesEstimadas} de {totalTareas} tareas tienen la duración estimada (cantidad ÷ 10), no es un dato de la obra. Cambia los días de cada tarea por tus rendimientos reales: el término y la ruta crítica se recalculan solos.
        </p>
      )}
      {plan.calendarioInsuficiente && (
        <p style={{ color: "var(--status-warning)" }}>
          La obra llega a años sin feriados cargados (hay desde 2026 hasta 2027): las fechas pueden estar corridas por feriados que aún no se conocen.
        </p>
      )}
    </B2BPanel>
  );
}

/** Panel inferior del modo simulación: días de atraso del término y, solo con dato real, su costo. */
export function HudImpactoAtraso({ impacto }: { impacto: ImpactoAtraso }) {
  return (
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
              {impacto.diasAtrasoTermino > 0
                ? `Atrasa la obra ${impacto.diasAtrasoTermino} días hábiles`
                : "No atrasa el término de la obra"}
              {" · "}
              mueve {impacto.tareasImpactadas.length} tareas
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
            Costo del atraso
          </p>
          {impacto.impactoCostoTotal === null ? (
            <div className="text-sm font-medium max-w-xs" style={{ color: "var(--text-muted)" }}>
              Sin gasto general diario cargado en la obra: se muestran los días, no un monto.
            </div>
          ) : (
            <div
              className="text-2xl font-black tabular-nums font-mono flex flex-wrap items-center gap-2 break-all"
              style={{ color: "var(--status-error)" }}
            >
              +{formatCLPCanonical(impacto.impactoCostoTotal)} CLP
              <ArrowRight size={20} className="rotate-45" />
            </div>
          )}
        </div>

        <div
          className="ml-auto text-xs max-w-xs leading-relaxed font-medium"
          style={{ color: "var(--text-muted)" }}
        >
          Se recalcularon todas las dependencias en días hábiles de Chile.
          La fecha de término de la obra quedaría en{" "}
          {formatFechaConOpciones(impacto.nuevaFechaTermino)}.
        </div>
      </div>
    </div>
  );
}
