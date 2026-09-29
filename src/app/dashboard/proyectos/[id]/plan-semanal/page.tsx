"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import { toast } from "sonner";
import {
  CheckCircle2,
  AlertOctagon,
  Clock,
  Hammer,
  AlertTriangle,
  User,
  Plus,
  KanbanSquare,
  BarChart3,
  ListTodo,
  Activity,
  ArrowRight
} from "lucide-react";
import { TarjetaLean, EstadoTarjetaLean } from "@/types/leanTypes";
import { getTarjetasLean, moverTarjetaLean } from "@/lib/services/leanService";
import { cn } from "@/lib/utils";
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";

export default function PlanSemanalPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const { activeProject } = useProject();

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
        toast.error("Error cargando tarjetas Lean.");
        setTarjetas([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [projectId]);

  // Drag and Drop Logic (Desktop)
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("tarjetaId", id);
  };
  const handleDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleDrop = async (e: React.DragEvent, nuevoEstado: EstadoTarjetaLean) => {
    e.preventDefault();
    const tarjetaId = e.dataTransfer.getData("tarjetaId");
    if (!tarjetaId) return;

    const tarjeta = tarjetas.find((t) => t.id === tarjetaId);
    if (!tarjeta || tarjeta.estado === nuevoEstado) return;

    const previousState = [...tarjetas];
    setTarjetas((prev) =>
      prev.map((t) => {
        if (t.id === tarjetaId) {
          let avance = t.porcentajeAvance;
          if (nuevoEstado === "TERMINADA") avance = 100;
          else if (nuevoEstado === "EN_CURSO") avance = 50;
          else if (nuevoEstado === "POR_HACER" || nuevoEstado === "BLOQUEADA") avance = 0;
          return { ...t, estado: nuevoEstado, porcentajeAvance: avance };
        }
        return t;
      }),
    );

    try {
      await moverTarjetaLean(projectId, tarjetaId, tarjeta.tareaGanttId, nuevoEstado);
      toast.success("Tarea movida exitosamente");
    } catch (error) {
      console.error("Error", error);
      toast.error("Ocurrió un error.");
      setTarjetas(previousState);
    }
  };

  // Mobile fast move logic
  const handleMobileMove = async (tarjetaId: string, currentState: EstadoTarjetaLean) => {
    const nextStateMap: Record<EstadoTarjetaLean, EstadoTarjetaLean> = {
      POR_HACER: "EN_CURSO",
      EN_CURSO: "TERMINADA",
      BLOQUEADA: "POR_HACER", // unblock back to to-do
      TERMINADA: "TERMINADA"
    };
    
    const nuevoEstado = nextStateMap[currentState];
    if (nuevoEstado === currentState) return;

    const tarjeta = tarjetas.find((t) => t.id === tarjetaId);
    if (!tarjeta) return;

    const previousState = [...tarjetas];
    setTarjetas((prev) =>
      prev.map((t) => {
        if (t.id === tarjetaId) {
          let avance = t.porcentajeAvance;
          if (nuevoEstado === "TERMINADA") avance = 100;
          else if (nuevoEstado === "EN_CURSO") avance = 50;
          else if (nuevoEstado === "POR_HACER" || nuevoEstado === "BLOQUEADA") avance = 0;
          return { ...t, estado: nuevoEstado, porcentajeAvance: avance };
        }
        return t;
      })
    );

    try {
      await moverTarjetaLean(projectId, tarjetaId, tarjeta.tareaGanttId, nuevoEstado);
      toast.success("Tarea actualizada");
    } catch (error) {
      toast.error("Error al mover");
      setTarjetas(previousState);
    }
  };

  const totalTarjetas = tarjetas.length;
  const terminadas = tarjetas.filter((t) => t.estado === "TERMINADA").length;
  const bloqueadas = tarjetas.filter((t) => t.estado === "BLOQUEADA").length;
  const enCurso = tarjetas.filter((t) => t.estado === "EN_CURSO").length;
  const porHacer = tarjetas.filter((t) => t.estado === "POR_HACER").length;
  const tareasPrometidas = terminadas + enCurso + bloqueadas + porHacer; 
  const ppc = tareasPrometidas === 0 ? 0 : Math.round((terminadas / tareasPrometidas) * 100);

  const columnas: { id: EstadoTarjetaLean; titulo: string; }[] = [
    { id: "POR_HACER", titulo: "POR HACER" },
    { id: "EN_CURSO", titulo: "EN CURSO" },
    { id: "BLOQUEADA", titulo: "BLOQUEADA" },
    { id: "TERMINADA", titulo: "TERMINADA" },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex justify-center items-center">
        <div className="font-mono font-black uppercase text-2xl animate-pulse text-[var(--text-primary)]">
          CARGANDO PLAN SEMANAL...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-50 pb-24 font-sans selection:bg-[#F97316] selection:text-white">
      <div className="max-w-[1600px] mx-auto w-full px-4 md:px-8 pt-8">
        
        {/* HEADER HERO (BRUTALIST) */}
        <div className="mb-8 border-b-4 border-[var(--text-primary)] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-primary)] text-white font-mono font-black text-xs uppercase tracking-widest mb-4">
              <Hammer size={14} />
              <span>LAST PLANNER SYSTEM</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] uppercase tracking-tighter leading-none">
              PLAN SEMANAL
            </h1>
            <p className="font-mono text-xs text-zinc-600 uppercase tracking-widest mt-4 max-w-xl border-l-2 border-[#F97316] pl-3">
              GESTIÓN VISUAL DE CUADRILLAS, RESTRICCIONES (CNC) Y LIBERACIÓN DE TERRENO.
            </p>
          </div>
          <button className="h-12 px-6 bg-[var(--text-primary)] text-white font-mono font-black text-xs uppercase flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Plus size={16} /> NUEVA TAREA
          </button>
        </div>

        {/* ── BENTO GRID KPIs BRUTALIST ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          
          {/* PPC Card (Main KPI) */}
          <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-[#F97316] animate-pulse" />
                <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500">PPC (PLAN COMPLETADO)</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-6xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">
                  {ppc}%
                </span>
              </div>
            </div>
            <div className="mt-8 flex items-center gap-4">
              <div className="flex-1 h-4 bg-zinc-200 border border-[var(--text-primary)] relative">
                <div 
                  style={{ width: `${ppc}%` }}
                  className={cn("absolute top-0 left-0 h-full border-r border-black", ppc >= 80 ? "bg-emerald-500" : ppc >= 50 ? "bg-amber-500" : "bg-red-500")}
                />
              </div>
              <span className="font-mono text-xs font-black uppercase text-zinc-700">
                {ppc >= 80 ? "ÓPTIMO" : ppc >= 50 ? "REGULAR" : "CRÍTICO"}
              </span>
            </div>
          </div>

          {/* Tareas en Terreno */}
          <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500 mb-4 block">TRABAJO EN TERRENO</span>
              <span className="text-6xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">{enCurso}</span>
            </div>
            <div className="mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2 border-amber-500 text-amber-700 bg-amber-50">
              <Activity size={16} /> CUADRILLAS ACTIVAS
            </div>
          </div>

          {/* Restricciones */}
          <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500 mb-4 block">RESTRICCIONES (CNC)</span>
              <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", bloqueadas > 0 ? "text-red-500" : "text-[var(--text-primary)]")}>{bloqueadas}</span>
            </div>
            <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", bloqueadas > 0 ? "border-red-500 text-red-700 bg-red-50" : "border-emerald-500 text-emerald-700 bg-emerald-50")}>
              {bloqueadas > 0 ? <AlertOctagon size={16} /> : <CheckCircle2 size={16} />}
              {bloqueadas > 0 ? "ATENCIÓN REQUERIDA" : "FLUJO DESPEJADO"}
            </div>
          </div>
        </div>

        {/* ── MOBILE CHECKLIST VIEW ── */}
        <div className="md:hidden space-y-6">
          <div className="flex items-center gap-2 border-b-2 border-black pb-2 mb-4">
            <ListTodo size={20} />
            <h2 className="font-mono font-black text-xl uppercase">Checklist Terreno</h2>
          </div>
          
          {tarjetas.filter(t => t.estado !== "TERMINADA").map(tarea => (
            <div key={tarea.id} className={cn("bg-white border-2 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]", 
              tarea.estado === "BLOQUEADA" ? "border-red-500" : "border-black"
            )}>
              <div className="flex justify-between items-start mb-2">
                <h4 className="font-mono text-sm font-black uppercase leading-tight max-w-[75%]">{tarea.nombreTarea}</h4>
                <div className="bg-zinc-100 text-zinc-500 font-mono text-[10px] font-bold px-2 py-1 border border-zinc-300">
                  {tarea.estado}
                </div>
              </div>
              <p className="text-xs font-medium text-zinc-600 mb-4">{tarea.descripcion}</p>
              <div className="flex items-center justify-between border-t border-dashed border-zinc-300 pt-3">
                <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-zinc-500 uppercase">
                  <User size={12}/> {tarea.cuadrilla}
                </div>
                {tarea.estado !== "BLOQUEADA" && (
                  <button 
                    onClick={() => handleMobileMove(tarea.id, tarea.estado)}
                    className="flex items-center gap-1 bg-black text-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                  >
                    Mover <ArrowRight size={12} />
                  </button>
                )}
                {tarea.estado === "BLOQUEADA" && (
                  <button 
                    onClick={() => handleMobileMove(tarea.id, tarea.estado)}
                    className="flex items-center gap-1 bg-white border border-black text-black px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                  >
                    Desbloquear
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* ── KANBAN BOARD (DESKTOP BRUTALIST) ── */}
        <div className="hidden md:flex gap-6 overflow-x-auto pb-8 items-start">
          {columnas.map((columna) => {
            const tareasColumna = tarjetas.filter((t) => t.estado === columna.id);

            return (
              <div
                key={columna.id}
                className="flex flex-col min-w-[320px] max-w-[320px] bg-zinc-100/50 border-2 border-[var(--text-primary)] p-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
              >
                {/* Column Header */}
                <div className="mb-6 border-b-2 border-black pb-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono font-black text-lg uppercase tracking-tighter text-[var(--text-primary)]">
                      {columna.titulo}
                    </h3>
                    <span className="bg-white border-2 border-[var(--text-primary)] w-8 h-8 flex items-center justify-center font-mono font-black text-sm">
                      {tareasColumna.length}
                    </span>
                  </div>
                </div>

                {/* Cards Container */}
                <div
                  className="flex-1 space-y-4 min-h-[500px]"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, columna.id)}
                >
                  {tareasColumna.map((tarea) => (
                    <div
                      key={tarea.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, tarea.id)}
                      className={cn(
                        "bg-white border-2 border-[var(--text-primary)] p-4 cursor-grab active:cursor-grabbing hover:-translate-y-1 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all",
                        tarea.estado === "BLOQUEADA" ? "border-l-8 border-l-red-500" : ""
                      )}
                    >
                      {/* Meta top */}
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest">
                          <ListTodo size={12} />
                          TAREA-{tarea.id.slice(0, 4)}
                        </div>
                        <div className="text-[10px] font-mono font-black bg-zinc-100 px-2 border border-black">
                          {tarea.porcentajeAvance}%
                        </div>
                      </div>

                      {/* Título */}
                      <h4 className="text-sm font-mono font-black uppercase text-[var(--text-primary)] mb-2 leading-tight">
                        {tarea.nombreTarea}
                      </h4>
                      <p className="text-xs text-zinc-600 mb-4 leading-relaxed font-medium line-clamp-3">
                        {tarea.descripcion}
                      </p>

                      {/* CNC */}
                      {tarea.estado === "BLOQUEADA" && tarea.restricciones && tarea.restricciones.length > 0 && (
                        <div className="mb-4">
                          <span className="text-[10px] font-mono font-black uppercase bg-red-100 text-red-700 px-2 py-0.5 border border-red-500 mb-1 inline-block">CNC</span>
                          {tarea.restricciones.map((rest, idx) => (
                            <div key={idx} className="flex items-start gap-1 text-red-600 text-[11px] font-bold">
                              <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                              <span className="leading-tight">{rest}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Footer */}
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-dashed border-zinc-300">
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-zinc-600 uppercase bg-zinc-100 px-2 py-1 border border-zinc-300">
                          <User size={12} />
                          <span className="truncate max-w-[100px]">{tarea.cuadrilla}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-zinc-500 uppercase">
                          <Clock size={12} />
                          {tarea.fechaFinPropuesta}
                        </div>
                      </div>
                    </div>
                  ))}

                  {tareasColumna.length === 0 && (
                    <div className="h-28 border-2 border-dashed border-zinc-300 flex flex-col items-center justify-center text-zinc-400 gap-2">
                      <KanbanSquare size={24} />
                      <span className="text-xs font-mono font-bold uppercase">Vacío</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <MobileFieldNav projectId={projectId} />
    </div>
  );
}
