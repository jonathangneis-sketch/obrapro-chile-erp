"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { 
  Calculator, 
  ChevronLeft, 
  Activity,
  Save,
  DollarSign,
  TrendingUp,
  Percent,
  RefreshCcw,
  Plus,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

import EnterpriseDataGrid, { DataGridColumn } from "@/components/ui/EnterpriseDataGrid";
import { BudgetEngine, BudgetItem, BudgetFooter } from "@/lib/store/budgetStore";

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

export default function PresupuestoMaestro({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_budget_v2";
  const isToolMode = !projectId;

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("PRESUPUESTO MAESTRO");

  const [items, setItems] = useState<BudgetItem[]>([]);
  const [ggPercent, setGgPercent] = useState<number>(10);
  const [utilPercent, setUtilPercent] = useState<number>(10);

  // Load from unified local storage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!isToolMode) {
          setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
        }

        if (parsed.presupuesto_v2 && Array.isArray(parsed.presupuesto_v2.items)) {
          setItems(parsed.presupuesto_v2.items);
          setGgPercent(parsed.presupuesto_v2.ggPercent ?? 10);
          setUtilPercent(parsed.presupuesto_v2.utilPercent ?? 10);
        } else if (parsed.presupuesto && Array.isArray(parsed.presupuesto)) {
          // Ingest old BOM structure
          const mapped = BudgetEngine.mapBOMToBudget(parsed.presupuesto);
          setItems(mapped);
        }
      }
    } catch (err) {
      console.error("Error loading budget data:", err);
    } finally {
      setLoading(false);
    }
  }, [effectiveProjectId, isToolMode]);

  const saveState = (newItems: BudgetItem[], newGG: number, newUtil: number) => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.presupuesto_v2 = { items: newItems, ggPercent: newGG, utilPercent: newUtil };
      localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
    } catch (err) {
      console.error("Error saving budget data:", err);
    }
  };

  const footer: BudgetFooter = useMemo(() => {
    return BudgetEngine.calculateFooter(items, ggPercent, utilPercent);
  }, [items, ggPercent, utilPercent]);

  const handleGridChange = (newData: any[]) => {
    const updated: BudgetItem[] = newData.map((row, i) => {
      const qTotal = BudgetEngine.calculateTotalQuantity(Number(row.cantidadNeta) || 0, Number(row.mermaPercent) || 0);
      const sub = BudgetEngine.calculateSubtotal(qTotal, Number(row.precioUnitario) || 0);
      
      return {
        id: items[i]?.id || uid(),
        itemizado: row.itemizado,
        descripcion: row.descripcion,
        unidad: row.unidad,
        cantidadNeta: Number(row.cantidadNeta) || 0,
        mermaPercent: Number(row.mermaPercent) || 0,
        precioUnitario: Number(row.precioUnitario) || 0,
      };
    });
    setItems(updated);
    saveState(updated, ggPercent, utilPercent);
  };

  const addItem = () => {
    const newItems = [...items, {
      id: uid(),
      itemizado: `3.${items.length + 1}`,
      descripcion: "Nuevo Material",
      unidad: "un",
      cantidadNeta: 1,
      mermaPercent: 0,
      precioUnitario: 0
    }];
    setItems(newItems);
    saveState(newItems, ggPercent, utilPercent);
  };

  const deleteItem = (idx: number) => {
    const newItems = items.filter((_, i) => i !== idx);
    setItems(newItems);
    saveState(newItems, ggPercent, utilPercent);
  };

  // Grid Columns Configuration
  const gridColumns: DataGridColumn[] = [
    { key: "itemizado", label: "Ítem", type: "text", width: "8%" },
    { key: "descripcion", label: "Descripción", type: "text", width: "30%" },
    { key: "unidad", label: "Und", type: "text", width: "7%" },
    { key: "cantidadNeta", label: "Cant. Neta", type: "number", width: "10%" },
    { key: "mermaPercent", label: "% Merma", type: "number", width: "10%" },
    { key: "cantidadTotal", label: "Cant. Total", type: "number", readOnly: true, width: "10%" },
    { key: "precioUnitario", label: "P. Unitario ($)", type: "number", width: "10%" },
    { key: "subtotal", label: "Subtotal ($)", type: "number", readOnly: true, width: "15%" },
  ];

  const gridData = useMemo(() => {
    return items.map(item => {
      const qTotal = BudgetEngine.calculateTotalQuantity(item.cantidadNeta, item.mermaPercent);
      const sub = BudgetEngine.calculateSubtotal(qTotal, item.precioUnitario);
      
      return {
        itemizado: item.itemizado,
        descripcion: item.descripcion,
        unidad: item.unidad,
        cantidadNeta: item.cantidadNeta,
        mermaPercent: item.mermaPercent,
        cantidadTotal: qTotal.toFixed(2),
        precioUnitario: item.precioUnitario,
        subtotal: sub.toFixed(0),
      };
    });
  }, [items]);

  const handleManualSyncFromBOM = () => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.presupuesto && Array.isArray(parsed.presupuesto)) {
          const mapped = BudgetEngine.mapBOMToBudget(parsed.presupuesto);
          
          // Merge logic: keep existing prices and mermas if description matches
          const merged = mapped.map(newItem => {
            const existing = items.find(i => i.descripcion.trim().toUpperCase() === newItem.descripcion.trim().toUpperCase());
            if (existing) {
              return {
                ...newItem,
                mermaPercent: existing.mermaPercent,
                precioUnitario: existing.precioUnitario
              };
            }
            return newItem;
          });

          setItems(merged);
          saveState(merged, ggPercent, utilPercent);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const updateFooterParam = (type: "gg" | "util", value: number) => {
    if (type === "gg") {
      setGgPercent(value);
      saveState(items, value, utilPercent);
    } else {
      setUtilPercent(value);
      saveState(items, ggPercent, value);
    }
  };

  const formatCLP = (val: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(val);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-emerald-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-emerald-500" size={24} />
        Inicializando Motor Financiero NCh 1156...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-8 pb-24 text-slate-800 dark:text-slate-200">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          {!isToolMode && (
            <button
              onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md border border-white/10 dark:border-slate-800 rounded-xl text-slate-500 hover:text-emerald-500 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
            >
              <ChevronLeft size={14} /> Volver
            </button>
          )}
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 uppercase tracking-tighter flex items-center gap-2">
              <Calculator className="text-emerald-500 fill-emerald-500/20" size={24} />
              Presupuesto Maestro
            </h1>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              {projectName} // NCh 1156
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleManualSyncFromBOM}
            className="flex items-center gap-2 px-5 py-2.5 bg-white/5 backdrop-blur-md border border-white/20 hover:bg-white/10 text-slate-800 dark:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 bg-emerald-500/10 dark:bg-emerald-500/20"
          >
            <RefreshCcw size={14} className="text-emerald-500" /> Sincronizar BOM
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        
        {/* GRID PRINCIPAL */}
        <div className="space-y-6">
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-[2rem] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-white/10">
              <div>
                <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Itemizado y Costos Directos
                </h3>
              </div>
              <button
                onClick={addItem}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"
              >
                <Plus size={12} /> Agregar Ítem
              </button>
            </div>
            
            <EnterpriseDataGrid
              columns={gridColumns}
              data={gridData}
              onChange={handleGridChange}
              onDeleteRow={deleteItem}
              emptyMessage="No hay ítems en el presupuesto. Sincroniza desde el BOM o agrega manualmente."
            />
          </div>
        </div>

        {/* HUD DE CIERRE FINANCIERO */}
        <div className="mt-4 bg-slate-900 rounded-[2rem] p-8 relative overflow-hidden shadow-2xl">
          <div className="absolute inset-0 bg-white/5 backdrop-blur-md border border-white/10 z-0" />
          
          <div className="relative z-10">
            <h3 className="text-white text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
              <DollarSign className="text-emerald-500" size={16} /> Resumen de Presupuesto (NCh 1156)
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Controles de Porcentajes */}
              <div className="md:col-span-4 space-y-4 bg-white/5 p-5 rounded-2xl border border-white/10 backdrop-blur-md">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                    Gastos Generales (%)
                    <span className="text-emerald-400 font-black">{ggPercent}%</span>
                  </label>
                  <input 
                    type="range" 
                    min="0" max="100" step="1" 
                    value={ggPercent} 
                    onChange={(e) => updateFooterParam("gg", Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
                
                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                    Utilidad (%)
                    <span className="text-emerald-400 font-black">{utilPercent}%</span>
                  </label>
                  <input 
                    type="range" 
                    min="0" max="100" step="1" 
                    value={utilPercent} 
                    onChange={(e) => updateFooterParam("util", Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>

              {/* Cascada de Costos */}
              <div className="md:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Costo Directo</p>
                  <p className="text-sm font-black text-slate-200">{formatCLP(footer.costoDirecto)}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">G. Generales</p>
                  <p className="text-sm font-black text-slate-200">{formatCLP(footer.gastosGeneralesValue)}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Utilidad</p>
                  <p className="text-sm font-black text-slate-200">{formatCLP(footer.utilidadValue)}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">IVA (19%)</p>
                  <p className="text-sm font-black text-slate-200">{formatCLP(footer.ivaValue)}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center col-span-2 md:col-span-2 bg-emerald-500/10 border-emerald-500/20">
                  <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1">Subtotal Neto</p>
                  <p className="text-xl font-black text-white">{formatCLP(footer.subtotalNeto)}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex flex-col justify-center col-span-2 md:col-span-2 bg-emerald-500/20 border-emerald-500/40">
                  <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-1 flex items-center gap-1"><TrendingUp size={12}/> Total Proyecto</p>
                  <p className="text-2xl font-black text-white">{formatCLP(footer.totalProyecto)}</p>
                </div>

              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
