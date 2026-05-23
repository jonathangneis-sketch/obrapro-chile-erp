"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  Droplets, 
  ChevronLeft, 
  Activity, 
  AlertTriangle,
  Plus,
  Trash2,
  Info
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// ── DOMAIN: BASE DE DATOS RIDDA (ARTEFACTOS Y UEH) ───────────────────────
const ARTEFACTOS_RIDDA = [
  { nombre: "WC (Inodoro)", ueh: 3 },
  { nombre: "Lavamanos", ueh: 1 },
  { nombre: "Ducha", ueh: 2 },
  { nombre: "Lavaplatos Domiciliario", ueh: 3 },
  { nombre: "Tina", ueh: 3 },
  { nombre: "Lavadero", ueh: 3 },
  { nombre: "Urinario", ueh: 3 },
] as const;

interface TramoSanitario {
  id: string;
  artefactoNombre: string;
  cantidad: number;
  longitudCm: number;
  uehUnitario: number;
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────
export default function ModuloSanitarioRIDDAPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [projectName, setProjectName] = useState<string>("PROYECTO DESCONOCIDO");
  const [tramos, setTramos] = useState<TramoSanitario[]>([]);

  // Load state from localStorage
  useEffect(() => {
    if (!projectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
        if (parsed.sanitario && Array.isArray(parsed.sanitario)) {
          setTramos(parsed.sanitario);
        }
      }
    } catch (err) {
      console.error("Error loading project data for sanitary module:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Save state to localStorage automatically
  const saveTramos = (newTramos: TramoSanitario[]) => {
    setTramos(newTramos);
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.sanitario = newTramos;
        localStorage.setItem(`project_data_${projectId}`, JSON.stringify(parsed));
      }
    } catch (err) {
      console.error("Error saving sanitary data:", err);
    }
  };

  // ── MOTOR DE CÁLCULO REACTIVO (useMemo) ─────────────────────────────────
  const calculosGlobales = useMemo(() => {
    const totalUEH = tramos.reduce((sum, tramo) => sum + (tramo.cantidad * tramo.uehUnitario), 0);
    const longitudTotalCm = tramos.reduce((sum, tramo) => sum + tramo.longitudCm, 0);
    
    // Fórmula estricta RIDDA para QMP (L/min)
    const qmpLmin = totalUEH > 0 ? 1.7391 * Math.pow(totalUEH, 0.6891) : 0;

    // Auditoría de Arranque (Diámetro Sugerido)
    let diametroMm = 0;
    let diametroPulg = "";
    let alertaNivel: "normal" | "advertencia" | "critica" = "normal";

    if (qmpLmin > 0 && qmpLmin <= 30) {
      diametroMm = 13;
      diametroPulg = "1/2\"";
      alertaNivel = "normal";
    } else if (qmpLmin > 30 && qmpLmin <= 50) {
      diametroMm = 19;
      diametroPulg = "3/4\"";
      alertaNivel = "advertencia";
    } else if (qmpLmin > 50) {
      diametroMm = 25;
      diametroPulg = "1\"";
      alertaNivel = "critica";
    }

    return { totalUEH, qmpLmin, diametroMm, diametroPulg, alertaNivel, longitudTotalCm };
  }, [tramos]);

  // Handlers
  const addTramo = () => {
    const newId = `t_san_${Math.random().toString(36).substring(2, 9)}`;
    const nuevoTramo: TramoSanitario = {
      id: newId,
      artefactoNombre: ARTEFACTOS_RIDDA[0].nombre,
      uehUnitario: ARTEFACTOS_RIDDA[0].ueh,
      cantidad: 1,
      longitudCm: 100, // 1 metro default in cm
    };
    saveTramos([...tramos, nuevoTramo]);
  };

  const updateTramo = (id: string, field: keyof TramoSanitario, value: any) => {
    const updated = tramos.map(t => {
      if (t.id === id) {
        const next = { ...t, [field]: value };
        // Si cambia el artefacto, actualiza los UEH unitarios automáticamente
        if (field === "artefactoNombre") {
          const dict = ARTEFACTOS_RIDDA.find(a => a.nombre === value);
          if (dict) next.uehUnitario = dict.ueh;
        }
        return next;
      }
      return t;
    });
    saveTramos(updated);
  };

  const removeTramo = (id: string) => {
    saveTramos(tramos.filter(t => t.id !== id));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-blue-500" size={24} />
        Inicializando Motor Hidráulico RIDDA...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 p-6 md:p-10 pb-24">
      
      {/* ── HEADER HUD ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
            className="flex items-center gap-3 px-5 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
          >
            <ChevronLeft size={16} /> Volver al Proyecto
          </button>
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tighter flex items-center gap-3">
              <Droplets className="text-blue-500" size={28} />
              Auditoría Hidráulica
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              {projectName} // Norma RIDDA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-4 py-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl flex items-center gap-2 border border-blue-500/20">
            <Activity size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Motor Activo</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* ── PANEL PRINCIPAL: MATRIZ DE ARTEFACTOS ── */}
        <div className="lg:col-span-8 space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 shadow-sm overflow-hidden"
          >
            <div className="flex items-center justify-between mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">Red de Distribución Interior</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Gestión de Nodos y Artefactos (UEH)</p>
              </div>
              <button 
                onClick={addTramo}
                className="flex items-center gap-2 px-5 py-3 bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-transform shadow-md"
              >
                <Plus size={14} /> Agregar Nodo
              </button>
            </div>

            <div className="overflow-x-auto custom-scrollbar pb-4">
              <table className="w-full border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50">
                    <th className="py-3 px-4 text-left text-[9px] font-black uppercase tracking-widest text-slate-400">NÂ°</th>
                    <th className="py-3 px-4 text-left text-[9px] font-black uppercase tracking-widest text-slate-400">Artefacto (Catálogo RIDDA)</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-slate-400">Longitud (cm)</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-slate-400">Cantidad</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-blue-500">UEH Total</th>
                    <th className="py-3 px-4 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                  {tramos.map((tramo, idx) => (
                    <tr key={tramo.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                      <td className="py-3 px-4">
                        <span className="text-xs font-mono font-bold text-slate-400">{idx + 1}</span>
                      </td>
                      <td className="py-3 px-4">
                        <select 
                          value={tramo.artefactoNombre}
                          onChange={(e) => updateTramo(tramo.id, "artefactoNombre", e.target.value)}
                          className="w-full bg-slate-100/60 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500 transition-colors appearance-none cursor-pointer"
                        >
                          {ARTEFACTOS_RIDDA.map(a => (
                            <option key={a.nombre} value={a.nombre}>{a.nombre} ({a.ueh} UEH)</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input 
                          type="number" 
                          min={0}
                          value={tramo.longitudCm}
                          onChange={(e) => updateTramo(tramo.id, "longitudCm", Number(e.target.value))}
                          className="w-full bg-slate-100/60 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500 text-right tabular-nums transition-colors"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input 
                          type="number" 
                          min={1}
                          value={tramo.cantidad}
                          onChange={(e) => updateTramo(tramo.id, "cantidad", Number(e.target.value))}
                          className="w-full bg-slate-100/60 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500 text-right tabular-nums transition-colors"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="text-xs font-mono font-black text-blue-600 dark:text-blue-400 tabular-nums">
                          {tramo.cantidad * tramo.uehUnitario}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button 
                          onClick={() => removeTramo(tramo.id)}
                          className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {tramos.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Sin nodos definidos en la red interior.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </motion.div>
        </div>

        {/* ── PANEL HUD: TELEMETRÍA Y AUDITORÍA ── */}
        <div className="lg:col-span-4 space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-slate-900 rounded-[2rem] p-8 border border-slate-800 shadow-xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-3xl rounded-full -mr-10 -mt-10" />
            
            <h3 className="text-[11px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 mb-8 relative z-10">
              <Activity size={14} /> Telemetría RIDDA
            </h3>

            <div className="space-y-6 relative z-10">
              {/* Sumatoria UEH */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sumatoria UEH</span>
                <span className="text-lg font-mono font-black text-white tabular-nums">{calculosGlobales.totalUEH}</span>
              </div>

              {/* Longitud de Red */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Longitud de Red (cm)</span>
                <span className="text-sm font-mono font-bold text-slate-300 tabular-nums">{calculosGlobales.longitudTotalCm.toLocaleString("es-CL")}</span>
              </div>

              {/* Gasto Máximo Probable (QMP) */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Gasto Máx. Probable</span>
                  <span className="text-[8px] font-bold text-slate-500 font-mono tracking-tighter">1.7391 * ({calculosGlobales.totalUEH}^0.6891)</span>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-mono font-black text-blue-400 tabular-nums">{calculosGlobales.qmpLmin.toFixed(2)}</span>
                  <span className="text-[9px] text-blue-500 ml-1">L/min</span>
                </div>
              </div>
            </div>

            {/* AUDITORÍA DE ARRANQUE (HUD ALERTS) */}
            <div className="mt-10 relative z-10">
              <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-4">Auditoría de Arranque (Medidor)</h4>
              
              <div className={cn(
                "p-5 rounded-2xl border flex flex-col gap-3 transition-colors",
                calculosGlobales.alertaNivel === "normal" ? "bg-slate-800/50 border-slate-700" :
                calculosGlobales.alertaNivel === "advertencia" ? "bg-yellow-500/10 border-yellow-500/30" :
                "bg-red-500/10 border-red-500/30"
              )}>
                <div className="flex items-center justify-between">
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest",
                    calculosGlobales.alertaNivel === "normal" ? "text-slate-300" :
                    calculosGlobales.alertaNivel === "advertencia" ? "text-yellow-500" :
                    "text-red-400"
                  )}>Diámetro Sugerido</span>
                  
                  {calculosGlobales.diametroMm > 0 && (
                    <span className={cn(
                      "text-xl font-mono font-black tabular-nums",
                      calculosGlobales.alertaNivel === "normal" ? "text-white" :
                      calculosGlobales.alertaNivel === "advertencia" ? "text-yellow-400" :
                      "text-red-500"
                    )}>
                      {calculosGlobales.diametroMm} mm <span className="text-sm">({calculosGlobales.diametroPulg})</span>
                    </span>
                  )}
                </div>

                {calculosGlobales.alertaNivel === "advertencia" && (
                  <div className="flex items-start gap-2 mt-2">
                    <AlertTriangle size={14} className="text-yellow-500 shrink-0 mt-0.5" />
                    <p className="text-[9px] font-bold text-yellow-600/80 uppercase tracking-wide leading-relaxed">
                      El QMP supera los 30 L/min. Considere justificar presiones ante la sanitaria.
                    </p>
                  </div>
                )}

                {calculosGlobales.alertaNivel === "critica" && (
                  <div className="flex items-start gap-2 mt-2 bg-red-950/30 p-3 rounded-xl border border-red-900/50">
                    <AlertTriangle size={16} className="text-red-500 shrink-0" />
                    <div>
                      <p className="text-[10px] font-black text-red-500 uppercase tracking-wide">Alerta Crítica NORMATIVA</p>
                      <p className="text-[9px] font-bold text-red-400/80 uppercase tracking-wide leading-relaxed mt-1">
                        QMP &gt; 50 L/min. Arranque de 25mm (1"). Requiere proyecto hidráulico de detalle y aprobación corporativa especial de la empresa sanitaria.
                      </p>
                    </div>
                  </div>
                )}

                {calculosGlobales.alertaNivel === "normal" && calculosGlobales.totalUEH > 0 && (
                  <div className="flex items-start gap-2 mt-2">
                    <Info size={14} className="text-slate-500 shrink-0 mt-0.5" />
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wide leading-relaxed">
                      Caudal dentro del régimen domiciliario estándar.
                    </p>
                  </div>
                )}
              </div>
            </div>

          </motion.div>
        </div>

      </div>
    </div>
  );
}
