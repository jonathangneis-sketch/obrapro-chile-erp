"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository, type ProjectRecord as Proyecto } from "@/lib/repositories/ProjectRepository";
import { DashboardRepository } from "@/lib/repositories/DashboardRepository";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { cn } from "@/lib/utils";
import {
  Calendar,
  DollarSign,
  TrendingUp,
  Users,
  FileText,
  AlertTriangle,
  MapPin,
  Phone,
  Mail,
  Building2,
  Clock,
  CheckCircle,
  Edit,
  ExternalLink,
  ChevronLeft,
  Activity,
  Briefcase,
  Layers,
  Settings,
  ShieldAlert,
  ChevronRight,
  Kanban,
  ShoppingCart,
  Wallet,
  Package,
  Sparkles
} from "lucide-react";

interface ProyectoView {
  id: string;
  nombre: string;
  descripcion?: string;
  estado: string;
  tipo?: string;
  comuna?: string;
  region?: string;
  presupuesto: number;
  /** Campo canónico escrito por /api/projects al crear la obra. */
  presupuestoTotal?: number;
  avance: number;
  fechaInicio?: string;
  fechaTermino?: string;
  encargado?: string;
  contacto?: { email?: string; telefono?: string };
  rol?: string;
  ito?: string;
  mandante?: string;
  organizationId: string;
}

interface ResumenStats {
  rdiAbiertas: number;
  ncrAbiertas: number;
  trabajadores: number;
}

function formatCLP(v: number) {
  return v >= 1_000_000
    ? `$${(v / 1_000_000).toFixed(2)}M`
    : `$${v.toLocaleString("es-CL")}`;
}

const getStatusBadge = (estado: string) => {
  const baseClasses = "px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide flex items-center gap-1.5 border";
  switch (estado) {
    case "licitacion":
      return <span className={cn(baseClasses, "bg-blue-50 text-blue-700 border-blue-200")}><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Estudio</span>;
    case "ejecucion":
    case "activo":
    case "Activo":
      return <span className={cn(baseClasses, "bg-emerald-50 text-emerald-700 border-emerald-200")}><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Ejecución</span>;
    case "pausado":
    case "En pausa":
      return <span className={cn(baseClasses, "bg-amber-50 text-amber-700 border-amber-200")}><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Detenido</span>;
    default:
      return <span className={cn(baseClasses, "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]")}><span className="w-1.5 h-1.5 rounded-full bg-[var(--bg-elevated)]" /> {estado || "Borrador"}</span>;
  }
};

export default function ProyectoResumenPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, sesion, isAnonymous } = useAuth();
  const [proyecto, setProyecto] = useState<ProyectoView | null>(null);
  const [stats, setStats] = useState<ResumenStats>({
    rdiAbiertas: 0,
    ncrAbiertas: 0,
    trabajadores: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !sesion?.organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const projectRepo = new ProjectRepository();
        const p = await projectRepo.getById(id as string);
        if (p) setProyecto(p as unknown as ProyectoView);

        const [rdisData, ncrsData, trabsData] = await Promise.all([
          DashboardRepository.getRdis<{ proyectoId?: string; estado?: string }>(
            sesion.organizationId,
          ),
          DashboardRepository.getNoConformidades<{
            proyectoId?: string;
            estado?: string;
          }>(sesion.organizationId),
          FinanzasRepository.getTrabajadoresActivos(sesion.organizationId),
        ]);

        const rdiProyecto = rdisData.filter(
          (r) => r.proyectoId === id && r.estado === "Abierta",
        );
        const ncrProyecto = ncrsData.filter(
          (n) => n.proyectoId === id && n.estado === "Abierta",
        );

        // ⚠ BUG CORREGIDO (07-ago-2026): antes era `trabsData.length`, es
        // decir TODOS los trabajadores activos de la ORGANIZACIÓN. Pero esta
        // es la ficha de UN proyecto y el KPI se rotula "Fuerza Laboral":
        // mostraba la dotación de la empresa completa como si fuera la de esta
        // obra. Con un solo proyecto cargado el número parece correcto por
        // casualidad; con dos obras, ambas muestran el mismo total.
        // `getTrabajadoresActivos` es a nivel de organización a propósito (la
        // usa la proyección de nómina del flujo de caja), así que el filtro
        // por obra corresponde aquí.
        const trabajadoresDeLaObra = trabsData.filter(
          (t) => t.proyectoId === id,
        );

        setStats({
          rdiAbiertas: rdiProyecto.length,
          ncrAbiertas: ncrProyecto.length,
          trabajadores: trabajadoresDeLaObra.length,
        });
      } catch (err) {
        console.error(err);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id, sesion, user, isAnonymous]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)]/50 flex justify-center items-center">
        <div className="w-5 h-5 border-2 border-[var(--border-subtle)] border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] flex justify-center items-center p-6">
        <div className="border border-red-200 bg-red-50 rounded-xl p-10 max-w-md text-center shadow-sm">
          <ShieldAlert size={40} className="text-red-500 mx-auto mb-6 opacity-80" />
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Proyecto no disponible</h3>
          <p className="text-[var(--text-secondary)] text-sm mb-8">El proyecto no existe o no tienes credenciales suficientes para visualizar este centro de costo.</p>
          <Link href="/dashboard/proyectos" className="bg-[var(--bg-surface)] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-surface)] transition-colors shadow-sm">
            Volver al Portafolio
          </Link>
        </div>
      </div>
    );
  }

  const diasRestantes = proyecto.fechaTermino
    ? Math.ceil((new Date(proyecto.fechaTermino).getTime() - Date.now()) / 86_400_000)
    : null;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-32 font-sans selection:bg-blue-100">
      
      {/* ── TOP NAV / BREADCRUMB ── */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <Link href="/dashboard" className="hover:text-[var(--text-primary)] transition-colors">Dashboard</Link>
            <ChevronRight size={14} />
            <Link href="/dashboard/proyectos/portafolio" className="hover:text-[var(--text-primary)] transition-colors">Proyectos</Link>
            <ChevronRight size={14} />
            <span className="text-[var(--text-primary)] font-medium truncate max-w-[200px]">{proyecto.nombre}</span>
          </div>
          {/*
            ELIMINADO 07-ago-2026 — botón "Ajustes" circular.
            Apuntaba a `/dashboard/proyectos/${id}`, que es solo un
            `redirect()` a `/resumen` (ver [id]/page.tsx) — es decir, devolvía
            al usuario exactamente a la pantalla en la que ya estaba. No existe
            ninguna pantalla de ajustes de proyecto.
            Cuando exista, reponer el botón apuntando a ella.
          */}
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-8 px-6">
        
        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              {getStatusBadge(proyecto.estado)}
              {proyecto.tipo && (
                <span className="px-2 py-1 rounded-md text-[11px] font-semibold tracking-wide bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] uppercase">
                  {proyecto.tipo}
                </span>
              )}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-2 max-w-3xl">
              {proyecto.nombre}
            </h1>
            {(proyecto.comuna || proyecto.region) && (
              <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <MapPin size={14} />
                {[proyecto.comuna, proyecto.region].filter(Boolean).join(", ")}
              </div>
            )}
          </div>
        </div>

        {/* ── METRICS GRID ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            // presupuestoTotal es el campo canónico (lo escribe /api/projects);
            // `presupuesto` queda como fallback de documentos legados.
            { label: "Presupuesto Asignado", value: formatCLP(proyecto.presupuestoTotal || proyecto.presupuesto || 0), icon: DollarSign },
            { label: "Avance Físico", value: `${proyecto.avance || 0}%`, icon: TrendingUp },
            { label: "Fuerza Laboral", value: stats.trabajadores, icon: Users },
            { 
              label: diasRestantes !== null ? (diasRestantes >= 0 ? "Días Restantes" : "Días Vencido") : "Plazo", 
              value: diasRestantes !== null ? Math.abs(diasRestantes) : "—", 
              icon: Calendar
            },
          ].map((k, i) => (
            <div key={i} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <k.icon size={16} className="text-[var(--text-muted)]" />
                <span className="text-xs text-[var(--text-secondary)] font-semibold uppercase tracking-wider">{k.label}</span>
              </div>
              <div className="text-3xl font-bold text-[var(--text-primary)] tracking-tight font-mono">{k.value}</div>
            </div>
          ))}
        </div>

        {/* ── PROGRESS BAR ── */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 mb-8 shadow-sm">
          <div className="flex justify-between items-end mb-4">
            <span className="text-sm font-semibold text-[var(--text-secondary)]">Progreso Global de Obra</span>
            <span className="text-2xl font-bold text-blue-600">{proyecto.avance || 0}%</span>
          </div>
          <div className="h-2 bg-[var(--bg-elevated)] rounded-full overflow-hidden mb-3 relative">
            <div 
              className="h-full bg-blue-500 rounded-full relative transition-all duration-1000 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, proyecto.avance || 0))}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-[var(--text-secondary)] font-medium">
            <span>Inicio: {proyecto.fechaInicio ? new Date(proyecto.fechaInicio).toLocaleDateString("es-CL") : "—"}</span>
            <span>Término Estimado: {proyecto.fechaTermino ? new Date(proyecto.fechaTermino).toLocaleDateString("es-CL") : "—"}</span>
          </div>
        </div>

        {/* ── MAIN CONTENT GRID ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          
          {/* ALERTS MODULE */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-5">
              <ShieldAlert size={16} className="text-[var(--text-muted)]" />
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Monitoreo de Riesgo</h3>
            </div>
            
            <div className="flex flex-col gap-3">
              {/* RDI */}
              <div className={cn("p-4 rounded-lg border flex items-center justify-between", stats.rdiAbiertas > 0 ? "bg-amber-50 border-amber-200" : "bg-[var(--bg-base)] border-[var(--border-subtle)]")}>
                <div className="flex items-center gap-3">
                  <FileText size={16} className={stats.rdiAbiertas > 0 ? "text-amber-500" : "text-[var(--text-muted)]"} />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Requerimientos (RDI) Abiertos</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn("text-xl font-bold", stats.rdiAbiertas > 0 ? "text-amber-600" : "text-[var(--text-muted)]")}>{stats.rdiAbiertas}</span>
                </div>
              </div>

              {/* NCR */}
              <div className={cn("p-4 rounded-lg border flex items-center justify-between", stats.ncrAbiertas > 0 ? "bg-red-50 border-red-200" : "bg-[var(--bg-base)] border-[var(--border-subtle)]")}>
                <div className="flex items-center gap-3">
                  <AlertTriangle size={16} className={stats.ncrAbiertas > 0 ? "text-red-500" : "text-[var(--text-muted)]"} />
                  <span className="text-sm font-medium text-[var(--text-primary)]">No Conformidades (NCR)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn("text-xl font-bold", stats.ncrAbiertas > 0 ? "text-red-600" : "text-[var(--text-muted)]")}>{stats.ncrAbiertas}</span>
                </div>
              </div>

              {stats.rdiAbiertas === 0 && stats.ncrAbiertas === 0 && (
                <div className="mt-2 text-sm text-[var(--text-secondary)] flex items-center gap-2 font-medium">
                  <CheckCircle size={14} className="text-emerald-500" /> Operación sin hallazgos críticos activos.
                </div>
              )}
            </div>
          </div>

          {/* PROJECT INFO */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 flex flex-col shadow-sm">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-5">
              <Briefcase size={16} className="text-[var(--text-muted)]" />
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Ficha Técnica</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-x-6 gap-y-5">
              {[
                { label: "Director de Obra", value: proyecto.encargado || "No Asignado" },
                { label: "Cliente/Mandante", value: proyecto.mandante || "No Especificado" },
                { label: "I.T.O.", value: proyecto.ito || "No Definido" },
                { label: "Teléfono Contacto", value: proyecto.contacto?.telefono || "—" },
              ].map((item, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">{item.label}</span>
                  <span className="text-sm text-[var(--text-primary)] font-medium">{item.value}</span>
                </div>
              ))}
            </div>
            
            {proyecto.contacto?.email && (
              <div className="mt-5 flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Email Contacto</span>
                <span className="text-sm text-[var(--text-primary)] font-medium">{proyecto.contacto.email}</span>
              </div>
            )}

            {proyecto.descripcion && (
              <div className="mt-auto pt-6">
                <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Scope del Contrato</span>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-base)] p-4 rounded-lg border border-[var(--border-subtle)]">{proyecto.descripcion}</p>
              </div>
            )}
          </div>
        </div>

        {/* ── QUICK ACCESS MODULES ── */}
        <div className="mb-10">
          <h3 className="text-sm font-bold text-[var(--text-primary)] mb-4">Módulos del Centro de Costo</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Ingeniería", href: `/dashboard/proyectos/${id as string}/ingenieria`, icon: Layers },
              { label: "Presupuesto", href: `/dashboard/proyectos/${id as string}/presupuesto`, icon: DollarSign },
              { label: "Programación", href: `/dashboard/proyectos/${id as string}/programacion`, icon: Calendar },
              { label: "Ejecución", href: `/dashboard/proyectos/${id as string}/ejecucion`, icon: Activity },
              { label: "Calidad", href: `/dashboard/proyectos/${id as string}/calidad`, icon: ShieldAlert },
              { label: "Documentos", href: `/dashboard/proyectos/${id as string}/documentacion`, icon: FileText },
              { label: "Plan Semanal", href: `/dashboard/proyectos/${id as string}/plan-semanal`, icon: Kanban },
              { label: "Abastecimiento", href: `/dashboard/proyectos/${id as string}/abastecimiento/aprobaciones`, icon: ShoppingCart },
              // Agregados 07-ago-2026: estos tres módulos solo eran alcanzables
              // desde el Sidebar global. Con el sidebar colapsado (o en móvil)
              // no había ninguna vía de acceso desde dentro del proyecto.
              { label: "Finanzas", href: `/dashboard/proyectos/${id as string}/finanzas`, icon: Wallet },
              { label: "Bodega", href: `/dashboard/proyectos/${id as string}/bodega`, icon: Package },
              { label: "Copiloto IA", href: `/dashboard/proyectos/${id as string}/ia`, icon: Sparkles },
            ].map((item, i) => (
              <Link key={i} href={item.href} className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 rounded-xl flex flex-col items-center justify-center text-center gap-3 hover:bg-[var(--bg-elevated)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors group shadow-sm">
                <item.icon size={20} className="text-[var(--text-muted)] group-hover:text-blue-600 transition-colors" />
                <span className="text-xs font-semibold text-[var(--text-secondary)] group-hover:text-blue-700 transition-colors">{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
