"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import { useAuth } from "@/contexts/AuthContext";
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
  ArrowRight,
  X
} from "lucide-react";
import { TarjetaLean, EstadoTarjetaLean } from "@/types/leanTypes";
import {
  getTarjetasLean,
  moverTarjetaLean,
  asignarResponsableTarjeta,
  crearTarjetaLean,
} from "@/lib/services/leanService";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";

interface MiembroAsignable {
  uid: string;
  nombre: string;
}

interface TareaGanttOpcion {
  id: string;
  nombre: string;
}

const inputClase =
  "w-full text-sm px-3 py-2 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] text-[var(--text-primary)] font-mono outline-none focus:border-[var(--primary)]";
const labelClase =
  "block text-[10px] font-mono font-black uppercase tracking-widest text-[var(--text-muted)] mb-1.5";

export default function PlanSemanalPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const { activeProject } = useProject();

  const { sesion } = useAuth();

  const [tarjetas, setTarjetas] = useState<TarjetaLean[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Responsable por tarjeta (auditoría 24-sep-2026: TarjetaLean no tenía
  // ningún campo de responsable — no había forma de decir "esta tarea es de
  // Juan" dentro del sistema) ──
  const [miembros, setMiembros] = useState<MiembroAsignable[]>([]);
  const [asignandoId, setAsignandoId] = useState<string | null>(null);

  // ── Nueva Tarea (auditoría 24-sep-2026: el botón existía pero sin
  // ninguna acción — no había forma de crear una tarjeta desde la UI) ──
  const [mostrarModalNueva, setMostrarModalNueva] = useState(false);
  const [tareasGantt, setTareasGantt] = useState<TareaGanttOpcion[]>([]);
  const [guardandoNueva, setGuardandoNueva] = useState(false);
  const [nuevaTarea, setNuevaTarea] = useState({
    tareaGanttId: "",
    nombreTarea: "",
    descripcion: "",
    cuadrilla: "",
    fechaInicioPropuesta: "",
    fechaFinPropuesta: "",
  });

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

  useEffect(() => {
    async function cargarTareasGantt() {
      if (!projectId) return;
      try {
        const snap = await getDocs(collection(db, "proyectos", projectId, "cronograma"));
        setTareasGantt(
          snap.docs.map((d) => ({ id: d.id, nombre: (d.data().nombre as string) ?? d.id })),
        );
      } catch (error) {
        console.error("Error cargando tareas de Gantt", error);
      }
    }
    cargarTareasGantt();
  }, [projectId]);

  // Miembros de la organización para el selector de responsable (mismo
  // patrón de resolución de nombre que configuracion/equipo).
  useEffect(() => {
    async function cargarMiembros() {
      const orgId = sesion?.organizationId;
      if (!orgId) return;
      try {
        const data = await organizacionRepository.getPerfil(orgId);
        const membersMap = (data?.members ?? {}) as Record<string, string>;
        const resueltos = await Promise.all(
          Object.keys(membersMap).map(async (uid) => {
            try {
              const userDoc = await getDoc(doc(db, "usuarios", uid));
              const nombre = userDoc.exists()
                ? (userDoc.data().displayName as string) ?? (userDoc.data().email as string) ?? uid
                : uid;
              return { uid, nombre };
            } catch {
              return { uid, nombre: uid };
            }
          }),
        );
        setMiembros(resueltos);
      } catch (error) {
        console.error("Error cargando miembros para asignación", error);
      }
    }
    cargarMiembros();
  }, [sesion?.organizationId]);

  const handleAsignar = async (tarjeta: TarjetaLean, miembro: MiembroAsignable | null) => {
    setAsignandoId(null);
    const previo = tarjeta.asignadoA;
    setTarjetas((prev) =>
      prev.map((t) =>
        t.id === tarjeta.id
          ? { ...t, asignadoA: miembro ? { uid: miembro.uid, nombre: miembro.nombre } : undefined }
          : t,
      ),
    );
    try {
      await asignarResponsableTarjeta(
        projectId,
        tarjeta.id,
        miembro ? { uid: miembro.uid, nombre: miembro.nombre } : null,
      );
    } catch (error) {
      console.error("Error asignando responsable", error);
      toast.error("No se pudo asignar el responsable.");
      setTarjetas((prev) =>
        prev.map((t) => (t.id === tarjeta.id ? { ...t, asignadoA: previo } : t)),
      );
    }
  };

  const abrirModalNueva = () => {
    setNuevaTarea({
      tareaGanttId: "",
      nombreTarea: "",
      descripcion: "",
      cuadrilla: "",
      fechaInicioPropuesta: new Date().toISOString().slice(0, 10),
      fechaFinPropuesta: "",
    });
    setMostrarModalNueva(true);
  };

  const handleCrearTarjeta = async () => {
    if (!nuevaTarea.nombreTarea.trim()) {
      toast.error("La tarea necesita un nombre.");
      return;
    }
    if (!nuevaTarea.fechaInicioPropuesta || !nuevaTarea.fechaFinPropuesta) {
      toast.error("Indica fecha de inicio y término propuestas.");
      return;
    }
    setGuardandoNueva(true);
    try {
      await crearTarjetaLean(projectId, {
        tareaGanttId: nuevaTarea.tareaGanttId || "sin-vincular",
        nombreTarea: nuevaTarea.nombreTarea.trim(),
        descripcion: nuevaTarea.descripcion.trim(),
        estado: "POR_HACER",
        cuadrilla: nuevaTarea.cuadrilla.trim() || "Sin cuadrilla",
        fechaInicioPropuesta: nuevaTarea.fechaInicioPropuesta,
        fechaFinPropuesta: nuevaTarea.fechaFinPropuesta,
        porcentajeAvance: 0,
      });
      setTarjetas(await getTarjetasLean(projectId));
      setMostrarModalNueva(false);
      toast.success("Tarea creada.");
    } catch (error) {
      console.error("Error creando tarjeta Lean", error);
      toast.error("No se pudo crear la tarea.");
    } finally {
      setGuardandoNueva(false);
    }
  };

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
      <div className="min-h-[50dvh] py-24 px-4 bg-[var(--bg-base)] flex justify-center items-center">
        <div className="font-mono font-black uppercase text-2xl animate-pulse text-[var(--text-primary)] text-center">
          CARGANDO PLAN SEMANAL...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-elevated)] pb-24 font-sans selection:bg-[var(--primary)] selection:text-[var(--bg-surface)]">
      <div className="max-w-[1600px] mx-auto w-full px-4 @3xl:px-8 pt-8">
        
        {/* HEADER HERO (BRUTALIST) */}
        <div className="mb-8 border-b-4 border-[var(--text-primary)] pb-6 flex flex-col @3xl:flex-row @3xl:items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-black text-xs uppercase tracking-widest mb-4">
              <Hammer size={14} />
              <span>LAST PLANNER SYSTEM</span>
            </div>
            <h1 className="text-4xl @3xl:text-6xl break-words font-black text-[var(--text-primary)] uppercase tracking-tighter leading-none">
              PLAN SEMANAL
            </h1>
            <p className="font-mono text-xs text-[var(--text-secondary)] uppercase tracking-widest mt-4 max-w-xl border-l-2 border-[var(--primary)] pl-3">
              GESTIÓN VISUAL DE CUADRILLAS, RESTRICCIONES (CNC) Y LIBERACIÓN DE TERRENO.
            </p>
          </div>
          <button onClick={abrirModalNueva} className="h-12 px-6 shrink-0 self-start @3xl:self-auto whitespace-nowrap bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-black text-xs uppercase flex items-center justify-center gap-2 hover:brightness-110 transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Plus size={16} /> NUEVA TAREA
          </button>
        </div>

        {/* ── BENTO GRID KPIs BRUTALIST ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 gap-6 mb-10">
          
          {/* PPC Card (Main KPI) */}
          <div className="@xl:col-span-2 @3xl:col-span-1 min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-[var(--primary)] animate-pulse" />
                <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)]">PPC (PLAN COMPLETADO)</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-6xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">
                  {ppc}%
                </span>
              </div>
            </div>
            <div className="mt-8 flex items-center gap-4">
              <div className="flex-1 h-4 bg-[var(--border-subtle)] border border-[var(--text-primary)] relative">
                <div 
                  style={{ width: `${ppc}%` }}
                  className={cn("absolute top-0 left-0 h-full border-r border-[var(--text-primary)]", ppc >= 80 ? "bg-[var(--status-success)]" : ppc >= 50 ? "bg-[var(--status-warning)]" : "bg-[var(--status-error)]")}
                />
              </div>
              <span className="font-mono text-xs font-black uppercase text-[var(--text-secondary)]">
                {ppc >= 80 ? "ÓPTIMO" : ppc >= 50 ? "REGULAR" : "CRÍTICO"}
              </span>
            </div>
          </div>

          {/* Tareas en Terreno */}
          <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block">TRABAJO EN TERRENO</span>
              <span className="text-6xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">{enCurso}</span>
            </div>
            <div className="mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2 border-[var(--status-warning)] text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]">
              <Activity size={16} /> CUADRILLAS ACTIVAS
            </div>
          </div>

          {/* Restricciones */}
          <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block">RESTRICCIONES (CNC)</span>
              <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", bloqueadas > 0 ? "text-[var(--status-error)]" : "text-[var(--text-primary)]")}>{bloqueadas}</span>
            </div>
            <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", bloqueadas > 0 ? "border-[var(--status-error)] text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]" : "border-[var(--status-success)] text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]")}>
              {bloqueadas > 0 ? <AlertOctagon size={16} /> : <CheckCircle2 size={16} />}
              {bloqueadas > 0 ? "ATENCIÓN REQUERIDA" : "FLUJO DESPEJADO"}
            </div>
          </div>
        </div>

        {/* ── MOBILE CHECKLIST VIEW ── */}
        <div className="md:hidden space-y-6">
          <div className="flex items-center gap-2 border-b-2 border-[var(--text-primary)] pb-2 mb-4">
            <ListTodo size={20} />
            <h2 className="font-mono font-black text-xl uppercase">Checklist Terreno</h2>
          </div>
          
          {tarjetas.filter(t => t.estado !== "TERMINADA").map(tarea => (
            <div key={tarea.id} className={cn("bg-[var(--bg-surface)] border-2 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]", 
              tarea.estado === "BLOQUEADA" ? "border-[var(--status-error)]" : "border-[var(--text-primary)]"
            )}>
              <div className="flex justify-between items-start gap-2 mb-2">
                <h4 className="font-mono text-sm font-black uppercase leading-tight max-w-[75%] min-w-0 break-words">{tarea.nombreTarea}</h4>
                <div className="bg-[var(--bg-base)] text-[var(--text-muted)] font-mono text-[10px] font-bold px-2 py-1 border border-[var(--border-default)]">
                  {tarea.estado}
                </div>
              </div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-4">{tarea.descripcion}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--border-default)] pt-3">
                <div className="flex flex-col gap-1 font-mono text-[10px] font-bold text-[var(--text-muted)] uppercase min-w-0">
                  <span className="flex items-center gap-1"><User size={12}/> {tarea.cuadrilla}</span>
                  <span className={cn("truncate", tarea.asignadoA ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]")}>
                    Resp.: {tarea.asignadoA?.nombre ?? "sin asignar"}
                  </span>
                </div>
                {tarea.estado !== "BLOQUEADA" && (
                  <button 
                    onClick={() => handleMobileMove(tarea.id, tarea.estado)}
                    className="flex items-center gap-1 bg-[var(--text-primary)] text-[var(--bg-surface)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                  >
                    Mover <ArrowRight size={12} />
                  </button>
                )}
                {tarea.estado === "BLOQUEADA" && (
                  <button 
                    onClick={() => handleMobileMove(tarea.id, tarea.estado)}
                    className="flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--text-primary)] text-[var(--text-primary)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                  >
                    Desbloquear
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* ── KANBAN BOARD (DESKTOP BRUTALIST) ── */}
        <div className="hidden md:flex gap-6 overflow-x-auto snap-x pb-8 items-start">
          {columnas.map((columna) => {
            const tareasColumna = tarjetas.filter((t) => t.estado === columna.id);

            return (
              <div
                key={columna.id}
                className="flex flex-col shrink-0 snap-start min-w-[320px] max-w-[320px] bg-[color-mix(in_srgb,var(--bg-base)_50%,transparent)] border-2 border-[var(--text-primary)] p-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
              >
                {/* Column Header */}
                <div className="mb-6 border-b-2 border-[var(--text-primary)] pb-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono font-black text-lg uppercase tracking-tighter text-[var(--text-primary)]">
                      {columna.titulo}
                    </h3>
                    <span className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] w-8 h-8 flex items-center justify-center font-mono font-black text-sm">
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
                        "bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4 cursor-grab active:cursor-grabbing hover:-translate-y-1 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all",
                        tarea.estado === "BLOQUEADA" ? "border-l-8 border-l-red-500" : ""
                      )}
                    >
                      {/* Meta top */}
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">
                          <ListTodo size={12} />
                          TAREA-{tarea.id.slice(0, 4)}
                        </div>
                        <div className="text-[10px] font-mono font-black bg-[var(--bg-base)] px-2 border border-[var(--text-primary)]">
                          {tarea.porcentajeAvance}%
                        </div>
                      </div>

                      {/* Título */}
                      <h4 className="text-sm font-mono font-black uppercase text-[var(--text-primary)] mb-2 leading-tight">
                        {tarea.nombreTarea}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed font-medium line-clamp-3">
                        {tarea.descripcion}
                      </p>

                      {/* CNC */}
                      {tarea.estado === "BLOQUEADA" && tarea.restricciones && tarea.restricciones.length > 0 && (
                        <div className="mb-4">
                          <span className="text-[10px] font-mono font-black uppercase bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] px-2 py-0.5 border border-[var(--status-error)] mb-1 inline-block">CNC</span>
                          {tarea.restricciones.map((rest, idx) => (
                            <div key={idx} className="flex items-start gap-1 text-[var(--status-error)] text-[11px] font-bold">
                              <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                              <span className="leading-tight">{rest}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Footer */}
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-dashed border-[var(--border-default)]">
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-[var(--text-secondary)] uppercase bg-[var(--bg-base)] px-2 py-1 border border-[var(--border-default)]">
                          <User size={12} />
                          <span className="truncate max-w-[100px]">{tarea.cuadrilla}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase">
                          <Clock size={12} />
                          {tarea.fechaFinPropuesta}
                        </div>
                      </div>

                      {/* Responsable */}
                      <div className="mt-2" onMouseDown={(e) => e.stopPropagation()}>
                        {asignandoId === tarea.id ? (
                          <select
                            autoFocus
                            className="w-full text-[10px] font-mono font-bold uppercase border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] px-2 py-1"
                            value={tarea.asignadoA?.uid ?? ""}
                            onBlur={() => setAsignandoId(null)}
                            onChange={(e) => {
                              const m = miembros.find((x) => x.uid === e.target.value) ?? null;
                              handleAsignar(tarea, m);
                            }}
                          >
                            <option value="">Sin responsable</option>
                            {miembros.map((m) => (
                              <option key={m.uid} value={m.uid}>{m.nombre}</option>
                            ))}
                          </select>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAsignandoId(tarea.id)}
                            className={cn(
                              "w-full text-left text-[10px] font-mono font-bold uppercase px-2 py-1 border truncate",
                              tarea.asignadoA
                                ? "border-[var(--text-primary)] text-[var(--text-primary)] bg-[var(--bg-surface)]"
                                : "border-dashed border-[var(--border-strong)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
                            )}
                          >
                            Resp.: {tarea.asignadoA?.nombre ?? "asignar responsable"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {tareasColumna.length === 0 && (
                    <div className="h-28 border-2 border-dashed border-[var(--border-default)] flex flex-col items-center justify-center text-[var(--text-muted)] gap-2">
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
      {/* ── MODAL NUEVA TAREA ── */}
      {mostrarModalNueva && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[color-mix(in_srgb,var(--ink)_50%,transparent)] p-0 sm:p-4"
          onClick={() => setMostrarModalNueva(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[var(--text-primary)] pb-3 mb-5">
              <h2 className="font-mono font-black text-lg uppercase tracking-tighter">Nueva Tarea</h2>
              <button onClick={() => setMostrarModalNueva(false)} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className={labelClase}>Vincular a tarea del Gantt (opcional)</label>
                <select
                  className={inputClase}
                  value={nuevaTarea.tareaGanttId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const t = tareasGantt.find((x) => x.id === id);
                    setNuevaTarea((p) => ({
                      ...p,
                      tareaGanttId: id,
                      nombreTarea: p.nombreTarea || t?.nombre || "",
                    }));
                  }}
                >
                  <option value="">Sin vincular</option>
                  {tareasGantt.map((t) => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClase}>Nombre de la tarea</label>
                <input
                  className={inputClase}
                  value={nuevaTarea.nombreTarea}
                  onChange={(e) => setNuevaTarea((p) => ({ ...p, nombreTarea: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClase}>Descripción</label>
                <textarea
                  rows={3}
                  className={inputClase}
                  value={nuevaTarea.descripcion}
                  onChange={(e) => setNuevaTarea((p) => ({ ...p, descripcion: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClase}>Cuadrilla</label>
                <input
                  className={inputClase}
                  value={nuevaTarea.cuadrilla}
                  onChange={(e) => setNuevaTarea((p) => ({ ...p, cuadrilla: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClase}>Inicio propuesto</label>
                  <input
                    type="date"
                    className={inputClase}
                    value={nuevaTarea.fechaInicioPropuesta}
                    onChange={(e) => setNuevaTarea((p) => ({ ...p, fechaInicioPropuesta: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={labelClase}>Término propuesto</label>
                  <input
                    type="date"
                    className={inputClase}
                    value={nuevaTarea.fechaFinPropuesta}
                    onChange={(e) => setNuevaTarea((p) => ({ ...p, fechaFinPropuesta: e.target.value }))}
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
              <button
                onClick={() => setMostrarModalNueva(false)}
                className="h-11 px-5 border-2 border-[var(--text-primary)] font-mono font-black text-xs uppercase"
              >
                Cancelar
              </button>
              <button
                onClick={handleCrearTarjeta}
                disabled={guardandoNueva}
                className="h-11 px-5 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-black text-xs uppercase shadow-[4px_4px_0px_0px_#F97316] disabled:opacity-50"
              >
                {guardandoNueva ? "Guardando..." : "Crear Tarea"}
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileFieldNav projectId={projectId} />
    </div>
  );
}
