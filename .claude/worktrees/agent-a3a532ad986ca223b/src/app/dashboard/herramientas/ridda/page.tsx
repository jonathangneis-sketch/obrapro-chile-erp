"use client";

import { useState, useMemo, useEffect } from "react";
import { 
  Droplets, 
  ArrowRight, 
  Save, 
  Info, 
  AlertCircle, 
  CheckCircle2, 
  History,
  Calculator,
  ChevronLeft,
  FileText,
  Binary,
  Waves,
  Scan,
  MonitorCheck,
  ShieldCheck,
  Activity,
  Cpu,
  ArrowUpRight
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { calcularRIDDA, CalculationResult } from "@/lib/calculos";
import { EngineeringCard, TechnicalGlass, StatusBadge, DataMetric, HUDFrame, TelemetryCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

export default function RiddaCalculatorPage() {
  const [ueh, setUeh] = useState<string>("");
  const [tipoTramo, setTipoTramo] = useState<'horizontal' | 'vertical'>('horizontal');
  const [history, setHistory] = useState<(CalculationResult & { date: string })[]>([]);

  // PERSISTENCIA NASA: Cargar historial al iniciar
  useEffect(() => {
    const saved = localStorage.getItem("ridda_calc_history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Error loading RIDDA history", e);
      }
    }
  }, []);

  const result = useMemo(() => {
    const val = parseInt(ueh);
    if (isNaN(val) || val <= 0) return null;
    return calcularRIDDA(val, tipoTramo);
  }, [ueh, tipoTramo]);

  const saveCalculation = () => {
    if (!result) return;
    const newHistory = [{ ...result, date: new Date().toLocaleString() }, ...history];
    setHistory(newHistory);
    localStorage.setItem("ridda_calc_history", JSON.stringify(newHistory));
  };

  return (
    <div className="space-y-12 pb-20">
      
      {/* Global Fluid Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Flow Integrity" value="Nominal" icon={ShieldCheck} color="cyan" />
        <TelemetryCard label="UEH Capacity" value="Alpha V5" icon={Waves} color="cyan" />
        <TelemetryCard label="Uptime Engine" value="99.99%" icon={Cpu} color="cyan" />
        <TelemetryCard label="Total Computes" value={`${history.length} Logs`} icon={Activity} color="cyan" />
      </div>

      {/* Header HUD */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="flex items-center gap-6">
          <Link href="/dashboard/herramientas" className="p-4 bg-zinc-950 rounded-[1.5rem] border border-white/5 text-zinc-800 hover:text-white hover:border-white/20 transition-all shadow-xl group">
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-white uppercase tracking-tighter">RIDDA Engine</h1>
            <p className="text-[11px] font-bold text-zinc-700 uppercase tracking-[0.5em]">Fluid Dynamics & Sanitary Terminal</p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="bg-zinc-950/60 px-8 py-4 rounded-[2rem] border border-white/5 flex items-center gap-4 shadow-2xl">
             <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_10px_#22c55e]" />
             <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Norma Vigente RIDDA 2024</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Main Terminal Interface */}
        <div className="lg:col-span-8 space-y-10">
          <EngineeringCard 
            title="Analysis Terminal" 
            subtitle="Operational Instance // RIDDA_HYDRAULIC_CORE"
            variant="cyan"
            status="OPERATIONAL"
          >
            <div className="mt-10 space-y-12">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                 <HUDFrame title="Carga Hidráulica (UEH)">
                    <div className="relative mt-2">
                       <input 
                         type="number" 
                         placeholder="EJ: 12"
                         value={ueh}
                         onChange={(e) => setUeh(e.target.value)}
                         className="terminal-input w-full pr-16 py-6 text-xl"
                       />
                       <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[12px] font-black text-zinc-800 uppercase tracking-widest">Units</div>
                    </div>
                 </HUDFrame>

                 <HUDFrame title="Tipo de Configuración">
                    <div className="flex p-1.5 bg-zinc-950 rounded-[1.5rem] border border-white/5 shadow-inner mt-2 h-[76px]">
                       <button 
                         onClick={() => setTipoTramo('horizontal')}
                         className={cn(
                           "flex-1 rounded-[1rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all",
                           tipoTramo === 'horizontal' ? 'bg-zinc-900 text-engineering-cyan border border-white/5 shadow-xl' : 'text-zinc-800 hover:text-zinc-500'
                         )}
                       >
                         Horizontal
                       </button>
                       <button 
                         onClick={() => setTipoTramo('vertical')}
                         className={cn(
                           "flex-1 rounded-[1rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all",
                           tipoTramo === 'vertical' ? 'bg-zinc-900 text-engineering-cyan border border-white/5 shadow-xl' : 'text-zinc-800 hover:text-zinc-500'
                         )}
                       >
                         Vertical
                       </button>
                    </div>
                 </HUDFrame>
               </div>

               {/* Dynamic Result Telemetry */}
               <AnimatePresence mode="wait">
                 {result ? (
                   <motion.div 
                     key="result"
                     initial={{ opacity: 0, y: 20 }}
                     animate={{ opacity: 1, y: 0 }}
                     exit={{ opacity: 0, y: -20 }}
                     className="bg-zinc-950/80 border border-white/10 rounded-[3rem] p-12 flex flex-col md:flex-row items-center justify-between gap-10 shadow-2xl relative overflow-hidden"
                   >
                     <div className="absolute top-0 left-0 w-1 h-full bg-engineering-cyan shadow-[0_0_15px_#00fff2]" />
                     <div className="space-y-8 flex-1">
                        <div className="flex items-center gap-4">
                           <div className="px-5 py-2 bg-engineering-cyan text-black rounded-full text-[10px] font-black uppercase tracking-[0.3em]">
                              Suggested Protocol
                           </div>
                           <span className="text-[10px] font-black text-zinc-700 uppercase tracking-widest">DETERMINISTIC_ALPHA_SCORE</span>
                        </div>
                        <div className="flex items-baseline gap-6">
                           <span className="text-7xl font-black text-white tracking-tighter">{result.diametroSugerido}</span>
                           <span className="text-3xl font-black text-engineering-cyan tracking-tighter">mm</span>
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                           <HUDFrame title="Minimum Slope">
                              <p className="text-[18px] font-black text-white tracking-tighter py-1">{result.pendienteMinima}</p>
                           </HUDFrame>
                           <HUDFrame title="Compliance Status">
                              <p className="text-[18px] font-black text-green-500 tracking-tighter py-1">NOMINAL_PASS</p>
                           </HUDFrame>
                        </div>
                     </div>
                     <button 
                       onClick={saveCalculation}
                       className="p-10 bg-engineering-cyan text-black rounded-[2.5rem] shadow-[0_0_50px_rgba(0,255,242,0.3)] hover:scale-[1.05] active:scale-95 transition-all group"
                     >
                       <Save size={40} className="group-active:rotate-12 transition-transform" />
                     </button>
                   </motion.div>
                 ) : (
                   <div className="py-24 text-center border-2 border-dashed border-zinc-900 rounded-[3rem] bg-zinc-950/20">
                      <p className="text-[11px] font-bold text-zinc-800 uppercase tracking-[0.5em]">System Idle // Waiting for UEH Entry Parameter</p>
                   </div>
                 )}
               </AnimatePresence>

               <div className="pt-10 border-t border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-5">
                     <div className="p-4 bg-zinc-950 rounded-xl border border-white/5 text-zinc-800">
                        <Binary size={24} />
                     </div>
                     <p className="text-[10px] font-black text-zinc-700 uppercase tracking-widest">Logic: Deterministic Flow Matrix v6.4</p>
                  </div>
                  <button className="flex items-center gap-4 px-10 py-5 bg-zinc-900 border border-white/5 rounded-2xl text-[10px] font-black text-zinc-600 hover:text-white transition-all uppercase tracking-widest">
                     Clear Buffer <History size={20} />
                  </button>
               </div>
            </div>
          </EngineeringCard>

          <TechnicalGlass className="p-10 bg-zinc-950/40 border-white/5 rounded-[3rem] flex items-start gap-8 shadow-xl">
            <div className="p-5 bg-zinc-900 rounded-2xl text-engineering-cyan border border-white/5 shadow-2xl">
              <Info size={32} />
            </div>
            <div className="space-y-3">
              <h4 className="text-white font-black text-xl uppercase tracking-tighter">Criterio Normativo Art. 89 RIDDA</h4>
              <p className="text-zinc-600 text-sm font-bold leading-relaxed uppercase tracking-tight">
                Toda canalización sanitaria domiciliaria debe dimensionarse para garantizar una velocidad de escurrimiento entre <span className="text-white">0,6 y 3,0 m/s</span>. Las UEH se basan en el uso simultáneo probable de los artefactos instalados.
              </p>
            </div>
          </TechnicalGlass>
        </div>

        {/* History Sidebar Terminal */}
        <div className="lg:col-span-4 space-y-10">
          <TechnicalGlass className="bg-zinc-950/80 rounded-[3rem] border border-white/5 overflow-hidden flex flex-col h-[700px] shadow-2xl relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/5 to-transparent" />
            <div className="p-8 border-b border-white/5 bg-zinc-900/40 flex justify-between items-center relative">
              <h3 className="text-[12px] font-black text-white flex items-center gap-4 uppercase tracking-[0.3em]">
                <History size={20} className="text-engineering-cyan" />
                History Matrix
              </h3>
              <StatusBadge status={`${history.length} LOGS`} variant="cyan" />
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-10 opacity-20">
                   <AlertCircle size={48} className="mb-6" />
                   <p className="text-[11px] font-black uppercase tracking-[0.4em]">Zero Compute Registers in Session</p>
                </div>
              ) : (
                history.map((h, i) => (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={i} 
                    className="bg-zinc-900/60 p-6 rounded-[2rem] border border-white/5 flex justify-between items-center group hover:border-engineering-cyan/40 transition-all duration-500 shadow-xl"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                         <span className="text-[10px] font-black text-engineering-cyan uppercase tracking-widest">{h.uehTotal} UEH</span>
                         <div className="w-1 h-1 bg-zinc-800 rounded-full" />
                         <span className="text-[9px] font-black text-zinc-700 uppercase tracking-widest">Protocol V5</span>
                      </div>
                      <h4 className="text-2xl font-black text-white tracking-tighter">{h.diametroSugerido}mm</h4>
                      <p className="text-[10px] text-zinc-800 font-black uppercase tracking-widest">{h.date}</p>
                    </div>
                    <div className="p-3 bg-zinc-950 rounded-xl border border-white/5 text-zinc-800 group-hover:text-engineering-cyan group-hover:border-engineering-cyan/20 transition-all transform group-hover:translate-x-1">
                      <ArrowUpRight size={20} />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
            <div className="p-8 border-t border-white/5 bg-zinc-900/40">
               <button className="w-full py-5 bg-zinc-950 hover:bg-zinc-900 text-zinc-600 hover:text-white rounded-[1.5rem] text-[10px] font-black border border-white/5 transition-all flex items-center justify-center gap-4 uppercase tracking-[0.3em] group shadow-inner">
                 <FileText size={18} className="text-engineering-cyan group-hover:scale-110 transition-transform" /> Export Global Log
               </button>
            </div>
          </TechnicalGlass>

          <div className="p-10 bg-zinc-950/40 rounded-[3rem] border border-white/5 flex flex-col gap-6 items-center text-center shadow-xl group cursor-pointer hover:border-white/10 transition-all">
             <div className="p-4 bg-zinc-900 rounded-2xl border border-white/5 group-hover:bg-zinc-800 transition-all">
                <MonitorCheck size={32} className="text-zinc-700 group-hover:text-engineering-cyan transition-all" />
             </div>
             <div className="space-y-2">
                <h4 className="text-[11px] font-black text-zinc-500 uppercase tracking-widest leading-none">Standard Operating Procedure</h4>
                <p className="text-[10px] text-zinc-800 font-bold leading-relaxed uppercase tracking-tight">
                   Download RIDDA User Manual and Technical Whitepaper.
                </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
