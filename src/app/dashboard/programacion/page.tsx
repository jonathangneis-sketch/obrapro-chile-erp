"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { db } from "@/lib/firebase";
import {
  DashboardRepository,
  type DashboardProyectoDoc,
} from "@/lib/repositories/DashboardRepository";
import { useAuth } from "@/contexts/AuthContext";
import {
  CalendarDays,
  Building2,
  ChevronRight,
  Loader2,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
} from "lucide-react";
import Link from "next/link";

interface ProyectoGantt {
  id: string;
  nombre: string;
  avance: number;
  estado: string;
  fechaInicio?: string;
  fechaTermino?: string;
  presupuestoTotal: number;
}

const ESTADO_CONFIG: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  activo: {
    label: "En ejecución",
    color: "#059669",
    bg: "rgba(5,150,105,0.10)",
  },
  en_progreso: {
    label: "En ejecución",
    color: "#059669",
    bg: "rgba(5,150,105,0.10)",
  },
  pausado: { label: "Pausado", color: "#D97706", bg: "rgba(217,119,6,0.10)" },
  completado: {
    label: "Completado",
    color: "#2D6BE4",
    bg: "rgba(45,107,228,0.10)",
  },
  planificacion: {
    label: "Planificación",
    color: "#7C3AED",
    bg: "rgba(124,58,237,0.10)",
  },
};

function estadoCfg(e: string) {
  return (
    ESTADO_CONFIG[e] ?? {
      label: e,
      color: "var(--text-muted)",
      bg: "var(--bg-elevated)",
    }
  );
}

function BarraAvance({ valor, color }: { valor: number; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div
        style={{
          flex: 1,
          height: 6,
          background: "var(--bg-elevated)",
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(valor, 100)}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          style={{ height: "100%", background: color, borderRadius: 99 }}
        />
      </div>
      <span
        style={{
          fontSize: "11px",
          fontWeight: 800,
          color: "var(--text-secondary)",
          fontFamily: "var(--font-mono)",
          width: 36,
        }}
      >
        {valor.toFixed(0)}%
      </span>
    </div>
  );
}

export default function ProgramacionPage() {
  const { user, sesion } = useAuth();
  const [proyectos, setProyectos] = useState<ProyectoGantt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sesion?.organizationId || user?.isAnonymous) {
      setLoading(false);
      return;
    }

    const fetchProyectos = async () => {
      try {
        const snapDocs =
          await DashboardRepository.getDashboardProyectos<DashboardProyectoDoc>(
            sesion.organizationId,
          );
        const lista: ProyectoGantt[] = snapDocs.map((d) => ({
          id: d.id,
          nombre: d.nombre ?? "Sin nombre",
          avance: d.avance ?? 0,
          estado: d.estado ?? "planificacion",
          fechaInicio: d.fechaInicio,
          fechaTermino: d.fechaTermino,
          presupuestoTotal: d.presupuestoTotal ?? 0,
        }));
        // Activos primero, luego por avance descendente
        lista.sort((a, b) => {
          const prioridad = (s: string) =>
            s === "activo" || s === "en_progreso" ? 0 : s === "pausado" ? 1 : 2;
          return (
            prioridad(a.estado) - prioridad(b.estado) || b.avance - a.avance
          );
        });
        setProyectos(lista);
      } catch {
        // Reglas no desplegadas → lista vacía
      } finally {
        setLoading(false);
      }
    };

    fetchProyectos();
  }, [sesion, user]);

  const activos = proyectos.filter(
    (p) => p.estado === "activo" || p.estado === "en_progreso",
  ).length;
  const avanceProm = proyectos.length
    ? proyectos.reduce((s, p) => s + p.avance, 0) / proyectos.length
    : 0;
  const enRiesgo = proyectos.filter(
    (p) =>
      p.avance < 30 && (p.estado === "activo" || p.estado === "en_progreso"),
  ).length;

  return (
    <div style={{ padding: "28px 32px", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ marginBottom: 28 }}
      >
        <div
          style={{
            fontSize: "10px",
            fontWeight: 800,
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            marginBottom: 6,
          }}
        >
          Módulo
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <h1
              style={{
                fontSize: "24px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.03em",
              }}
            >
              Programación de Obras
            </h1>
            <p
              style={{
                fontSize: "12px",
                color: "var(--text-muted)",
                marginTop: 4,
              }}
            >
              Vista global de programación — selecciona un proyecto para abrir
              su Gantt CPM
            </p>
          </div>
          <Link
            href="/dashboard/proyectos/nuevo"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 16px",
              background: "var(--primary)",
              color: "#fff",
              borderRadius: 9,
              textDecoration: "none",
              fontSize: "12px",
              fontWeight: 700,
            }}
          >
            <Plus size={14} /> Nuevo Proyecto
          </Link>
        </div>
      </motion.div>

      {/* KPIs resumen */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06 }}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginBottom: 28,
        }}
      >
        {[
          {
            label: "Proyectos en Ejecución",
            value: activos,
            icon: TrendingUp,
            color: "#2D6BE4",
          },
          {
            label: "Avance Promedio",
            value: `${avanceProm.toFixed(1)}%`,
            icon: CalendarDays,
            color: "#059669",
          },
          {
            label: "Total de Proyectos",
            value: proyectos.length,
            icon: Building2,
            color: "#7C3AED",
          },
          {
            label: "Proyectos en Riesgo",
            value: enRiesgo,
            icon: AlertCircle,
            color: enRiesgo > 0 ? "#DC2626" : "#059669",
          },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 12,
              padding: "18px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 7,
                  background: `${k.color}18`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <k.icon size={15} color={k.color} />
              </div>
              <span
                style={{
                  fontSize: "9.5px",
                  fontWeight: 800,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                {k.label}
              </span>
            </div>
            <div
              style={{
                fontSize: "26px",
                fontWeight: 900,
                color: "var(--text-primary)",
                fontFamily: "var(--font-mono)",
                letterSpacing: "-0.02em",
              }}
            >
              {k.value}
            </div>
          </div>
        ))}
      </motion.div>

      {/* Lista de proyectos */}
      {loading ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "60px 0",
          }}
        >
          <Loader2
            size={28}
            color="var(--text-muted)"
            style={{ animation: "spin 1s linear infinite" }}
          />
        </div>
      ) : proyectos.length === 0 ? (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-default)",
            borderRadius: 14,
            padding: "60px 32px",
            textAlign: "center",
          }}
        >
          <CalendarDays
            size={40}
            color="var(--text-muted)"
            style={{ margin: "0 auto 14px" }}
          />
          <div
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "var(--text-secondary)",
              marginBottom: 8,
            }}
          >
            Sin proyectos programados
          </div>
          <p
            style={{
              fontSize: "12px",
              color: "var(--text-muted)",
              maxWidth: 320,
              margin: "0 auto 20px",
            }}
          >
            Crea un proyecto y activa su Gantt desde la pestaña de Programación
            del proyecto.
          </p>
          <Link
            href="/dashboard/proyectos/nuevo"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 16px",
              background: "var(--primary)",
              color: "#fff",
              borderRadius: 8,
              textDecoration: "none",
              fontSize: "12px",
              fontWeight: 700,
            }}
          >
            <Plus size={14} /> Crear Proyecto
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {/* Cabecera tabla */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 120px 200px 90px 120px",
              padding: "8px 20px",
              gap: 16,
            }}
          >
            {["Proyecto", "Estado", "Avance", "Inicio", ""].map((h, i) => (
              <span
                key={i}
                style={{
                  fontSize: "9.5px",
                  fontWeight: 900,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                {h}
              </span>
            ))}
          </div>

          {proyectos.map((p, i) => {
            const cfg = estadoCfg(p.estado);
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <div
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 10,
                    padding: "16px 20px",
                    display: "grid",
                    gridTemplateColumns: "1fr 120px 200px 90px 120px",
                    alignItems: "center",
                    gap: 16,
                    transition: "border-color 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.borderColor =
                      "var(--primary)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.borderColor =
                      "var(--border-subtle)";
                  }}
                >
                  {/* Nombre */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 8,
                        background: "var(--primary-muted)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Building2 size={17} color="var(--primary)" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {p.nombre}
                      </div>
                      <div
                        style={{
                          fontSize: "10px",
                          color: "var(--text-muted)",
                          marginTop: 2,
                        }}
                      >
                        {p.presupuestoTotal > 0
                          ? `$${(p.presupuestoTotal / 1_000_000).toFixed(1)}M`
                          : "Sin presupuesto"}
                      </div>
                    </div>
                  </div>

                  {/* Estado */}
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 800,
                      padding: "3px 8px",
                      borderRadius: 4,
                      letterSpacing: "0.04em",
                      background: cfg.bg,
                      color: cfg.color,
                      width: "fit-content",
                    }}
                  >
                    {cfg.label}
                  </span>

                  {/* Avance */}
                  <BarraAvance valor={p.avance} color={cfg.color} />

                  {/* Fecha inicio */}
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Clock size={12} color="var(--text-muted)" />
                    <span
                      style={{
                        fontSize: "11px",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {p.fechaInicio
                        ? new Date(p.fechaInicio).toLocaleDateString("es-CL")
                        : "—"}
                    </span>
                  </div>

                  {/* Acciones */}
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      justifyContent: "flex-end",
                    }}
                  >
                    <Link
                      href={`/dashboard/proyectos/${p.id}/programacion`}
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: "var(--primary)",
                        textDecoration: "none",
                        padding: "5px 12px",
                        borderRadius: 6,
                        border: "1px solid var(--primary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) => {
                        (
                          e.currentTarget as HTMLAnchorElement
                        ).style.background = "var(--primary-muted)";
                      }}
                      onMouseLeave={(e) => {
                        (
                          e.currentTarget as HTMLAnchorElement
                        ).style.background = "transparent";
                      }}
                    >
                      Abrir Gantt <ChevronRight size={12} />
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Nota sobre motor CPM */}
      {proyectos.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          style={{
            marginTop: 20,
            padding: "12px 18px",
            background: "rgba(45,107,228,0.06)",
            border: "1px solid rgba(45,107,228,0.18)",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <CheckCircle2 size={15} color="#2D6BE4" />
          <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
            Cada proyecto tiene su <strong>Gantt CPM</strong> con ruta crítica,
            simulación de atrasos y curva S. Abre el Gantt de un proyecto para
            ver las tareas y dependencias.
          </span>
        </motion.div>
      )}
    </div>
  );
}
