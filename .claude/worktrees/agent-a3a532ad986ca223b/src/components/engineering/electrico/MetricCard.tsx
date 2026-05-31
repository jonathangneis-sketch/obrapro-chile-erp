"use client";

/**
 * ESTUDIOS MVP — MetricCard
 *
 * Componente presentacional puro para mostrar una KPI métrica eléctrica.
 * Sin lógica de negocio ni efectos secundarios.
 */

import React from "react";
import { cn } from "@/lib/utils";
import { ComplianceStatus } from "@/hooks/useElectricalState";

const STATUS_COLORS: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]:         "text-emerald-700",
  [ComplianceStatus.WARNING]:    "text-amber-700",
  [ComplianceStatus.CRITICAL]:   "text-red-600",
  [ComplianceStatus.INCOMPLETE]: "text-slate-400",
};

interface MetricCardProps {
  label:   string;
  value:   string;
  sub?:    string;
  status?: ComplianceStatus;
  icon:    React.ReactNode;
}

export function MetricCard({
  label,
  value,
  sub,
  status = ComplianceStatus.OK,
  icon,
}: MetricCardProps) {
  const color = STATUS_COLORS[status];

  return (
    <div className="relative flex flex-col gap-1 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300">
      <div className="flex items-center gap-2 text-slate-400 text-[9px] font-black uppercase tracking-widest font-sec-mono">
        <span className={color}>{icon}</span>
        {label}
      </div>
      <div className="text-xl font-black font-sec-mono text-slate-800 tracking-tight mt-1">
        {value}
      </div>
      {sub && (
        <div className="text-slate-400 text-[9px] font-bold uppercase tracking-wider font-sec-mono">{sub}</div>
      )}
      {/* LED status indicator */}
      <span
        className={cn(
          "absolute top-4 right-4 w-2 h-2 rounded-full",
          status === ComplianceStatus.OK         && "bg-emerald-500",
          status === ComplianceStatus.WARNING     && "bg-amber-500 animate-pulse",
          status === ComplianceStatus.CRITICAL    && "bg-red-500 animate-pulse",
          status === ComplianceStatus.INCOMPLETE  && "bg-slate-300"
        )}
      />
    </div>
  );
}
