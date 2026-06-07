"use client";

import { useState, useMemo } from "react";
import { 
  Droplets, 
  Save, 
  Info, 
  AlertCircle, 
  CheckCircle2, 
  History,
  Calculator,
  ChevronLeft,
  FileDown,
  Trash2,
  ShieldCheck,
  Activity,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { calcularRIDDA, CalculationResult } from "@/lib/calculos";
import { cn } from "@/lib/utils";
import { LogicQMPExcepciones, QI_ARTEFACTOS } from "@/lib/engines/logic-qmp-excepciones";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";

export default function RiddaCalculatorPage() {
  const [ueh, setUeh] = useState<string>("");
  const [tipoTramo, setTipoTramo] = useState<'horizontal' | 'vertical'>('horizontal');
  const [history, setHistory] = useState<(CalculationResult & { date: string })[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem("ridda_calc_history");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const result = useMemo(() => {
    const val = parseInt(ueh);
    if (isNaN(val) || val <= 0) return null;
    return calcularRIDDA(val, tipoTramo);
  }, [ueh, tipoTramo]);

  // NCh2485 Art.5.2.1 — referencia QMP para UEH ingresado
  // Aproxima los artefactos típicos basados en UEH: WC(3 UEH) + Ducha(2 UEH) + Lavamanos(1 UEH)
  const qmpExcepcion = useMemo(() => {
    const uehVal = parseInt(ueh);
    if (isNaN(uehVal) || uehVal <= 0) return null;
    // Aproximación normativa: 1 UEH ≈ 0.1 L/s ≈ 6 L/min → construir artefactos representativos
    const wc = Math.max(0, Math.floor(uehVal / 3));
    const ducha = Math.max(0, Math.floor((uehVal % 3) / 2));
    const lm = (uehVal % 3) % 2;
    const artefactos = [
      ...(wc   > 0 ? [{ id: "wc",         cantidad: wc   }] : []),
      ...(ducha > 0 ? [{ id: "ducha",      cantidad: ducha }] : []),
      ...(lm   > 0 ? [{ id: "lavamanos",  cantidad: lm   }] : []),
    ];
    if (artefactos.length === 0) return null;
    return LogicQMPExcepciones.calcularQMP(artefactos);
  }, [ueh]);

  const saveCalculation = () => {
    if (!result) return;
    const newHistory = [{ ...result, date: new Date().toLocaleString() }, ...history];
    setHistory(newHistory);
    localStorage.setItem("ridda_calc_history", JSON.stringify(newHistory));
  };

  const clearHistory = () => {
    if (confirm('¿Limpiar historial de cálculos?')) {
      setHistory([]);
      localStorage.removeItem("ridda_calc_history");
    }
  };

  const clearForm = () => {
    setUeh("");
    setTipoTramo("horizontal");
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-transparent to-indigo-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link href="/dashboard/herramientas" className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-white/50 hover:bg-white border border-blue-200/50 hover:border-blue-500/50 rounded-xl text-slate-500 hover:text-blue-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm">
              <ChevronLeft size={14} /> Volver
            </Link>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shadow-lg shadow-blue-500/10">
                  <Droplets size={18} className="text-blue-500" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-blue-600/70 uppercase tracking-[0.3em]">DS N°50 RIDAA — Reglamento Instalaciones Domiciliarias Agua Potable y Alcantarillado</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    <span className="text-[9px] text-blue-600/70 font-semibold">Cálculo Aislado</span>
                  </div>
                </div>
              </div>
              <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                Calculadora RIDAA
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Dimensionamiento de Alcantarillado Domiciliario
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={() => exportarMemoriaPDF("Calculo-RIDDA-ObraPro")}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 bg-gradient-to-r from-blue-600 to-blue-500 text-white"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              onClick={clearForm}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 bg-white hover:bg-red-50 text-xs font-bold transition-all hover:scale-[1.02]"
            >
              <Trash2 size={14} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Integridad Hidráulica", value: "Nominal", icon: ShieldCheck, color: "text-emerald-500" },
          { label: "Motor RIDDA", value: "Activo", icon: Activity, color: "text-[#2D6BE4]" },
          { label: "Norma Aplicable", value: "RIDDA 2024", icon: Calculator, color: "text-[#FF6B2B]" },
          { label: "Total Cálculos", value: `${history.length}`, icon: History, color: "text-slate-500" },
        ].map((kpi, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center gap-4">
            <div className={cn("p-2.5 bg-slate-50 border border-slate-100 rounded-lg", kpi.color)}>
              <kpi.icon size={18} />
            </div>
            <div>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{kpi.label}</p>
              <p className="text-sm font-black text-slate-800">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* FORMULARIO PRINCIPAL */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide mb-6 flex items-center gap-2">
              <Calculator size={14} className="text-[#2D6BE4]" /> Parámetros de Entrada
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Carga Hidráulica (UEH)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    placeholder="Ej: 12"
                    value={ueh}
                    onChange={(e) => setUeh(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 text-lg font-black text-slate-800 focus:border-[#2D6BE4] focus:ring-1 focus:ring-[#2D6BE4]/20 outline-none transition-all pr-16"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase tracking-widest">UEH</div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipo de Configuración</label>
                <div className="flex p-1 bg-slate-50 rounded-xl border border-slate-200">
                  <button 
                    onClick={() => setTipoTramo('horizontal')}
                    className={cn(
                      "flex-1 rounded-lg py-3.5 text-[10px] font-black uppercase tracking-widest transition-all",
                      tipoTramo === 'horizontal' ? 'bg-[#2D6BE4] text-white shadow-md' : 'text-slate-500 hover:text-slate-800'
                    )}
                  >
                    Horizontal
                  </button>
                  <button 
                    onClick={() => setTipoTramo('vertical')}
                    className={cn(
                      "flex-1 rounded-lg py-3.5 text-[10px] font-black uppercase tracking-widest transition-all",
                      tipoTramo === 'vertical' ? 'bg-[#2D6BE4] text-white shadow-md' : 'text-slate-500 hover:text-slate-800'
                    )}
                  >
                    Vertical
                  </button>
                </div>
              </div>
            </div>

            {/* RESULTADO */}
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div 
                  key="result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="mt-8 bg-slate-50 border border-slate-200 rounded-xl p-8 flex flex-col md:flex-row items-center justify-between gap-8"
                >
                  <div className="space-y-4 flex-1">
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 bg-[#2D6BE4] text-white rounded-lg text-[10px] font-black uppercase tracking-widest">
                        Resultado
                      </span>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Diámetro sugerido</span>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="text-5xl font-black text-slate-900 tracking-tighter">{result.diametroSugerido}</span>
                      <span className="text-2xl font-black text-[#2D6BE4] tracking-tighter">mm</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Pendiente Mínima</p>
                        <p className="text-sm font-black text-slate-800">{result.pendienteMinima}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Estado Normativo</p>
                        <p className="text-sm font-black text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 size={14} /> CUMPLE
                        </p>
                      </div>
                    </div>
                    {qmpExcepcion && (
                      <div className="mt-4 pt-4 border-t border-slate-200">
                        <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold mb-1">NCh2485 Art.5.2.1 — QMP Referencia</p>
                        <p className="text-xs font-bold text-[#2D6BE4]">{qmpExcepcion.qmpLmin.toFixed(2)} L/min</p>
                        <p className="text-[9px] text-slate-400 mt-0.5">{qmpExcepcion.descripcionRegla}</p>
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={saveCalculation}
                    className="p-6 bg-[#2D6BE4] text-white rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all"
                  >
                    <Save size={28} />
                  </button>
                </motion.div>
              ) : (
                <div className="mt-8 py-16 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Ingrese un valor de UEH para obtener el cálculo</p>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* PLANILLA TÉCNICA */}
          {result && (
            <PlanillaTecnica
              titulo="Cálculo RIDDA"
              especialidad="sanitario"
              normativa="RIDDA 2024"
              proyectista="ObraPro Chile"
            >
              <TablaResultados
                titulo="Resultados de Validación"
                resultados={[
                  {
                    descripcion: "Diámetro de Tubería",
                    valorCalculado: `${result.diametroSugerido}`,
                    unidad: "mm",
                    limiteNormativo: "Según tabla RIDDA",
                    cumple: true,
                    normativa: "Art. 89 RIDDA"
                  },
                  {
                    descripcion: "Pendiente Mínima",
                    valorCalculado: result.pendienteMinima,
                    unidad: "%",
                    limiteNormativo: "Según tabla RIDDA",
                    cumple: true,
                    normativa: "Art. 89 RIDDA"
                  },
                ]}
              />
            </PlanillaTecnica>
          )}

          {/* INFO NORMATIVA */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex items-start gap-4">
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg text-[#2D6BE4] shrink-0">
              <Info size={20} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">Criterio Normativo Art. 89 RIDDA</h4>
              <p className="text-slate-500 text-xs font-medium leading-relaxed">
                Toda canalización sanitaria domiciliaria debe dimensionarse para garantizar una velocidad de escurrimiento entre <span className="text-slate-800 font-black">0,6 y 3,0 m/s</span>. Las UEH se basan en el uso simultáneo probable de los artefactos instalados.
              </p>
            </div>
          </div>
        </div>

        {/* HISTORIAL LATERAL */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-[600px] shadow-sm">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h3 className="text-[11px] font-black text-slate-800 flex items-center gap-3 uppercase tracking-widest">
                <History size={16} className="text-[#2D6BE4]" />
                Historial
              </h3>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-[#2D6BE4]/10 text-[#2D6BE4] rounded-md text-[9px] font-black uppercase">{history.length} registros</span>
                {history.length > 0 && (
                  <button onClick={clearHistory} className="text-red-400 hover:text-red-600 transition-colors" title="Limpiar historial">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-8 opacity-40">
                  <AlertCircle size={36} className="mb-4 text-slate-300" />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sin cálculos registrados</p>
                </div>
              ) : (
                history.map((h, i) => (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={i} 
                    className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center hover:border-[#2D6BE4]/30 transition-all"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-[#2D6BE4] uppercase tracking-widest">{h.uehTotal} UEH</span>
                      </div>
                      <h4 className="text-lg font-black text-slate-800 tracking-tighter">{h.diametroSugerido}mm</h4>
                      <p className="text-[9px] text-slate-400 font-bold">{h.date}</p>
                    </div>
                    <div className="p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-500">
                      <CheckCircle2 size={16} />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
