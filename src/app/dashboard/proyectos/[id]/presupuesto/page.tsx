"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  DollarSign, 
  ChevronLeft, 
  Activity, 
  Search,
  Plus,
  Trash2,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { insumosDB, OndacItem } from "@/lib/data/ondacDB";

// ── DOMAIN INTERFACES ──────────────────────────────────────────────────
interface PartidaPresupuesto {
  id: string;
  itemOndacId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioMaterial: number;
  precioManoObra: number;
  precioEquipos: number;
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────
export default function PresupuestoAPUPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [projectName, setProjectName] = useState<string>("PROYECTO DESCONOCIDO");
  const [partidas, setPartidas] = useState<PartidaPresupuesto[]>([]);
  
  // Smart Search State
  const [searchTerm, setSearchTerm] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Load from local storage dynamically
  useEffect(() => {
    if (!projectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
        // Soporte retroactivo si existe partidasAPU viejo, pero usamos 'presupuesto'
        if (parsed.presupuesto && Array.isArray(parsed.presupuesto)) {
          setPartidas(parsed.presupuesto);
        } else if (parsed.partidasAPU && Array.isArray(parsed.partidasAPU)) {
          // Migración de estructura antigua si existía
          const migrated = parsed.partidasAPU.map((p: any) => ({
            id: p.id,
            itemOndacId: p.id,
            codigo: p.codigo,
            descripcion: p.descripcion,
            unidad: p.unidad,
            cantidad: p.cantidad,
            precioMaterial: p.precioUnitario, 
            precioManoObra: 0,
            precioEquipos: 0
          }));
          setPartidas(migrated);
        }
      }
    } catch (err) {
      console.error("Error loading project data for APU:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Save state to localStorage automatically
  const savePartidas = (newPartidas: PartidaPresupuesto[]) => {
    setPartidas(newPartidas);
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.presupuesto = newPartidas;
        localStorage.setItem(`project_data_${projectId}`, JSON.stringify(parsed));
      }
    } catch (err) {
      console.error("Error saving APU data:", err);
    }
  };

  // ── SMART SEARCH ENGINE ─────────────────────────────────────────────────
  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const query = searchTerm.toLowerCase();
    return insumosDB.filter(item => 
      item.descripcion.toLowerCase().includes(query) || 
      item.codigo.toLowerCase().includes(query)
    );
  }, [searchTerm]);

  const addPartidaFromOndac = (item: OndacItem) => {
    const newPartida: PartidaPresupuesto = {
      id: `apu_${Math.random().toString(36).substring(2, 9)}`,
      itemOndacId: item.id,
      codigo: item.codigo,
      descripcion: item.descripcion,
      unidad: item.unidad,
      cantidad: 1, // Cantidad base, el usuario edita
      precioMaterial: item.precioMaterial,
      precioManoObra: item.precioManoObra,
      precioEquipos: item.precioEquipos
    };
    savePartidas([...partidas, newPartida]);
    setSearchTerm("");
    setShowSuggestions(false);
  };

  const updateCantidad = (id: string, qty: number) => {
    savePartidas(partidas.map(p => p.id === id ? { ...p, cantidad: qty } : p));
  };

  const removePartida = (id: string) => {
    savePartidas(partidas.filter(p => p.id !== id));
  };

  // ── MOTOR FINANCIERO REACTIVO (useMemo) ─────────────────────────────────
  const calculosFinancieros = useMemo(() => {
    let costoDirectoTotal = 0;
    
    const desgloseFilas = partidas.map(p => {
      const pUnitario = p.precioMaterial + p.precioManoObra + p.precioEquipos;
      const totalFila = p.cantidad * pUnitario;
      costoDirectoTotal += totalFila;
      return { ...p, pUnitario, totalFila };
    });

    const gastosGenerales = costoDirectoTotal * 0.15; // 15% fijo
    const utilidad = costoDirectoTotal * 0.10;        // 10% fijo
    const subtotalNeto = costoDirectoTotal + gastosGenerales + utilidad;
    const iva = subtotalNeto * 0.19;                  // 19% obligatorio Chile
    const totalPresupuesto = subtotalNeto + iva;

    return { 
      filas: desgloseFilas, 
      costoDirectoTotal, 
      gastosGenerales, 
      utilidad, 
      subtotalNeto, 
      iva, 
      totalPresupuesto 
    };
  }, [partidas]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-emerald-500" size={24} />
        Inicializando Motor de Control de Costos...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 p-6 md:p-10 pb-32">
      
      {/* ── HEADER HUD ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
            className="flex items-center gap-3 px-5 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
          >
            <ChevronLeft size={16} /> Volver al Proyecto
          </button>
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tighter flex items-center gap-3">
              <DollarSign className="text-emerald-500" size={28} />
              Análisis de Precios Unitarios (APU)
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {projectName} // Cantidades Puras
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-4 py-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center gap-2 border border-emerald-500/20">
            <Activity size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Smart Cost Engine</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* ── PANEL PRINCIPAL: MATRIZ DE PRESUPUESTO ── */}
        <div className="lg:col-span-9 space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 shadow-sm overflow-visible"
          >
            {/* Buscador inteligente ONDAC */}
            <div className="relative mb-10">
              <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-4 shadow-inner">
                <Search size={18} className="text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscador Inteligente Base de Datos Referencial (ej: Hormigón, Acero)..."
                  value={searchTerm}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={e => {
                    setSearchTerm(e.target.value);
                    setShowSuggestions(true);
                  }}
                  className="bg-transparent text-sm font-bold text-slate-800 dark:text-slate-200 outline-none w-full placeholder-slate-400"
                />
                {searchTerm && (
                  <button onClick={() => { setSearchTerm(""); setShowSuggestions(false); }} className="text-slate-400 hover:text-engineering-red">
                    <X size={18} />
                  </button>
                )}
              </div>
              
              {/* Dropdown Resultados */}
              <AnimatePresence>
                {showSuggestions && filteredItems.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute z-50 w-full mt-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl max-h-[300px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
                  >
                    {filteredItems.map(item => {
                      const basePrice = item.precioMaterial + item.precioManoObra + item.precioEquipos;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => addPartidaFromOndac(item)}
                          className="w-full text-left px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between transition-colors group"
                        >
                          <div className="space-y-1">
                            <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 transition-colors">{item.codigo}</span>
                            <p className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase">{item.descripcion}</p>
                          </div>
                          <div className="text-right">
                            <span className="text-[9px] font-black text-slate-300 dark:text-slate-500 uppercase tracking-wider block">P. UNITARIO</span>
                            <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                              ${Math.round(basePrice).toLocaleString("es-CL")} /{item.unidad}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* TABLA SCADA DE PRESUPUESTO */}
            <div className="overflow-x-auto custom-scrollbar pb-4">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50">
                    <th className="py-3 px-4 text-left text-[9px] font-black uppercase tracking-widest text-slate-400 w-24">Código</th>
                    <th className="py-3 px-4 text-left text-[9px] font-black uppercase tracking-widest text-slate-400">Descripción (APU Referencial)</th>
                    <th className="py-3 px-4 text-center text-[9px] font-black uppercase tracking-widest text-slate-400 w-20">Unidad</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-emerald-500 w-32">P. Unitario ($)</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-emerald-500 w-32 bg-emerald-50/50 dark:bg-emerald-900/10">Cantidad Real</th>
                    <th className="py-3 px-4 text-right text-[9px] font-black uppercase tracking-widest text-emerald-500 w-36">Costo Directo ($)</th>
                    <th className="py-3 px-4 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                  {calculosFinancieros.filas.map((fila) => (
                    <tr key={fila.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                      <td className="py-4 px-4">
                        <span className="text-[10px] font-mono font-bold text-slate-400">{fila.codigo}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">{fila.descripcion}</span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="text-[10px] font-black text-slate-500 uppercase">{fila.unidad}</span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-400 tabular-nums">
                          {fila.pUnitario.toLocaleString("es-CL")}
                        </span>
                      </td>
                      <td className="py-3 px-4 bg-emerald-50/30 dark:bg-emerald-900/10">
                        <input 
                          type="number" 
                          min={0}
                          step={0.01}
                          value={fila.cantidad}
                          onChange={(e) => updateCantidad(fila.id, Number(e.target.value))}
                          className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono font-black text-emerald-700 dark:text-emerald-400 outline-none focus:border-emerald-500 text-right tabular-nums transition-colors shadow-sm"
                        />
                      </td>
                      <td className="py-4 px-4 text-right">
                        <span className="text-xs font-mono font-black text-slate-800 dark:text-slate-100 tabular-nums">
                          {Math.round(fila.totalFila).toLocaleString("es-CL")}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <button 
                          onClick={() => removePartida(fila.id)}
                          className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {partidas.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-20 text-center">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Sin partidas ingresadas. Utiliza el buscador ONDAC superior.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </motion.div>
        </div>

        {/* ── PANEL HUD CASCADA FINANCIERA ── */}
        <div className="lg:col-span-3 space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-slate-900 rounded-[2rem] p-8 border border-slate-800 shadow-xl relative overflow-hidden sticky top-24"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 blur-3xl rounded-full -mr-10 -mt-10" />
            
            <h3 className="text-[11px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2 mb-8 relative z-10">
              <Activity size={14} /> Cascada Financiera
            </h3>

            <div className="space-y-5 relative z-10 font-mono text-xs text-slate-300">
              {/* Costo Directo */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="font-sans font-black text-[10px] uppercase tracking-widest text-slate-400">Costo Directo (CD)</span>
                <span className="font-bold tabular-nums">${Math.round(calculosFinancieros.costoDirectoTotal).toLocaleString("es-CL")}</span>
              </div>

              {/* Gastos Generales */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <span className="font-sans font-black text-[10px] uppercase tracking-widest text-slate-400 block">Gastos Generales</span>
                  <span className="text-[8px] text-emerald-500/80 font-sans uppercase">Factor Fijo 15%</span>
                </div>
                <span className="tabular-nums">${Math.round(calculosFinancieros.gastosGenerales).toLocaleString("es-CL")}</span>
              </div>

              {/* Utilidad */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <span className="font-sans font-black text-[10px] uppercase tracking-widest text-slate-400 block">Utilidad</span>
                  <span className="text-[8px] text-emerald-500/80 font-sans uppercase">Factor Fijo 10%</span>
                </div>
                <span className="tabular-nums">${Math.round(calculosFinancieros.utilidad).toLocaleString("es-CL")}</span>
              </div>

              {/* Subtotal Neto */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 pt-2">
                <span className="font-sans font-black text-[10px] uppercase tracking-widest text-white">Valor Neto</span>
                <span className="font-black text-white tabular-nums">${Math.round(calculosFinancieros.subtotalNeto).toLocaleString("es-CL")}</span>
              </div>

              {/* IVA */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <span className="font-sans font-black text-[10px] uppercase tracking-widest text-red-400 block">I.V.A. Oficial</span>
                  <span className="text-[8px] text-red-400/80 font-sans uppercase">Normativa Chilena 19%</span>
                </div>
                <span className="tabular-nums text-red-400">${Math.round(calculosFinancieros.iva).toLocaleString("es-CL")}</span>
              </div>

              {/* Total Presupuesto */}
              <div className="flex flex-col gap-2 pt-6">
                <span className="font-sans font-black text-[10px] uppercase tracking-widest text-emerald-400 block">Presupuesto Total (Bruto)</span>
                <span className="text-3xl font-black text-white tabular-nums tracking-tighter">
                  ${Math.round(calculosFinancieros.totalPresupuesto).toLocaleString("es-CL")}
                </span>
                <span className="text-[9px] font-sans font-bold text-slate-500 uppercase tracking-widest mt-1">Cifra expresada en CLP</span>
              </div>
            </div>

          </motion.div>
        </div>

      </div>
    </div>
  );
}
