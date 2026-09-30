"use client";

import { AlertTriangle, CheckCircle, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";

export function RRHHSemaphoreWidget() {
  // En un entorno real, estos datos se obtendrían de RRHHRepository o AlertWorker results.
  const metrics = {
    visasPorVencer: 1,
    f30PorVencer: 0,
    contratosPorVencer: 3,
  };

  const totalAlertas = metrics.visasPorVencer + metrics.f30PorVencer + metrics.contratosPorVencer;
  const status = totalAlertas > 3 ? "danger" : totalAlertas > 0 ? "warning" : "ok";

  const getStatusColor = () => {
    if (status === "danger") return "bg-[var(--status-error)] text-[var(--status-error)] shadow-[color:color-mix(in_srgb,var(--status-error)_20%,transparent)]";
    if (status === "warning") return "bg-[var(--status-warning)] text-[var(--status-warning)] shadow-[color:color-mix(in_srgb,var(--status-warning)_20%,transparent)]";
    return "bg-[var(--status-success)] text-[var(--status-success)] shadow-[color:color-mix(in_srgb,var(--status-success)_20%,transparent)]";
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 flex flex-col justify-between h-full"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="text-[var(--status-warning)]" size={18} />
          <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
            Semáforo Legal RRHH
          </h3>
        </div>
        <div className={`w-3 h-3 rounded-full ${getStatusColor().split(' ')[0]} animate-pulse`} />
      </div>

      <div className="flex items-center gap-6">
        <div className="flex-1 flex justify-center relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`w-24 h-24 rounded-full border-4 opacity-20 ${getStatusColor().split(' ')[1].replace('text', 'border')}`}></div>
          </div>
          <div className="flex flex-col items-center justify-center z-10 py-4">
            <span className={`text-4xl font-black ${getStatusColor().split(' ')[1]}`}>
              {totalAlertas}
            </span>
            <span className="text-[10px] text-[var(--text-muted)] font-bold uppercase mt-1">Alertas Activas</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-3">
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-2 rounded-lg border border-[var(--border-subtle)]">
            <span className="text-[11px] text-[var(--text-primary)] font-medium">Visas por vencer</span>
            <span className={`text-[12px] font-bold ${metrics.visasPorVencer > 0 ? "text-[var(--status-error)] " : "text-[var(--status-success)] "}`}>
              {metrics.visasPorVencer}
            </span>
          </div>
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-2 rounded-lg border border-[var(--border-subtle)]">
            <span className="text-[11px] text-[var(--text-primary)] font-medium">Subcontratos (F30-1)</span>
            <span className={`text-[12px] font-bold ${metrics.f30PorVencer > 0 ? "text-[var(--status-warning)] " : "text-[var(--status-success)] "}`}>
              {metrics.f30PorVencer}
            </span>
          </div>
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-2 rounded-lg border border-[var(--border-subtle)]">
            <span className="text-[11px] text-[var(--text-primary)] font-medium">Contratos p/Vencer</span>
            <span className={`text-[12px] font-bold ${metrics.contratosPorVencer > 0 ? "text-[var(--status-warning)] " : "text-[var(--status-success)] "}`}>
              {metrics.contratosPorVencer}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
