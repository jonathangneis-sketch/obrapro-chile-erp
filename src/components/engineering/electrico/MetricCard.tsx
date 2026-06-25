"use client";

/**
 * ObraPro Chile — MetricCard
 *
 * Componente presentacional puro para mostrar una KPI métrica eléctrica.
 * Sin lógica de negocio ni efectos secundarios.
 */

import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ComplianceStatus } from "@/hooks/useElectricalState";

const STATUS_COLORS: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]:         "text-[var(--status-success)]",
  [ComplianceStatus.WARNING]:    "text-[var(--status-warning)]",
  [ComplianceStatus.CRITICAL]:   "text-[var(--status-error)]",
  [ComplianceStatus.INCOMPLETE]: "text-muted",
};

interface MetricCardProps {
  label:   string;
  value:   string;
  sub?:    string;
  status?: ComplianceStatus;
  icon:    ReactNode;
}

export const MetricCard = memo(function MetricCard({
  label,
  value,
  sub,
  status = ComplianceStatus.OK,
  icon,
}: MetricCardProps) {
  const color = STATUS_COLORS[status];

  return (
    <div className="card-enterprise p-5 flex flex-col gap-1 relative">
      <div className="flex items-center gap-2 text-muted text-[9px] font-black uppercase tracking-widest font-sec-mono">
        <span className={color} aria-hidden="true">{icon}</span>
        {label}
      </div>
      
      <div className="text-xl font-black font-sec-mono text-primary tracking-tight mt-1">
        {value}
      </div>
      
      {sub && (
        <div className="text-muted text-[9px] font-bold uppercase tracking-wider font-sec-mono">
          {sub}
        </div>
      )}
      
      {/* LED status indicator (Visual) */}
      <span
        className={cn(
          "absolute top-4 right-4 w-2 h-2 rounded-full",
          status === ComplianceStatus.OK         && "bg-[var(--status-success)]",
          status === ComplianceStatus.WARNING    && "bg-[var(--status-warning)] animate-pulse",
          status === ComplianceStatus.CRITICAL   && "bg-[var(--status-error)] animate-pulse",
          status === ComplianceStatus.INCOMPLETE && "bg-subtle"
        )}
        aria-hidden="true"
      />
      
      {/* Screen reader fallback for status */}
      <span className="sr-only">Estado: {status}</span>
    </div>
  );
});
