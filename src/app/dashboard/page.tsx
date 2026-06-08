"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Bell, Search, ChevronDown, Building2, MapPin, User, Calendar, HardHat } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { KpiFooter,         type KpiFooterProps }         from "@/components/dashboard/KpiFooter";
import { ModuleProgress,    type ModuleProgressProps }    from "@/components/dashboard/ModuleProgress";
import { ActiveAlerts,      type AlertItem }              from "@/components/dashboard/ActiveAlerts";
import { UpcomingActivities, type ActivityItem }          from "@/components/dashboard/UpcomingActivities";
import { ProjectViewer }       from "@/components/dashboard/ProjectViewer";
import { AcademiaIA }          from "@/components/dashboard/AcademiaIA";
import { QuickAccess }         from "@/components/dashboard/QuickAccess";

// ─────────────────────────────────────────────────────────────────────────────
// Shared styles
// ─────────────────────────────────────────────────────────────────────────────

const glassCard: React.CSSProperties = {
  background: "rgba(255,255,255,0.92)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(226,232,240,0.8)",
  borderRadius: "12px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
};

// ─────────────────────────────────────────────────────────────────────────────
// Tipos locales de módulos (mirror de lo que guarda cada página)
// ─────────────────────────────────────────────────────────────────────────────

interface ProyectoActivo {
  id: string;
  nombre: string;
  cliente?: string;
  direccion?: string;
  tipo?: string;
  inicio?: string;
  termino?: string;
  jefe?: string;
  estado?: string;
  region?: string;
}

interface TareaRaw {
  id: string;
  nombre: string;
  inicio: string;        // serializado como string al salvar
  duracion: number;
  dependencias: string[];
  responsable?: string;
  avance: number;
}

type EstadoTramite = "pendiente" | "en_tramitacion" | "aprobado" | "rechazado";

interface TramiteRaw {
  id: string;
  nombre: string;
  entidad: string;
  estado: EstadoTramite;
  fechaIngreso?: string;
  fechaVencimiento?: string;
  numero?: string;
  notas?: string;
}

interface RegistroObraRaw {
  id: string;
  fecha: string;
  tipo: "avance" | "ito" | "seguridad" | "material" | "incidente";
  clima: "soleado" | "nublado" | "lluvia" | "viento";
  temperatura: number;
  personalEnObra: number;
  actividades: string;
  observaciones: string;
}

interface PartidaRaw {
  totalNeto: number;
  cantidad?: number;
  precioUnitario?: number;
}

interface CapituloRaw {
  id: string;
  nombre: string;
  partidas: PartidaRaw[];
}

interface PresupuestoPayload {
  capitulos?: CapituloRaw[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Semáforo derivado de los trámites reales
// ─────────────────────────────────────────────────────────────────────────────

function colorEstado(estado: EstadoTramite): string {
  switch (estado) {
    case "aprobado":       return "#16A34A";
    case "en_tramitacion": return "#D97706";
    case "pendiente":      return "#DC2626";
    case "rechazado":      return "#DC2626";
    default:               return "#9CA3AF";
  }
}

function labelEstado(estado: EstadoTramite): string {
  switch (estado) {
    case "aprobado":       return "Aprobado";
    case "en_tramitacion": return "En tramitación";
    case "pendiente":      return "Pendiente";
    case "rechazado":      return "Rechazado";
    default:               return "Sin estado";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CardShell
// ─────────────────────────────────────────────────────────────────────────────

function CardShell({
  title, subtitle, link, children, className = "",
}: {
  title: string;
  subtitle?: string;
  link?: { label: string; href: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col p-5 ${className}`} style={glassCard}>
      <div className="flex items-start justify-between mb-4 flex-shrink-0">
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>{title}</h3>
          {subtitle && (
            <p className="text-[10px] mt-0.5" style={{ color: "#94A3B8" }}>{subtitle}</p>
          )}
        </div>
        {link && (
          <Link href={link.href} className="text-[10px] font-semibold hover:underline flex-shrink-0" style={{ color: "#2D6BE4" }}>
            {link.label} →
          </Link>
        )}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilidades de fecha
// ─────────────────────────────────────────────────────────────────────────────

function diffDias(isoFin: string): number {
  const hoy  = new Date(); hoy.setHours(0, 0, 0, 0);
  const fin  = new Date(isoFin + "T12:00:00");
  return Math.round((fin.getTime() - hoy.getTime()) / 86_400_000);
}

function isoToLocale(iso: string): string {
  try { return new Date(iso + "T12:00:00").toLocaleDateString("es-CL"); }
  catch { return "—"; }
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.displayName?.split(" ")[0] ?? "Usuario";
  const initials  = firstName.charAt(0).toUpperCase();

  // ── Proyecto activo ────────────────────────────────────────────────────────
  const [project, setProject]         = useState<ProyectoActivo | null>(null);
  const [tareas,  setTareas]           = useState<TareaRaw[]>([]);
  const [tramites, setTramites]        = useState<TramiteRaw[]>([]);
  const [registros, setRegistros]      = useState<RegistroObraRaw[]>([]);
  const [presupuesto, setPresupuesto]  = useState<PresupuestoPayload | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("obraproActiveProject");
      if (!raw) return;
      const p = JSON.parse(raw) as ProyectoActivo;
      setProject(p);

      const id = p.id;
      const ganttRaw  = localStorage.getItem(`proyecto_${id}_gantt`);
      const permRaw   = localStorage.getItem(`proyecto_${id}_permisos`);
      const libroRaw  = localStorage.getItem(`proyecto_${id}_libroobra`);
      const presRaw   = localStorage.getItem(`proyecto_${id}_presupuesto`);

      if (ganttRaw)  setTareas(JSON.parse(ganttRaw)  as TareaRaw[]);
      if (permRaw)   setTramites(JSON.parse(permRaw)  as TramiteRaw[]);
      if (libroRaw)  setRegistros(JSON.parse(libroRaw) as RegistroObraRaw[]);
      if (presRaw)   setPresupuesto(JSON.parse(presRaw) as PresupuestoPayload);
    } catch { /* ignore */ }
  }, []);

  // ── KPIs derivados ─────────────────────────────────────────────────────────

  const kpis = useMemo(() => {
    // — Presupuesto —
    const capitulos = presupuesto?.capitulos ?? [];
    const presupuestoTotal = capitulos.reduce((s, c) =>
      s + c.partidas.reduce((sp, p) =>
        sp + (p.totalNeto ?? (p.cantidad ?? 0) * (p.precioUnitario ?? 0)), 0), 0);

    const avanceFisico = tareas.length > 0
      ? tareas.reduce((s, t) => s + t.avance, 0) / tareas.length
      : 0;

    const costoEjecutado = presupuestoTotal * (avanceFisico / 100);

    // — Días restantes —
    const diasRestantes = project?.termino ? diffDias(project.termino) : null;
    const fechaTermino  = project?.termino ? isoToLocale(project.termino) : "—";

    // — Libro de obra —
    const ultimoRegistro  = registros[registros.length - 1] ?? null;
    const personalEnObra  = ultimoRegistro?.personalEnObra ?? 0;
    const temperaturaUlt  = ultimoRegistro?.temperatura ?? null;
    const climaLabels: Record<string, string> = {
      soleado: "Soleado ☀️", nublado: "Nublado ⛅", lluvia: "Lluvia 🌧️", viento: "Viento 💨",
    };
    const clima = ultimoRegistro ? (climaLabels[ultimoRegistro.clima] ?? "—") : "Sin datos";

    // — Atraso: hay tareas con inicio pasado y avance = 0 —
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const atrasado = tareas.some(t => {
      const inicio = new Date(t.inicio + (String(t.inicio).includes("T") ? "" : "T12:00:00"));
      return inicio <= hoy && t.avance === 0;
    });

    return { presupuestoTotal, costoEjecutado, avanceFisico, diasRestantes, fechaTermino, personalEnObra, temperatura: temperaturaUlt, clima, atrasado };
  }, [project, tareas, presupuesto, registros]);

  // ── Progreso por módulo ────────────────────────────────────────────────────

  const moduleProgress = useMemo((): ModuleProgressProps => {
    const id = project?.id ?? "";

    // Ingeniería: cuántas especialidades tienen datos guardados (de 4)
    const especialidades = ["electrico", "gas", "sanitario", "termico"];
    const especCount = id
      ? especialidades.filter(e => !!localStorage.getItem(`proyecto_${id}_${e}`)).length
      : 0;
    const ingenieria = Math.round((especCount / especialidades.length) * 100);

    // Economía: partidas con precio > 0 / total partidas (aprox)
    const capitulos = presupuesto?.capitulos ?? [];
    const totalPartidas = capitulos.reduce((s, c) => s + c.partidas.length, 0);
    const partidasConPrecio = capitulos.reduce((s, c) =>
      s + c.partidas.filter(p => (p.precioUnitario ?? 0) > 0).length, 0);
    const economia = totalPartidas > 0 ? Math.min(100, Math.round((partidasConPrecio / totalPartidas) * 100)) : 0;

    // Programación: promedio de avance de tareas
    const programacion = tareas.length > 0
      ? Math.round(tareas.reduce((s, t) => s + t.avance, 0) / tareas.length)
      : 0;

    // Construcción: días registrados / duración esperada del proyecto
    const diasRegistrados = new Set(registros.map(r => r.fecha)).size;
    const duracion = (project?.inicio && project?.termino)
      ? Math.max(1, Math.round((new Date(project.termino).getTime() - new Date(project.inicio).getTime()) / 86_400_000))
      : 180;
    const construccion = registros.length > 0 ? Math.min(100, Math.round((diasRegistrados / duracion) * 100)) : 0;

    // Normativa/Permisos: aprobados / total
    const normativa = tramites.length > 0
      ? Math.round((tramites.filter(t => t.estado === "aprobado").length / tramites.length) * 100)
      : 0;

    return { ingenieria, economia, programacion, construccion, normativa };
  }, [project, presupuesto, tareas, registros, tramites]);

  // ── Alertas activas ────────────────────────────────────────────────────────

  const alerts = useMemo((): AlertItem[] => {
    const result: AlertItem[] = [];
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);

    // Trámites vencidos o a punto de vencer
    tramites.forEach(t => {
      if (t.estado === "aprobado" || t.estado === "rechazado") return;
      if (t.fechaVencimiento) {
        const vence = new Date(t.fechaVencimiento + "T12:00:00");
        const diff  = Math.round((vence.getTime() - hoy.getTime()) / 86_400_000);
        if (diff < 0) {
          result.push({ title: t.nombre, desc: `Trámite vencido (${t.entidad})`, badge: "Vencido", severity: "alta", href: "/dashboard/permisos" });
        } else if (diff <= 7) {
          result.push({ title: t.nombre, desc: `Vence en ${diff} día${diff === 1 ? "" : "s"} (${t.entidad})`, badge: `${diff}d`, severity: "media", href: "/dashboard/permisos" });
        }
      }
    });

    // Tareas críticas (en ruta crítica) con avance 0 y ya iniciadas
    tareas.forEach(t => {
      if (t.avance > 0) return;
      const inicio = new Date(t.inicio + (String(t.inicio).includes("T") ? "" : "T12:00:00"));
      if (inicio <= hoy) {
        result.push({ title: t.nombre, desc: "Tarea con inicio pasado y sin avance registrado", badge: "Atrasada", severity: "alta", href: "/dashboard/programacion" });
      }
    });

    // Incidentes en libro de obra (últimos 7 días)
    registros.filter(r => r.tipo === "incidente").forEach(r => {
      const fecha = new Date(r.fecha + "T12:00:00");
      const diff  = Math.round((hoy.getTime() - fecha.getTime()) / 86_400_000);
      if (diff <= 7) {
        result.push({ title: "Incidente registrado", desc: r.observaciones || r.actividades || "Incidente en obra", badge: diff === 0 ? "Hoy" : `Hace ${diff}d`, severity: "alta", href: "/dashboard/construccion" });
      }
    });

    return result.slice(0, 6);
  }, [tramites, tareas, registros]);

  // ── Próximas actividades ───────────────────────────────────────────────────

  const upcomingActivities = useMemo((): ActivityItem[] => {
    if (tareas.length === 0) return [];
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);

    return tareas
      .filter(t => t.avance < 100)
      .map(t => {
        const inicio = new Date(t.inicio + (String(t.inicio).includes("T") ? "" : "T12:00:00"));
        return {
          nombre: t.nombre,
          inicio: inicio.toISOString().split("T")[0],
          responsable: t.responsable,
          avance: t.avance,
          esRutaCritica: false, // sin recalcular CPM aquí por performance
        };
      })
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .slice(0, 5);
  }, [tareas]);

  // ── Semáforo normativo ─────────────────────────────────────────────────────

  const semaforo = useMemo(() => {
    if (tramites.length === 0) {
      // Fallback visual mientras no hay trámites
      return [
        { name: "Permiso de Edificación",    status: "Sin datos", color: "#9CA3AF" },
        { name: "Instalación Eléctrica (RIC)", status: "Sin datos", color: "#9CA3AF" },
        { name: "Instalación de Gas",         status: "Sin datos", color: "#9CA3AF" },
        { name: "Instalación Sanitaria",      status: "Sin datos", color: "#9CA3AF" },
        { name: "Certificado de Recepción",   status: "Sin datos", color: "#9CA3AF" },
      ];
    }
    return tramites.slice(0, 5).map(t => ({
      name:   t.nombre,
      status: labelEstado(t.estado),
      color:  colorEstado(t.estado),
    }));
  }, [tramites]);

  // ── Render info del proyecto ───────────────────────────────────────────────

  const nombreProyecto = project?.nombre ?? "Sin proyecto activo";
  const estadoProyecto = project?.estado ?? "—";
  const infoItems = [
    { icon: User,      label: "Cliente",         value: project?.cliente   ?? "—" },
    { icon: MapPin,    label: "Dirección",        value: project?.direccion ?? "—" },
    { icon: Building2, label: "Tipo",             value: project?.tipo      ?? "—" },
    { icon: Calendar,  label: "Inicio",           value: project?.inicio ? isoToLocale(project.inicio) : "—" },
    { icon: Calendar,  label: "Término",          value: project?.termino ? isoToLocale(project.termino) : "—" },
    { icon: HardHat,   label: "Jefe de Proyecto", value: project?.jefe      ?? "—" },
  ];

  // Badge del campana = alertas altas
  const bellCount = alerts.filter(a => a.severity === "alta").length;

  return (
    <div className="flex flex-col min-h-full">

      {/* ── Topbar ──────────────────────────────────────────────────────────── */}
      <header
        className="flex items-center gap-4 px-5 flex-shrink-0 sticky top-0 z-10"
        style={{ height: "56px", background: "rgba(255,255,255,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid #E2E8F0" }}
      >
        <div className="flex-shrink-0">
          <h1 className="text-[16px] font-bold leading-none" style={{ color: "#1E3A5F" }}>
            Centro de Operaciones
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: "#9CA3AF" }}>Vista General del Proyecto</p>
        </div>

        <div className="flex-1 flex justify-center">
          <div className="flex items-center gap-2 w-full max-w-xs px-3 py-2 rounded-lg" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
            <Search size={14} style={{ color: "#94A3B8" }} className="flex-shrink-0" />
            <input type="text" placeholder="Buscar en ObraPro..." className="flex-1 bg-transparent text-[12px] outline-none" style={{ color: "#374151" }} />
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <button className="relative w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-slate-100" style={{ color: "#64748B" }}>
            <Bell size={17} />
            {bellCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full text-white text-[8px] font-bold flex items-center justify-center" style={{ background: "#DC2626" }}>
                {bellCount > 9 ? "9+" : bellCount}
              </span>
            )}
          </button>

          <button className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[12px] font-bold text-white" style={{ background: "#2D6BE4" }}>
              {initials}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-[12px] font-semibold leading-none" style={{ color: "#1E3A5F" }}>{firstName}</p>
              <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>Administrador</p>
            </div>
            <ChevronDown size={12} style={{ color: "#94A3B8" }} />
          </button>
        </div>
      </header>

      {/* ── Content ─────────────────────────────────────────────────────────── */}
      <div className="flex-1 p-6">
        <div className="space-y-5">

          {/* ── Hero del proyecto ─────────────────────────────────────────── */}
          <div className="p-5" style={glassCard}>
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_240px] gap-6">

              {/* Col 1: imagen */}
              <div
                className="rounded-xl flex flex-col items-center justify-center gap-3 relative overflow-hidden"
                style={{ background: "#E8EDF5", minHeight: "160px", borderRadius: "10px" }}
              >
                <div
                  className="absolute inset-0 opacity-15"
                  style={{
                    backgroundImage: "linear-gradient(rgba(45,107,228,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(45,107,228,0.4) 1px, transparent 1px)",
                    backgroundSize: "16px 16px",
                  }}
                />
                <span className="text-4xl relative">🏠</span>
                <p className="text-[11px] font-bold text-center relative px-4" style={{ color: "#475569" }}>
                  {nombreProyecto}
                </p>
              </div>

              {/* Col 2: detalles */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="text-[18px] font-bold" style={{ color: "#1E3A5F" }}>{nombreProyecto}</h2>
                  {!project
                    ? (
                      <Link href="/dashboard/proyectos" className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex-shrink-0 hover:opacity-80 transition-opacity" style={{ background: "#FEF3C7", color: "#D97706" }}>
                        Seleccionar proyecto →
                      </Link>
                    )
                    : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex-shrink-0" style={{ background: "#DBEAFE", color: "#1D4ED8" }}>
                        {estadoProyecto}
                      </span>
                    )
                  }
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  {infoItems.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-2">
                      <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "#EEF4FF" }}>
                        <Icon size={12} style={{ color: "#2D6BE4" }} />
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#94A3B8" }}>{label}</p>
                        <p className="text-[12px] font-medium mt-0.5" style={{ color: "#374151" }}>{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Col 3: Semáforo Normativo (datos reales de permisos) */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>Semáforo Normativo</h3>
                  <Link href="/dashboard/permisos" className="text-[10px] font-semibold hover:underline" style={{ color: "#2D6BE4" }}>
                    Ver detalle →
                  </Link>
                </div>
                <div className="space-y-3">
                  {semaforo.map((item) => (
                    <div key={item.name} className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: item.color, boxShadow: `0 0 4px ${item.color}60` }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium truncate" style={{ color: "#374151" }}>{item.name}</p>
                        <p className="text-[9px] mt-0.5" style={{ color: item.color }}>{item.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── Fila media ────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <CardShell
              title="Estado por Módulo"
              subtitle={`Progreso general: ${Math.round((moduleProgress.ingenieria + moduleProgress.economia + moduleProgress.programacion + moduleProgress.construccion + moduleProgress.normativa) / 5)}%`}
            >
              <ModuleProgress {...moduleProgress} />
            </CardShell>

            <CardShell
              title="Alertas Activas"
              subtitle={alerts.length > 0 ? `${alerts.length} alerta${alerts.length > 1 ? "s" : ""} requieren atención` : "Sin alertas pendientes"}
            >
              <ActiveAlerts alerts={alerts} />
            </CardShell>

            <CardShell
              title="Próximas Actividades"
              subtitle={upcomingActivities.length > 0 ? `${upcomingActivities.length} actividades pendientes` : "Sin actividades en Gantt"}
              link={{ label: "Ver Gantt", href: "/dashboard/programacion" }}
            >
              <UpcomingActivities activities={upcomingActivities} />
            </CardShell>
          </div>

          {/* ── Fila inferior ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <CardShell title="Vista General del Proyecto" subtitle="Modelo 3D y Planos">
              <ProjectViewer />
            </CardShell>

            <CardShell title="Academia IA" subtitle="Tu asistente inteligente">
              <AcademiaIA />
            </CardShell>

            <CardShell title="Accesos Rápidos">
              <QuickAccess />
            </CardShell>
          </div>

          <div className="h-20" />
        </div>
      </div>

      {/* ── KpiFooter sticky bottom ───────────────────────────────────────── */}
      <div className="sticky bottom-0 z-10" style={{ borderTop: "1px solid #E2E8F0", background: "rgba(255,255,255,0.97)" }}>
        <KpiFooter
          presupuestoTotal={kpis.presupuestoTotal}
          costoEjecutado={kpis.costoEjecutado}
          avanceFisico={kpis.avanceFisico}
          diasRestantes={kpis.diasRestantes}
          fechaTermino={kpis.fechaTermino}
          personalEnObra={kpis.personalEnObra}
          clima={kpis.clima}
          temperatura={kpis.temperatura}
          atrasado={kpis.atrasado}
        />
      </div>
    </div>
  );
}
