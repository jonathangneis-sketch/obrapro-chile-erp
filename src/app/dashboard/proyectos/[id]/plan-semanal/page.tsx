"use client";
import { toast } from "sonner";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import { useAuth } from "@/contexts/AuthContext";
import {
  CheckCircle2,
  AlertOctagon,
  Clock,
  MoreHorizontal,
  Hammer,
  AlertTriangle,
  User,
  Plus,
  KanbanSquare,
  BarChart3,
  ListTodo,
  Activity
} from "lucide-react";
import { TarjetaLean, EstadoTarjetaLean, ColumnaLean } from "@/types/leanTypes";
import {
  getTarjetasLean,
  moverTarjetaLean,
} from "@/lib/services/leanService";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export default function PlanSemanalPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const { activeProject } = useProject();
  const { sesion, loading: authLoading } = useAuth();

  const [tarjetas, setTarjetas] = useState<TarjetaLean[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!projectId) return;
      try {
        const data = await getTarjetasLean(projectId);
        setTarjetas(data);
      } catch (error) {
        console.error("Error loading lean cards", error);
        toast.error("Ocurrió un error en la operación.");
        setTarjetas([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [projectId]);

  // Drag and Drop Logic
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("tarjetaId", id);
    // Add a slight transparency to the dragged element
    setTimeout(() => {
      const el = document.getElementById(`tarjeta-${id}`);
      if (el) el.classList.add("opacity-50");
    }, 0);
  };

  const handleDragEnd = (e: React.DragEvent, id: string) => {
    const el = document.getElementById(`tarjeta-${id}`);
    if (el) el.classList.remove("opacity-50");
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); 
    e.currentTarget.classList.add("bg-black/5", "dark:bg-white/5");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("bg-black/5", "dark:bg-white/5");
  };

  const handleDrop = async (
    e: React.DragEvent,
    nuevoEstado: EstadoTarjetaLean,
  ) => {
    e.preventDefault();
    e.currentTarget.classList.remove("bg-black/5", "dark:bg-white/5");
    
    const tarjetaId = e.dataTransfer.getData("tarjetaId");
    if (!tarjetaId) return;

    const tarjeta = tarjetas.find((t) => t.id === tarjetaId);
    if (!tarjeta || tarjeta.estado === nuevoEstado) return;

    // Optimistic UI update
    const previousState = [...tarjetas];
    setTarjetas((prev) =>
      prev.map((t) => {
        if (t.id === tarjetaId) {
          let avance = t.porcentajeAvance;
          if (nuevoEstado === "TERMINADA") avance = 100;
          else if (nuevoEstado === "EN_CURSO")
            avance = 50; // Asumimos 50 al iniciar
          else if (nuevoEstado === "POR_HACER" || nuevoEstado === "BLOQUEADA")
            avance = 0;
          return { ...t, estado: nuevoEstado, porcentajeAvance: avance };
        }
        return t;
      }),
    );

    try {
      await moverTarjetaLean(
        projectId,
        tarjetaId,
        tarjeta.tareaGanttId,
        nuevoEstado,
      );
      toast.success("Tarea movida exitosamente");
    } catch (error) {
      console.error("Error moviendo tarjeta", error);
      toast.error("Ocurrió un error en la operación.");
      // Revert si falla
      setTarjetas(previousState);
    }
  };

  // KPI logic
  const totalTarjetas = tarjetas.length;
  const terminadas = tarjetas.filter((t) => t.estado === "TERMINADA").length;
  const bloqueadas = tarjetas.filter((t) => t.estado === "BLOQUEADA").length;
  const enCurso = tarjetas.filter((t) => t.estado === "EN_CURSO").length;
  const porHacer = tarjetas.filter((t) => t.estado === "POR_HACER").length;
  
  // PPC: Porcentaje de Plan Completado (Tareas Prometidas vs Terminadas)
  const tareasPrometidas = terminadas + enCurso + bloqueadas + porHacer; 
  const ppc = tareasPrometidas === 0 ? 0 : Math.round((terminadas / tareasPrometidas) * 100);

  // Column definitions with premium styling
  const columnas: {
    id: EstadoTarjetaLean;
    titulo: string;
    descripcion: string;
    colorBase: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
    glowClass: string;
  }[] = [
    {
      id: "POR_HACER",
      titulo: "Inventario Inicial",
      descripcion: "Lookahead / Por Hacer",
      colorBase: "#64748b",
      bgClass: "bg-slate-500/10 dark:bg-slate-500/10",
      borderClass: "border-slate-500/20",
      textClass: "text-slate-700 dark:text-slate-400",
      glowClass: "shadow-[0_0_15px_rgba(100,116,139,0.15)]",
    },
    {
      id: "EN_CURSO",
      titulo: "Ejecución Activa",
      descripcion: "En Terreno hoy",
      colorBase: "#f59e0b",
      bgClass: "bg-amber-500/10 dark:bg-amber-500/10",
      borderClass: "border-amber-500/20",
      textClass: "text-amber-700 dark:text-amber-500",
      glowClass: "shadow-[0_0_15px_rgba(245,158,11,0.15)]",
    },
    {
      id: "BLOQUEADA",
      titulo: "Restricciones",
      descripcion: "Bloqueos y CNC",
      colorBase: "#ef4444",
      bgClass: "bg-red-500/10 dark:bg-red-500/10",
      borderClass: "border-red-500/20",
      textClass: "text-red-700 dark:text-red-500",
      glowClass: "shadow-[0_0_15px_rgba(239,68,68,0.15)]",
    },
    {
      id: "TERMINADA",
      titulo: "Terminado",
      descripcion: "Listo para Estado de Pago",
      colorBase: "#10b981",
      bgClass: "bg-emerald-500/10 dark:bg-emerald-500/10",
      borderClass: "border-emerald-500/20",
      textClass: "text-emerald-700 dark:text-emerald-500",
      glowClass: "shadow-[0_0_15px_rgba(16,185,129,0.15)]",
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] flex justify-center items-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505] pb-16 font-sans">
      
      {/* Ethereal Background glow - Amber/Orange for Lean/Terreno */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[500px] opacity-20 pointer-events-none z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-amber-500/30 via-orange-500/5 to-transparent blur-[100px] rounded-full" />
      </div>

      <div className="max-w-[1600px] mx-auto w-full relative z-10 px-6 md:px-8 pt-8">
        
        {/* HEADER HERO */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 mb-4 inline-flex">
              <Hammer size={12} className="text-amber-600 dark:text-amber-500" />
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-500">
                Lean Construction / Last Planner
              </span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter leading-[1.1]">
              Plan Semanal
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-3 font-medium max-w-xl">
              Gestión visual de cuadrillas, control de restricciones (CNC) y liberación de terreno. Actualiza directamente la curva de avance del proyecto.
            </p>
          </div>
          
          <div className="flex gap-3 shrink-0">
            <button className="h-11 px-5 rounded-[12px] font-bold text-sm text-white flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 shadow-[0_4px_14px_rgba(245,158,11,0.3)] hover:scale-[1.02] hover:shadow-[0_6px_20px_rgba(245,158,11,0.4)] transition-all">
              <Plus size={18} />
              Nueva Tarea
            </button>
          </div>
        </div>

        {/* ── BENTO GRID KPIs ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          
          {/* PPC Card (Main KPI) */}
          <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
              <BarChart3 size={64} className="text-amber-500" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400">PPC (Plan Completado)</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black font-mono tracking-tighter text-zinc-900 dark:text-white">
                  {ppc}%
                </span>
              </div>
            </div>
            
            <div className="mt-6 flex items-center gap-3">
              <div className="flex-1 h-2 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${ppc}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className={cn("h-full rounded-full", ppc >= 80 ? "bg-emerald-500" : ppc >= 50 ? "bg-amber-500" : "bg-red-500")}
                />
              </div>
              <span className="text-xs font-bold text-zinc-500">
                {ppc >= 80 ? "Óptimo" : ppc >= 50 ? "Regular" : "Crítico"}
              </span>
            </div>
          </div>

          {/* Tareas en Terreno */}
          <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-2 block">Trabajo en Terreno</span>
              <span className="text-4xl font-black font-mono tracking-tighter text-zinc-900 dark:text-white">{enCurso}</span>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs font-medium text-amber-600 dark:text-amber-500 bg-amber-500/10 w-fit px-2.5 py-1 rounded-md">
              <Activity size={14} />
              Cuadrillas activas
            </div>
          </div>

          {/* Restricciones */}
          <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-2 block">Restricciones (CNC)</span>
              <span className={cn("text-4xl font-black font-mono tracking-tighter", bloqueadas > 0 ? "text-red-500" : "text-zinc-900 dark:text-white")}>{bloqueadas}</span>
            </div>
            <div className={cn("mt-4 flex items-center gap-2 text-xs font-medium w-fit px-2.5 py-1 rounded-md", bloqueadas > 0 ? "text-red-600 bg-red-500/10" : "text-emerald-600 bg-emerald-500/10")}>
              {bloqueadas > 0 ? <AlertOctagon size={14} /> : <CheckCircle2 size={14} />}
              {bloqueadas > 0 ? "Requiere acción inmediata" : "Flujo despejado"}
            </div>
          </div>

        </div>

        {/* ── KANBAN BOARD (GLASSMORPHISM) ── */}
        <div className="flex gap-6 overflow-x-auto pb-8 snap-x custom-scrollbar">
          {columnas.map((columna) => {
            const tareasColumna = tarjetas.filter((t) => t.estado === columna.id);

            return (
              <div
                key={columna.id}
                className="flex flex-col min-w-[320px] max-w-[320px] rounded-[24px] p-4 snap-start shrink-0 backdrop-blur-xl bg-white/40 dark:bg-zinc-900/40 border border-white/20 dark:border-white/5"
              >
                {/* Column Header */}
                <div className="mb-5 px-1">
                  <div className="flex items-center justify-between mb-1">
                    <div className={cn("px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border", columna.bgClass, columna.textClass, columna.borderClass)}>
                      {columna.titulo}
                    </div>
                    <span className="text-lg font-black font-mono text-zinc-800 dark:text-zinc-200">
                      {tareasColumna.length}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium pl-1">
                    {columna.descripcion}
                  </p>
                </div>

                {/* Cards Container */}
                <div
                  className="flex-1 space-y-3 min-h-[500px] rounded-xl transition-colors duration-200"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, columna.id)}
                >
                  <AnimatePresence>
                    {tareasColumna.map((tarea) => (
                      <motion.div
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        key={tarea.id}
                        id={`tarjeta-${tarea.id}`}
                        draggable
                        onDragStart={(e: any) => handleDragStart(e, tarea.id)}
                        onDragEnd={(e: any) => handleDragEnd(e, tarea.id)}
                        className="group bg-white dark:bg-[#111111] p-5 rounded-[16px] cursor-grab active:cursor-grabbing border border-black/5 dark:border-white/5 hover:border-black/10 dark:hover:border-white/10 hover:shadow-lg transition-all"
                        style={{
                          boxShadow: tarea.estado === "BLOQUEADA" ? "0 4px 20px rgba(239,68,68,0.1)" : "0 4px 12px rgba(0,0,0,0.03)",
                        }}
                      >
                        {/* Meta top */}
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                            <ListTodo size={12} />
                            TAREA-{tarea.id.slice(0, 4)}
                          </div>
                          
                          <div className={cn("text-[10px] font-black px-2 py-0.5 rounded-full border", 
                            tarea.porcentajeAvance === 100 ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : 
                            tarea.porcentajeAvance > 0 ? "bg-blue-500/10 text-blue-600 border-blue-500/20" : 
                            "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700"
                          )}>
                            {tarea.porcentajeAvance}%
                          </div>
                        </div>

                        {/* Título */}
                        <h4 className="text-[14px] font-bold text-zinc-900 dark:text-zinc-100 leading-tight mb-2 group-hover:text-amber-600 dark:group-hover:text-amber-500 transition-colors">
                          {tarea.nombreTarea}
                        </h4>
                        
                        <p className="text-[12px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mb-4 leading-relaxed font-medium">
                          {tarea.descripcion}
                        </p>

                        {/* Restricciones / CNC */}
                        {tarea.estado === "BLOQUEADA" && tarea.restricciones && tarea.restricciones.length > 0 && (
                          <div className="mb-4 space-y-1.5">
                            <span className="text-[9px] font-black uppercase tracking-widest text-red-500">Causas de No Cumplimiento (CNC)</span>
                            {tarea.restricciones.map((rest, idx) => (
                              <div key={idx} className="flex items-start gap-1.5 bg-red-500/10 text-red-600 dark:text-red-400 text-[11px] font-semibold px-2.5 py-1.5 rounded-md border border-red-500/20">
                                <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                                <span className="leading-tight">{rest}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Footer de Tarjeta */}
                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800/50 px-2 py-1 rounded-md">
                            <User size={12} className="text-zinc-400" />
                            <span className="truncate max-w-[100px]">{tarea.cuadrilla}</span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-400">
                            <Clock size={12} />
                            {tarea.fechaFinPropuesta}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {tareasColumna.length === 0 && (
                    <div className="h-28 rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-600 gap-2">
                      <KanbanSquare size={24} className="opacity-50" />
                      <span className="text-xs font-medium">Soltar tarea aquí</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}
