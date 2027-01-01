"use client";

import React from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { B2BBadge, B2BButton, B2BField, B2BInput, B2BPanel, B2BSelect } from "@/components/b2b";
import { leerSemanaLaboral, type SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { formatCLP as formatCLPCanonical, formatFechaConOpciones, formatPorcentaje } from "@/lib/formato";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import type { ResultadoPlan } from "@/lib/domain/programacion/planificador";
import { ESCALAS_GANTT, type EscalaGantt } from "./escalaGantt";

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
  enlacesSupuestos = 0,
  avancePct = null,
  semanaLaboral = 5,
  onCambiarSemana,
  escala,
  onCambiarEscala,
  lineaBase = null,
}: {
  plan: ResultadoPlan;
  totalTareas: number;
  duracionesEstimadas: number;
  /** Dependencias puestas por el sistema al importar el presupuesto. */
  enlacesSupuestos?: number;
  /** Avance ponderado por la duración de cada tarea; null si no hay duraciones. */
  avancePct?: number | null;
  semanaLaboral?: SemanaLaboral;
  onCambiarSemana?: (semana: SemanaLaboral) => void;
  escala?: EscalaGantt;
  onCambiarEscala?: (escala: EscalaGantt) => void;
  lineaBase?: { fijadaEl: string; variacion: number | null } | null;
}) {
  const semanaId = React.useId();
  return (
    <B2BPanel relleno="compacto" className="mx-4 @xl:mx-8 mt-4 space-y-2 text-cuerpo">
      {plan.ciclo.length > 0 ? (
        <p style={{ color: "var(--status-error)" }}>
          Hay dependencias circulares entre las tareas {plan.ciclo.slice(0, 6).join(", ")}: no se pueden calcular fechas ni ruta crítica. Quita una de las flechas que se cierran en círculo.
        </p>
      ) : (
        <p style={{ color: "var(--text-secondary)" }}>
          <strong>Término estimado: {formatFechaConOpciones(plan.terminoISO)}</strong>
          {" · "}
          {plan.duracionTotalDiasHabiles} días hábiles (lunes a {semanaLaboral === 6 ? "sábado" : "viernes"}, sin feriados de Chile)
          {" · "}
          Ruta crítica: {plan.rutaCritica.length} de {totalTareas} tareas, en rojo
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2" style={{ color: "var(--text-secondary)" }}>
        {avancePct !== null && <span>Avance ponderado por duración: {formatPorcentaje(avancePct)}</span>}
        {lineaBase && lineaBase.variacion !== null && (
          <span>
            Línea base del {formatFechaConOpciones(lineaBase.fijadaEl)}:{" "}
            {lineaBase.variacion === 0
              ? "sin variación en el término"
              : `${Math.abs(lineaBase.variacion)} ${Math.abs(lineaBase.variacion) === 1 ? "día hábil" : "días hábiles"} de ${lineaBase.variacion > 0 ? "atraso" : "adelanto"}`}
          </span>
        )}
        <span className="flex items-center gap-2">
          <label htmlFor={semanaId}>Semana de trabajo</label>
          <select
            id={semanaId}
            value={semanaLaboral}
            disabled={!onCambiarSemana}
            onChange={(e) => onCambiarSemana?.(leerSemanaLaboral(Number(e.target.value)))}
            className="min-h-8 border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[var(--text-primary)]"
          >
            <option value={5}>Lunes a viernes</option>
            <option value={6}>Lunes a sábado</option>
          </select>
        </span>
        {escala && onCambiarEscala && (
          <span className="flex items-center gap-2" role="group" aria-label="Escala del calendario">
            {ESCALAS_GANTT.map((e) => (
              <button
                key={e.id}
                type="button"
                aria-pressed={escala === e.id}
                onClick={() => onCambiarEscala(e.id)}
                className={`min-h-8 rounded-full px-4 text-caption font-medium ${
                  escala === e.id
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {e.etiqueta}
              </button>
            ))}
          </span>
        )}
      </div>
      {(duracionesEstimadas > 0 || enlacesSupuestos > 0) && (
        <p style={{ color: "var(--text-muted)" }}>
          <B2BBadge tono="alerta">Borrador</B2BBadge>{" "}
          {[
            duracionesEstimadas > 0 && `${duracionesEstimadas} de ${totalTareas} duraciones (con «?»)`,
            enlacesSupuestos > 0 && `${enlacesSupuestos} dependencias`,
          ]
            .filter(Boolean)
            .join(" y ")}{" "}
          son supuestos del sistema, no datos de la obra. Toca una tarea y pon los reales: el término y la ruta crítica se recalculan solos.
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

/** Formulario del modo simulación: qué tarea se atrasa y cuántos días. No guarda nada. */
export function SimuladorAtraso({
  tareas,
  onSimular,
}: {
  tareas: { id: string; nombre: string }[];
  onSimular: (tareaId: string, dias: number) => unknown;
}) {
  const [tareaId, setTareaId] = React.useState(tareas[0]?.id ?? "");
  const [dias, setDias] = React.useState("1");
  const valido = tareaId !== "" && /^[1-9]\d{0,3}$/.test(dias.trim());
  return (
    <B2BPanel relleno="compacto" className="mx-4 @xl:mx-8 mt-4">
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) onSimular(tareaId, Number(dias));
        }}
      >
        <B2BField label="Tarea que se atrasa" className="min-w-0 flex-1 basis-56">
          <B2BSelect value={tareaId} onChange={(e) => setTareaId(e.target.value)}>
            {tareas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
        <B2BField label="Días hábiles de atraso" className="w-44">
          <B2BInput inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </B2BField>
        <B2BButton type="submit" disabled={!valido}>
          Calcular
        </B2BButton>
      </form>
    </B2BPanel>
  );
}

/** Panel inferior del modo simulación: días de atraso del término y, solo con dato real, su costo. */
export function HudImpactoAtraso({ impacto }: { impacto: ImpactoAtraso }) {
  return (
    <div
      className="fixed bottom-[calc(48px+env(safe-area-inset-bottom))] lg:bottom-0 left-0 right-0 min-h-24 max-h-[50dvh] overflow-y-auto backdrop-blur-xl flex items-center px-4 sm:px-8 py-4 z-50 animate-in slide-in-from-bottom"
      style={{
        background: "rgba(0,0,0,0.9)",
        borderTop: "1px solid rgba(217,119,6,0.3)",
      }}
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 w-full max-w-7xl mx-auto">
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
              className="text-caption font-bold uppercase tracking-widest mb-2"
              style={{ color: "var(--text-muted)" }}
            >
              Impacto Calculado (Efecto Dominó)
            </p>
            <div
              className="text-titulo font-black tabular-nums"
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
            className="text-caption font-bold uppercase tracking-widest mb-2"
            style={{ color: "var(--text-muted)" }}
          >
            Costo del atraso
          </p>
          {impacto.impactoCostoTotal === null ? (
            <div className="text-cuerpo font-medium max-w-xs" style={{ color: "var(--text-muted)" }}>
              Sin gasto general diario cargado en la obra: se muestran los días, no un monto.
            </div>
          ) : (
            <div
              className="text-titulo font-black tabular-nums font-mono flex flex-wrap items-center gap-2 break-all"
              style={{ color: "var(--status-error)" }}
            >
              +{formatCLPCanonical(impacto.impactoCostoTotal)} CLP
              <ArrowRight size={20} className="rotate-45" />
            </div>
          )}
        </div>

        <div
          className="ml-auto text-caption max-w-xs leading-relaxed font-medium"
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
