"use client";

import type { DragEvent } from "react";
import { AlertTriangle, Clock, ListTodo, User } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { formatPorcentaje } from "@/lib/formato/moneda";
import type { TarjetaLean } from "@/types/leanTypes";
import { cn } from "@/lib/utils";
import type { MiembroAsignable } from "./tipos";

interface Props {
  tarea: TarjetaLean;
  miembros: MiembroAsignable[];
  asignando: boolean;
  onEditarResponsable: () => void;
  onCerrarResponsable: () => void;
  onAsignar: (tarea: TarjetaLean, miembro: MiembroAsignable | null) => void;
  onDragStart: (e: DragEvent<HTMLDivElement>, id: string) => void;
}

export function TarjetaPlanSemanal({
  tarea,
  miembros,
  asignando,
  onEditarResponsable,
  onCerrarResponsable,
  onAsignar,
  onDragStart,
}: Props) {
  const bloqueada = tarea.estado === "BLOQUEADA";

  return (
    <B2BPanel
      relleno="compacto"
      draggable
      onDragStart={(e) => onDragStart(e, tarea.id)}
      className={cn(
        "cursor-grab space-y-4 active:cursor-grabbing hover:border-[var(--primary)]",
        bloqueada && "border-l-4 border-l-[var(--status-error)]",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          <ListTodo size={12} aria-hidden />
          <span className="truncate">Tarea-{tarea.id.slice(0, 4)}</span>
        </div>
        <B2BBadge tono={bloqueada ? "alerta" : "neutro"}>
          {formatPorcentaje(tarea.porcentajeAvance, 0)}
        </B2BBadge>
      </div>

      <div>
        <h4 className="min-w-0 break-words font-mono text-cuerpo font-bold uppercase leading-tight text-[var(--text-primary)]">
          {tarea.nombreTarea}
        </h4>
        <p className="mt-2 line-clamp-3 text-caption leading-relaxed text-[var(--text-secondary)]">
          {tarea.descripcion}
        </p>
      </div>

      {bloqueada && tarea.restricciones && tarea.restricciones.length > 0 && (
        <div className="space-y-2">
          <B2BBadge tono="alerta">CNC</B2BBadge>
          {tarea.restricciones.map((restriccion, idx) => (
            <p
              key={idx}
              className="flex items-start gap-2 text-caption font-semibold text-[var(--status-error)]"
            >
              <AlertTriangle size={12} aria-hidden className="mt-2 shrink-0" />
              <span className="min-w-0 break-words leading-tight">
                {restriccion}
              </span>
            </p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--border-default)] pt-4">
        <span className="flex min-w-0 items-center gap-2 font-mono text-caption font-bold uppercase text-[var(--text-secondary)]">
          <User size={12} aria-hidden className="shrink-0" />
          <span className="truncate">{tarea.cuadrilla}</span>
        </span>
        <span className="flex items-center gap-2 font-mono text-caption font-bold uppercase text-[var(--text-muted)]">
          <Clock size={12} aria-hidden />
          {tarea.fechaFinPropuesta}
        </span>
      </div>

      <div onMouseDown={(e) => e.stopPropagation()}>
        {asignando ? (
          <B2BSelect
            autoFocus
            aria-label={`Responsable de ${tarea.nombreTarea}`}
            value={tarea.asignadoA?.uid ?? ""}
            onBlur={onCerrarResponsable}
            onChange={(e) => {
              const miembro =
                miembros.find((m) => m.uid === e.target.value) ?? null;
              onAsignar(tarea, miembro);
            }}
          >
            <option value="">Sin responsable</option>
            {miembros.map((miembro) => (
              <option key={miembro.uid} value={miembro.uid}>
                {miembro.nombre}
              </option>
            ))}
          </B2BSelect>
        ) : (
          <B2BButton
            type="button"
            variant="outline"
            tamano="sm"
            className="w-full justify-start"
            onClick={onEditarResponsable}
          >
            Resp.: {tarea.asignadoA?.nombre ?? "asignar responsable"}
          </B2BButton>
        )}
      </div>
    </B2BPanel>
  );
}
