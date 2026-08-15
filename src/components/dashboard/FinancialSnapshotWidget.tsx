"use client";

import { DollarSign, TrendingDown, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

export function FinancialSnapshotWidget() {
  const metrics = {
    cxc: 145000000, // Cuentas por Cobrar
    cxp: 85000000,  // Cuentas por Pagar
    flujo: 60000000, // Flujo Proyectado
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(val);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 col-span-1 md:col-span-2 lg:col-span-3 flex flex-col justify-between"
    >
      <div className="flex items-center gap-2 mb-6">
        <DollarSign className="text-emerald-500" size={18} />
        <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
          Snapshot Financiero del Mes
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex flex-col gap-2 relative overflow-hidden group">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 group-hover:scale-110 transition-transform">
            <TrendingUp size={60} className="text-emerald-500" />
          </div>
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider z-10">Cuentas por Cobrar</span>
          <span className="text-2xl lg:text-3xl font-black text-emerald-900 dark:text-emerald-50 z-10">{formatCurrency(metrics.cxc)}</span>
        </div>

        <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-xl flex flex-col gap-2 relative overflow-hidden group">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 group-hover:scale-110 transition-transform">
            <TrendingDown size={60} className="text-rose-500" />
          </div>
          <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider z-10">Cuentas por Pagar</span>
          <span className="text-2xl lg:text-3xl font-black text-rose-900 dark:text-rose-50 z-10">{formatCurrency(metrics.cxp)}</span>
        </div>

        <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl flex flex-col gap-2 relative overflow-hidden group">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 group-hover:scale-110 transition-transform">
            <DollarSign size={60} className="text-blue-500" />
          </div>
          <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider z-10">Flujo Proyectado</span>
          <span className="text-2xl lg:text-3xl font-black text-blue-900 dark:text-blue-50 z-10">{formatCurrency(metrics.flujo)}</span>
        </div>
      </div>
    </motion.div>
  );
}
