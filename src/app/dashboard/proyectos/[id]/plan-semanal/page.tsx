"use client";
import { toast } from "sonner";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import { useAuth } from "@/contexts/AuthContext";
import { KPIDashboardHeader } from "@/components/ui/KPIDashboardHeader";
import {
  CheckCircle2,
  AlertOctagon,
  Clock,
  MoreHorizontal,
  Hammer,
  AlertTriangle,
  User,
  Plus,
} from "lucide-react";
import { TarjetaLean, EstadoTarjetaLean, ColumnaLean } from "@/types/leanTypes";
import {
  getTarjetasLean,
  moverTarjetaLean,
} from "@/lib/services/leanService";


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
        // Sin tarjetas → estado vacío honesto (antes se cargaban 3 tarjetas
        // mock con cuadrillas/fechas/avance inventados). Nunca datos falsos.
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
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Necesario para permitir el onDrop
  };

  const handleDrop = async (
    e: React.DragEvent,
    nuevoEstado: EstadoTarjetaLean,
  ) => {
    e.preventDefault();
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
      // Intentamos en BD
      await moverTarjetaLean(
        projectId,
        tarjetaId,
        tarjeta.tareaGanttId,
        nuevoEstado,
      );
    } catch (error) {
      console.error("Error moviendo tarjeta", error);
      toast.error("Ocurrió un error en la operación.");
      // Revert si falla (por ejemplo si hay permisos faltantes)
      setTarjetas(previousState);
    }
  };


  // KPI logic
  const totalTarjetas = tarjetas.length;
  const terminadas = tarjetas.filter((t) => t.estado === "TERMINADA").length;
  const bloqueadas = tarjetas.filter((t) => t.estado === "BLOQUEADA").length;
  const pacCumplido =
    totalTarjetas === 0 ? 0 : Math.round((terminadas / totalTarjetas) * 100);

  // Column definitions
  const columnas: {
    id: EstadoTarjetaLean;
    titulo: string;
    color: string;
    bgCol: string;
  }[] = [
    {
      id: "POR_HACER",
      titulo: "Por Hacer (Lookahead)",
      color: "var(--text-secondary)",
      bgCol: "var(--bg-surface)",
    },
    {
      id: "EN_CURSO",
      titulo: "En Curso (Terreno)",
      color: "#FF6B00",
      bgCol: "#FF6B0010",
    },
    {
      id: "BLOQUEADA",
      titulo: "Restricciones (Bloqueos)",
      color: "#EF4444",
      bgCol: "#EF444410",
    },
    {
      id: "TERMINADA",
      titulo: "Terminado (Para Libro/Estado Pago)",
      color: "#10B981",
      bgCol: "#10B98110",
    },
  ];

  return (
    <div
      className="min-h-screen p-4 md:p-8 space-y-6"
      style={{ background: "transparent" }}
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[var(--accent)] mb-2">
            <Hammer size={12} />
            <span>Terreno / {activeProject?.nombre || "Proyecto"}</span>
          </div>
          <h1
            className="text-3xl font-extrabold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Plan Semanal (Last Planner)
          </h1>
          <p
            className="text-[14px] mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Proyección Lookahead y gestión de terreno. Las tarjetas actualizan
            el Gantt.
          </p>
        </div>
        <div className="flex gap-3">
          <button className="h-10 px-4 rounded-[12px] font-bold text-[13px] text-[var(--text-primary)] flex items-center gap-2 bg-gradient-to-r from-[#FF8A00] to-[#E55A00] shadow-[0_4px_14px_rgba(255,107,0,0.3)] hover:scale-[1.02] transition-transform">
            <Plus size={16} />
            Crear Tarjeta Manual
          </button>
        </div>
      </div>

      {/* KPIs and Board */}
      <KPIDashboardHeader
        title="Estado de Terreno"
        kpis={[
          {
            title: "PAC (Plan de Aseguramiento)",
            value: `${pacCumplido}%`,
            description:
              pacCumplido >= 80 ? "+ Cumplimiento Ideal" : "- Bajo lo esperado",
            status: pacCumplido >= 80 ? "success" : "warning",
            icon: <CheckCircle2 size={24} />,
          },
          {
            title: "Tarjetas Activas",
            value: tarjetas
              .filter(
                (t) => t.estado === "EN_CURSO" || t.estado === "POR_HACER",
              )
              .length.toString(),
            description: "En Terreno",
            status: "neutral",
            icon: <Clock size={24} />,
          },
          {
            title: "Restricciones",
            value: bloqueadas.toString(),
            description:
              bloqueadas > 0 ? "¡Requiere acción ITO!" : "Camino despejado",
            status: bloqueadas === 0 ? "success" : "error",
            icon: <AlertOctagon size={24} />,
          },
        ]}
      >
        {/* Kanban Board */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start overflow-x-auto pb-8">
          {columnas.map((columna) => {
            const tareasColumna = tarjetas.filter(
              (t) => t.estado === columna.id,
            );

            return (
              <div
                key={columna.id}
                className="flex flex-col min-w-[280px] rounded-[24px] p-4"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between mb-4 px-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: columna.color }}
                    />
                    <span
                      className="text-[13px] font-bold tracking-tight"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {columna.titulo}
                    </span>
                  </div>
                  <div
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: columna.bgCol, color: columna.color }}
                  >
                    {tareasColumna.length}
                  </div>
                </div>

                {/* Cards Container */}
                <div
                  className="space-y-3 min-h-[500px]"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, columna.id)}
                >
                  {tareasColumna.map((tarea) => (
                    <div
                      key={tarea.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, tarea.id)}
                      className="p-4 rounded-[16px] cursor-grab active:cursor-grabbing hover:-translate-y-1 transition-transform relative group"
                      style={{
                        background: "var(--bg-surface)",
                        border:
                          tarea.estado === "BLOQUEADA"
                            ? "1px solid #EF444450"
                            : "1px solid var(--border-default)",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.03)",
                      }}
                    >
                      {/* Badge % Avance */}
                      <div className="absolute top-4 right-4 flex gap-1">
                        <span
                          className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md"
                          style={{
                            background: "var(--bg-base)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {tarea.porcentajeAvance}%
                        </span>
                      </div>

                      <h4
                        className="text-[14px] font-bold pr-10 mb-1 leading-tight"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {tarea.nombreTarea}
                      </h4>

                      <p
                        className="text-[12px] mb-3 line-clamp-2"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {tarea.descripcion}
                      </p>

                      {/* Restricciones si está bloqueada */}
                      {tarea.estado === "BLOQUEADA" && tarea.restricciones && (
                        <div className="mb-3 space-y-1">
                          {tarea.restricciones.map((rest, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-1.5 bg-red-500/10 text-red-500 text-[11px] font-semibold px-2 py-1 rounded-md"
                            >
                              <AlertTriangle
                                size={12}
                                className="flex-shrink-0 mt-0.5"
                              />
                              <span>{rest}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div
                        className="flex items-center gap-1.5 mb-3 text-[11px] font-medium"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <User size={12} />
                        <span className="truncate">{tarea.cuadrilla}</span>
                      </div>

                      {/* Footer Tarjeta */}
                      <div
                        className="flex items-center justify-between mt-4 pt-3"
                        style={{ borderTop: "1px dashed var(--border-subtle)" }}
                      >
                        <div
                          className="flex items-center gap-1.5 text-[10px] font-bold"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Clock size={12} />
                          <span>Fin: {tarea.fechaFinPropuesta}</span>
                        </div>

                        <button
                          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] transition-colors"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </div>
                    </div>
                  ))}

                  {tareasColumna.length === 0 && (
                    <div
                      className="h-24 rounded-[12px] border-2 border-dashed flex items-center justify-center text-[12px] font-medium"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-muted)",
                      }}
                    >
                      Arrastrar tarea aquí
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </KPIDashboardHeader>
    </div>
  );
}
