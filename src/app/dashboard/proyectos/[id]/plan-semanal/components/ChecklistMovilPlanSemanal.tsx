"use client";

import { ArrowRight, ListTodo, RefreshCw, User } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { EstadoTarjetaLean, TarjetaLean } from "@/types/leanTypes";
import { ETIQUETA_ESTADO } from "./tipos";

interface Props {
  tareas: TarjetaLean[];
  onMover: (id: string, estadoActual: EstadoTarjetaLean) => void;
}

export function ChecklistMovilPlanSemanal({ tareas, onMover }: Props) {
  const pendientes = tareas.filter((tarea) => tarea.estado !== "TERMINADA");

  return (
    <div className="space-y-4 md:hidden">
      <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-2">
        <ListTodo size={18} aria-hidden />
        <h2 className="font-mono text-titulo font-bold uppercase text-[var(--text-primary)]">
          Checklist terreno
        </h2>
      </div>

      {pendientes.length === 0 && (
        <B2BPanel vacio relleno="normal">
          <p className="text-center text-caption text-[var(--text-secondary)]">
            No quedan tareas pendientes en el plan semanal.
          </p>
        </B2BPanel>
      )}

      {pendientes.map((tarea) => {
        const bloqueada = tarea.estado === "BLOQUEADA";
        return (
          <B2BPanel
            key={tarea.id}
            relleno="normal"
            className={bloqueada ? "border-l-4 border-l-[var(--status-error)]" : ""}
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="min-w-0 break-words font-mono text-cuerpo font-bold uppercase leading-tight text-[var(--text-primary)]">
                {tarea.nombreTarea}
              </h4>
              <B2BBadge tono={bloqueada ? "alerta" : "neutro"}>
                {ETIQUETA_ESTADO[tarea.estado]}
              </B2BBadge>
            </div>

            {tarea.descripcion && (
              <p className="mt-2 text-caption text-[var(--text-secondary)]">
                {tarea.descripcion}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--border-default)] pt-4">
              <div className="flex min-w-0 flex-col gap-2 font-mono text-caption font-bold uppercase text-[var(--text-muted)]">
                <span className="flex items-center gap-2">
                  <User size={12} aria-hidden />
                  {tarea.cuadrilla}
                </span>
                <span className="truncate">
                  Resp.: {tarea.asignadoA?.nombre ?? "sin asignar"}
                </span>
              </div>

              <B2BButton
                type="button"
                tamano="sm"
                variant={bloqueada ? "outline" : "primary"}
                icon={bloqueada ? RefreshCw : ArrowRight}
                onClick={() => onMover(tarea.id, tarea.estado)}
              >
                {bloqueada ? "Desbloquear" : "Mover"}
              </B2BButton>
            </div>
          </B2BPanel>
        );
      })}
    </div>
  );
}
