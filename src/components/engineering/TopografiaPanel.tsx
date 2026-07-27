"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Compass, Beaker, ArrowRight, Save, Mountain, TrendingDown } from "lucide-react";

export default function TopografiaPanel() {
  const [corte, setCorte] = useState(1500); // m3
  const [terraplen, setTerraplen] = useState(800); // m3
  const [isInjecting, setIsInjecting] = useState(false);

  const handleInject = () => {
    setIsInjecting(true);
    // Simula inyección a la WEDGE API
    setTimeout(() => setIsInjecting(false), 2000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden flex flex-col h-full"
    >
      {/* HEADER */}
      <div className="bg-[var(--bg-elevated)] p-6 border-b border-[var(--border-subtle)] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-transparent pointer-events-none" />
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center border border-blue-500/20 shadow-inner">
            <Compass size={24} strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[var(--text-primary)] tracking-tight">Levantamiento Topográfico</h2>
            <p className="text-[12px] text-[var(--text-secondary)]">Sincronización de Superficies (Corte y Terraplén)</p>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="flex-1 p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-[var(--bg-base)]">
        
        {/* PARÁMETROS DE TOPOGRAFÍA */}
        <div className="space-y-5">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2">
            Volúmenes Extraídos
          </h3>
          
          <div className="space-y-4">
             <div>
               <label className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                 <Mountain size={14} className="text-rose-500" />
                 Volumen de Corte (Desmonte)
               </label>
               <div className="relative">
                 <input 
                   type="number" 
                   value={corte} 
                   onChange={e => setCorte(Number(e.target.value))} 
                   className="w-full bg-[var(--bg-elevated)] border border-rose-500/20 rounded-lg pl-3 pr-10 py-2.5 text-[14px] font-bold text-[var(--text-primary)] focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500/50 focus:outline-none transition-all shadow-inner" 
                 />
                 <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[var(--text-muted)]">m³</span>
               </div>
             </div>
             
             <div>
               <label className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                 <TrendingDown size={14} className="text-emerald-500" />
                 Volumen de Terraplén (Relleno)
               </label>
               <div className="relative">
                 <input 
                   type="number" 
                   value={terraplen} 
                   onChange={e => setTerraplen(Number(e.target.value))} 
                   className="w-full bg-[var(--bg-elevated)] border border-emerald-500/20 rounded-lg pl-3 pr-10 py-2.5 text-[14px] font-bold text-[var(--text-primary)] focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500/50 focus:outline-none transition-all shadow-inner" 
                 />
                 <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[var(--text-muted)]">m³</span>
               </div>
             </div>
          </div>
        </div>

        {/* IMPACTO WEDGE */}
        <div className="space-y-5 bg-[var(--bg-elevated)]/50 p-5 rounded-xl border border-[var(--border-subtle)]">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2 flex items-center gap-2">
            <Beaker size={14} /> Impacto WEDGE (APUs)
          </h3>
          
          <div className="space-y-4">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center bg-[var(--bg-base)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                <span className="text-[12px] font-medium text-[var(--text-secondary)]">Inyección a Excavación:</span>
                <span className="text-[13px] font-black text-rose-500">{corte.toLocaleString()} m³</span>
              </div>
              <div className="flex justify-between items-center bg-[var(--bg-base)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                <span className="text-[12px] font-medium text-[var(--text-secondary)]">Inyección a Relleno Compactado:</span>
                <span className="text-[13px] font-black text-emerald-500">{terraplen.toLocaleString()} m³</span>
              </div>
            </div>

            <div className="text-[11px] font-medium text-[var(--text-secondary)] leading-relaxed">
              La sincronización reemplazará la <strong>Cantidad Global</strong> de las partidas vinculadas en el Presupuesto. Esto actualizará el Costo Total y recalculará la duración de la actividad en la Carta Gantt.
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="bg-[var(--bg-surface)] p-5 border-t border-[var(--border-subtle)] flex items-center justify-between mt-auto">
        <span className="text-[11px] font-mono text-[var(--text-muted)]">Modelo Civil3D: V2.4_Final</span>
        <button 
          onClick={handleInject}
          disabled={isInjecting}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md hover:shadow-lg disabled:opacity-70 disabled:cursor-wait"
        >
          {isInjecting ? "Inyectando Volúmenes..." : "Inyectar a APUs"}
          {!isInjecting && <ArrowRight size={14} strokeWidth={3} />}
        </button>
      </div>
    </motion.div>
  );
}
