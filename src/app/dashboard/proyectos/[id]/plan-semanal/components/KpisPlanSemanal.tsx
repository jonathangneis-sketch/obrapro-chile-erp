"use client";

import { Activity, AlertOctagon, CheckCircle2 } from "lucide-react";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { formatPorcentaje } from "@/lib/formato/moneda";
import type { ResumenPlanSemanal } from "@/lib/domain/lean/ppc";
import { cn } from "@/lib/utils";

export function KpisPlanSemanal({ resumen }: { resumen: ResumenPlanSemanal }) {
  const { ppc, bloqueadas, enCurso } = resumen;
  // Sin tarjetas comprometidas esta semana no hay PPC: «—», ni 0 % ni 100 %.
  const tono = ppc === null ? null : ppc >= 80 ? "success" : ppc >= 50 ? "warning" : "error";

  return (
    <div className="mb-8 grid grid-cols-1 gap-4 @xl:grid-cols-3">
      <B2BPanel relleno="normal" className="flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 bg-[var(--primary)]"
              aria-hidden
            />
            <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              PPC (plan completado)
            </span>
          </div>
          <p className="mt-4 font-mono text-titulo font-black leading-none tracking-tight text-[var(--text-primary)] tabular-nums">
            {ppc === null ? "—" : formatPorcentaje(ppc, 0)}
          </p>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <div className="relative h-3 flex-1 border border-[var(--border-default)] bg-[var(--bg-base)]">
            <div
              style={{ width: `${ppc ?? 0}%` }}
              className={cn(
                "absolute left-0 top-0 h-full",
                tono === "success" && "bg-[var(--status-success)]",
                tono === "warning" && "bg-[var(--status-warning)]",
                tono === "error" && "bg-[var(--status-error)]",
              )}
            />
          </div>
          <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            {tono === null
              ? "Sin compromisos"
              : tono === "success"
                ? "Óptimo"
                : tono === "warning"
                  ? "Regular"
                  : "Crítico"}
          </span>
        </div>
      </B2BPanel>

      <B2BKpi
        etiqueta="Trabajo en terreno"
        valor={enCurso}
        nota="Cuadrillas activas"
        icono={Activity}
      />

      <B2BKpi
        etiqueta="Restricciones (CNC)"
        valor={bloqueadas}
        nota={bloqueadas > 0 ? "Atención requerida" : "Flujo despejado"}
        icono={bloqueadas > 0 ? AlertOctagon : CheckCircle2}
        alerta={bloqueadas > 0}
      />
    </div>
  );
}
