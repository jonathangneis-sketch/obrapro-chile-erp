import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface KPICardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon?: React.ReactNode;
  status?: "neutral" | "success" | "warning" | "error";
  description?: string;
}

export function KPIGlassCard({ title, value, unit, icon, status = "neutral", description }: KPICardProps) {
  const statusColors = {
    neutral: "border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 bg-white/50 dark:bg-white/5 shadow-sm",
    success: "border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.15)]",
    warning: "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/5 shadow-[0_0_15px_rgba(245,158,11,0.15)]",
    error: "border-red-500/30 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/5 shadow-[0_0_15px_rgba(239,68,68,0.15)]",
  };

  return (
    <div className={cn("relative p-5 rounded-[2rem] backdrop-blur-xl border transition-all duration-300 hover:scale-[1.02]", statusColors[status])}>
      <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent dark:from-white/5 dark:to-transparent rounded-[2rem] pointer-events-none" />
      <div className="relative flex items-center gap-3 mb-3">
        {icon && <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-white/10 shadow-inner">{icon}</div>}
        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">{title}</h4>
      </div>
      <div className="relative flex items-baseline gap-2">
        <span className="text-3xl font-black tabular-nums tracking-tighter">{value}</span>
        {unit && <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{unit}</span>}
      </div>
      {description && <p className="relative text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-2">{description}</p>}
    </div>
  );
}

interface KPIDashboardHeaderProps {
  title: string;
  kpis: KPICardProps[];
  children: React.ReactNode;
}

export function KPIDashboardHeader({ title, kpis, children }: KPIDashboardHeaderProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-sm md:text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_10px_rgba(59,130,246,0.5)]" />
          {title}
        </h3>
      </div>
      
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {kpis.map((kpi, idx) => (
          <KPIGlassCard key={idx} {...kpi} />
        ))}
      </div>

      {/* Collapsible Content Area */}
      <div className="bg-white/60 dark:bg-slate-900/40 backdrop-blur-2xl border border-slate-200 dark:border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl relative">
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-white/20 to-transparent dark:from-white/5 dark:to-transparent" />
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative w-full flex items-center justify-between p-6 md:p-8 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group"
        >
          <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest group-hover:text-blue-500 transition-colors">
            {isOpen ? "Colapsar Motor de Cálculo" : "Expandir Motor de Cálculo"}
          </span>
          <div className="p-2 rounded-full bg-slate-100 dark:bg-white/5 group-hover:bg-blue-500/10 transition-colors">
            {isOpen ? <ChevronUp size={16} className="text-slate-500 group-hover:text-blue-500" /> : <ChevronDown size={16} className="text-slate-500 group-hover:text-blue-500" />}
          </div>
        </button>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="overflow-hidden relative"
            >
              <div className="p-6 md:p-8 border-t border-slate-200 dark:border-white/10 bg-white/40 dark:bg-black/20 backdrop-blur-md">
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
