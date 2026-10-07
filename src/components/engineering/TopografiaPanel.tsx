"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Compass, Beaker, ArrowRight, Mountain, TrendingDown } from "lucide-react";

export default function TopografiaPanel() {
  const [corte, setCorte] = useState(1500); // m3
  const [terraplen, setTerraplen] = useState(800); // m3

  // Balance de tierras: corte (lo que se saca) − terraplén (lo que se rellena).
  // > 0 → excedente que debe retirarse a botadero; < 0 → déficit de material
  // que debe importarse. Es el dato de movimiento de tierras que alimenta el
  // costo de transporte y las partidas de excavación/relleno.
  const balance = corte - terraplen;
  const excedente = balance >= 0;

  const handleCopiar = () => {
    const resumen = `Corte ${corte} m³ · Terraplén ${terraplen} m³ · Balance ${balance >= 0 ? "+" : ""}${balance} m³ (${excedente ? "excedente a botadero" : "déficit a importar"})`;
    void navigator.clipboard?.writeText(resumen).catch(() => {});
    toast.success("Balance de tierras copiado. Aplícalo en las partidas de movimiento de tierras.");
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden flex flex-col h-full"
    >
      {/* HEADER */}
      <div className="bg-[var(--bg-elevated)] p-4 @xl:p-6 border-b border-[var(--border-subtle)] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[color-mix(in_srgb,var(--status-info)_5%,transparent)] to-transparent pointer-events-none" />
        <div className="flex items-center gap-4 relative z-10 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center shrink-0 border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] shadow-inner">
            <Compass size={24} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[var(--text-primary)] tracking-tight">Levantamiento Topográfico</h2>
            <p className="text-[12px] text-[var(--text-secondary)]">Sincronización de Superficies (Corte y Terraplén)</p>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="flex-1 p-4 @xl:p-6 grid grid-cols-1 @3xl:grid-cols-2 gap-6 bg-[var(--bg-base)]">
        
        {/* PARÁMETROS DE TOPOGRAFÍA */}
        <div className="space-y-5">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2">
            Volúmenes Extraídos
          </h3>
          
          <div className="space-y-4">
             <div>
               <label className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                 <Mountain size={14} className="text-[var(--status-error)]" />
                 Volumen de Corte (Desmonte)
               </label>
               <div className="relative">
                 <input 
                   type="number" 
                   value={corte} 
                   onChange={e => setCorte(Number(e.target.value))} 
                   className="w-full bg-[var(--bg-elevated)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] rounded-lg pl-3 pr-10 py-2.5 text-[14px] font-bold text-[var(--text-primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-error)_30%,transparent)] focus:border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] focus:outline-none transition-all shadow-inner" 
                 />
                 <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[var(--text-muted)]">m³</span>
               </div>
             </div>
             
             <div>
               <label className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                 <TrendingDown size={14} className="text-[var(--status-success)]" />
                 Volumen de Terraplén (Relleno)
               </label>
               <div className="relative">
                 <input 
                   type="number" 
                   value={terraplen} 
                   onChange={e => setTerraplen(Number(e.target.value))} 
                   className="w-full bg-[var(--bg-elevated)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-lg pl-3 pr-10 py-2.5 text-[14px] font-bold text-[var(--text-primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-success)_30%,transparent)] focus:border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] focus:outline-none transition-all shadow-inner" 
                 />
                 <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[var(--text-muted)]">m³</span>
               </div>
             </div>
          </div>
        </div>

        {/* IMPACTO WEDGE */}
        <div className="space-y-5 min-w-0 bg-[var(--bg-elevated)]/50 p-4 @xl:p-5 rounded-xl border border-[var(--border-subtle)]">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2 flex items-center gap-2">
            <Beaker size={14} /> Impacto WEDGE (APUs)
          </h3>
          
          <div className="space-y-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap justify-between items-center gap-x-2 bg-[var(--bg-base)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                <span className="text-[12px] font-medium text-[var(--text-secondary)]">Inyección a Excavación:</span>
                <span className="text-[13px] font-black text-[var(--status-error)]">{corte.toLocaleString()} m³</span>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-x-2 bg-[var(--bg-base)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                <span className="text-[12px] font-medium text-[var(--text-secondary)]">Relleno Compactado:</span>
                <span className="text-[13px] font-black text-[var(--status-success)]">{terraplen.toLocaleString()} m³</span>
              </div>
              <div
                className="flex flex-wrap justify-between items-center gap-x-2 px-3 py-2 rounded-lg border"
                style={{
                  background: excedente ? "rgba(245,158,11,0.08)" : "rgba(59,130,246,0.08)",
                  borderColor: excedente ? "rgba(245,158,11,0.25)" : "rgba(59,130,246,0.25)",
                }}
              >
                <span className="text-[12px] font-bold text-[var(--text-primary)]">
                  Balance de tierras:
                </span>
                <span className="text-[13px] font-black" style={{ color: excedente ? "#f59e0b" : "#3b82f6" }}>
                  {balance >= 0 ? "+" : ""}
                  {balance.toLocaleString()} m³ {excedente ? "(botadero)" : "(importar)"}
                </span>
              </div>
            </div>

            <div className="text-[11px] font-medium text-[var(--text-secondary)] leading-relaxed">
              El balance de tierras determina el volumen a retirar a botadero o a
              importar, y alimenta el costo de transporte y las partidas de
              excavación / relleno del presupuesto.
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="bg-[var(--bg-surface)] p-4 @xl:p-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 mt-auto">
        <span className="text-[11px] font-mono text-[var(--text-muted)]">Movimiento de tierras · Corte / Terraplén</span>
        <button
          onClick={handleCopiar}
          className="bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] px-6 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md hover:shadow-lg"
        >
          Copiar balance
          <ArrowRight size={14} strokeWidth={3} />
        </button>
      </div>
    </motion.div>
  );
}
