"use client";

import { PieChart, ShieldAlert, CheckCircle2, AlertTriangle, FileText, Users, Building2 } from "lucide-react";
import { motion } from "framer-motion";

interface ComplianceProps {
  leyKarin?: { denunciasActivas: number; estado: 'ok' | 'warning' | 'danger' };
  cphs?: { cursosVencidos: number; actasFaltantes: number; estado: 'ok' | 'warning' | 'danger' };
  libroAuxiliar?: { generado: boolean; estado: 'ok' | 'danger' };
  registroContratistas?: { actualizado: boolean; estado: 'ok' | 'danger' };
}

export function ComplianceScoreWidget({
  leyKarin = { denunciasActivas: 0, estado: 'ok' },
  cphs = { cursosVencidos: 0, actasFaltantes: 0, estado: 'ok' },
  libroAuxiliar = { generado: true, estado: 'ok' },
  registroContratistas = { actualizado: true, estado: 'ok' }
}: ComplianceProps) {
  
  // Calcular score basado en los 4 pilares
  let complianceScore = 100;
  if (leyKarin.estado === 'danger') complianceScore -= 20;
  if (leyKarin.estado === 'warning') complianceScore -= 10;
  if (cphs.estado === 'danger') complianceScore -= 15;
  if (cphs.estado === 'warning') complianceScore -= 5;
  if (libroAuxiliar.estado === 'danger') complianceScore -= 10;
  if (registroContratistas.estado === 'danger') complianceScore -= 10;

  const getScoreColor = () => {
    if (complianceScore >= 90) return "text-[var(--status-success)] stroke-[var(--status-success)]";
    if (complianceScore >= 70) return "text-[var(--status-warning)] stroke-[var(--status-warning)]";
    return "text-[var(--status-error)] stroke-[var(--status-error)]";
  };

  const getScoreBg = () => {
    if (complianceScore >= 90) return "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]";
    if (complianceScore >= 70) return "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]";
    return "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]";
  };

  const getStatusIcon = (estado: string) => {
    if (estado === 'ok') return <CheckCircle2 size={14} className="text-[var(--status-success)]" />;
    if (estado === 'warning') return <AlertTriangle size={14} className="text-[var(--status-warning)]" />;
    return <ShieldAlert size={14} className="text-[var(--status-error)]" />;
  };

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (complianceScore / 100) * circumference;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className={`border rounded-2xl p-5 flex flex-col justify-between h-full ${getScoreBg()}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <PieChart className={getScoreColor().split(' ')[0]} size={18} />
          <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
            Score Legal & Compliance
          </h3>
        </div>
      </div>

      <div className="flex items-center gap-4 py-2">
        <div className="relative">
          <svg className="w-20 h-20 transform -rotate-90">
            <circle cx="40" cy="40" r={radius} stroke="currentColor" strokeWidth="6" fill="transparent" className="text-[color-mix(in_srgb,var(--ink)_5%,transparent)]" />
            <motion.circle
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              transition={{ duration: 1.5, ease: "easeOut" }}
              cx="40" cy="40" r={radius} stroke="currentColor" strokeWidth="6" fill="transparent"
              strokeDasharray={circumference} className={getScoreColor().split(' ')[1]} strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-xl font-black ${getScoreColor().split(' ')[0]}`}>{complianceScore}%</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-2">
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-1.5 rounded border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <ShieldAlert size={12} className="text-[var(--text-muted)]" />
              <span className="text-[10px] text-[var(--text-primary)] font-medium">Ley Karin</span>
            </div>
            {getStatusIcon(leyKarin.estado)}
          </div>
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-1.5 rounded border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <Users size={12} className="text-[var(--text-muted)]" />
              <span className="text-[10px] text-[var(--text-primary)] font-medium">CPHS</span>
            </div>
            {getStatusIcon(cphs.estado)}
          </div>
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-1.5 rounded border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <FileText size={12} className="text-[var(--text-muted)]" />
              <span className="text-[10px] text-[var(--text-primary)] font-medium">Libro Auxiliar</span>
            </div>
            {getStatusIcon(libroAuxiliar.estado)}
          </div>
          <div className="flex items-center justify-between bg-[var(--bg-elevated)] p-1.5 rounded border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <Building2 size={12} className="text-[var(--text-muted)]" />
              <span className="text-[10px] text-[var(--text-primary)] font-medium">Contratistas</span>
            </div>
            {getStatusIcon(registroContratistas.estado)}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
