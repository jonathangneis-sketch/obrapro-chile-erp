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
import { parsearFechaLocal } from "@/lib/domain/permisos/plazos";
import { vistaProyecto, type FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { calcularAvanceFisico } from "@/lib/services/proyectoAvanceService";
import { formatMoneda, formatPorcentaje } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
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
  Activity,
  Briefcase,
  Layers,
  ShieldAlert,
  ChevronRight,
  Kanban,
  ShoppingCart,
  Wallet,
  Package,
  Sparkles,
  HardHat,
  Ruler,
  ShieldCheck,
  ArrowRight,
  CalendarDays,
  Calculator,
  CalendarRange,
  Receipt,
  Stamp,
  FolderOpen,
  Box
} from "lucide-react";
import { motion } from "framer-motion";
import { B2BPanel, B2BSectionTitle, B2BBadge, B2BKpi } from "@/components/b2b";

interface ProyectoView {
  id: string;
  nombre: string;
  descripcion?: string;
  estado: string;
  tipo?: string;
  comuna?: string;
  region?: string;
  presupuesto: number;
  presupuestoTotal?: number;
  avance: number;
  /** false si no hay presupuesto por partidas ni avance guardado: se muestra "—", no 0 %. */
  avanceConocido: boolean;
  fase: FaseProyecto;
  moneda: "CLP" | "UF";
  fechaInicio?: string;
  fechaTermino?: string;
  encargado?: string;
  contacto?: { email?: string; telefono?: string };
  rol?: string;
  ito?: string;
  mandante?: string;
  rutObra?: string;
  codigoActividadSII?: string;
  organizationId: string;
}

interface ResumenStats {
  rdiAbiertas: number;
  ncrAbiertas: number;
  trabajadores: number;
}

const getStatusTono = (fase: FaseProyecto) => {
  if (fase === "ejecucion" || fase === "recepcion") return "plan";
  if (fase === "estudio") return "pro";
  if (fase === "pausado") return "alerta";
  return "neutro";
};

/**
 * Fechas "YYYY-MM-DD" a mediodía local. `new Date("2026-09-24")` se interpreta
 * como medianoche UTC y en Chile se muestra como el día anterior — mismo bug
 * de fechas ya documentado en el repo (ver lib/domain/permisos/plazos.ts).
 */
function fechaLocal(f: string): Date {
  return parsearFechaLocal(f.slice(0, 10));
}

/**
 * Plazo transcurrido de la obra: "Día X de Y" y % del plazo consumido, para
 * poder compararlo con el avance físico (auditoría 24-sep-2026: el sistema
 * mostraba las fechas pero nunca cuánto plazo se había consumido).
 */
function calcularPlazoObra(fechaInicio?: string, fechaTermino?: string) {
  if (!fechaInicio) return null;
  const hoy = new Date();
  const hoyLocal = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0);
  const msPorDia = 86_400_000;
  const inicio = fechaLocal(fechaInicio);
  const transcurridos = Math.floor((hoyLocal.getTime() - inicio.getTime()) / msPorDia);
  if (transcurridos < 0) return { dia: `Parte en ${Math.abs(transcurridos)} día(s)`, pct: null as number | null };
  if (!fechaTermino) return { dia: `Día ${transcurridos + 1}`, pct: null as number | null };
  const totales = Math.round((fechaLocal(fechaTermino).getTime() - inicio.getTime()) / msPorDia);
  if (totales <= 0) return { dia: `Día ${transcurridos + 1}`, pct: null as number | null };
  return {
    dia: `Día ${transcurridos + 1} de ${totales}`,
    pct: Math.min(100, Math.round(((transcurridos + 1) / totales) * 100)),
  };
}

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
        if (p) {
          // Normaliza las tres formas de documento (ver vistaProyecto): el
          // presupuesto, las fechas y el estado se leían de campos que los
          // proyectos creados desde "Nuevo proyecto" no tienen.
          const raw = { ...(p as unknown as Record<string, unknown>), id: id as string };
          const v = vistaProyecto(raw);
          const avanceReal = await calcularAvanceFisico(id as string).catch(() => null);
          const avance = avanceReal ?? v.avanceDoc;
          setProyecto({
            ...(raw as unknown as ProyectoView),
            estado: v.etiquetaFase,
            fase: v.fase,
            moneda: v.moneda,
            presupuesto: v.presupuesto,
            presupuestoTotal: undefined,
            avance: avance ?? 0,
            avanceConocido: avance !== null,
            fechaInicio: v.fechaInicio || undefined,
            fechaTermino: v.fechaTermino || undefined,
            comuna: v.comuna || undefined,
            region: v.region || undefined,
            mandante: v.cliente || undefined,
          });
        }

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
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="w-8 h-8 border-2 border-[var(--text-primary)] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="flex w-full max-w-[420px] flex-col items-center border border-[var(--primary)] bg-[var(--bg-surface)] p-6 @md:p-12 text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center border border-[var(--primary)] bg-[var(--primary)]/5">
            <ShieldAlert size={28} className="text-[var(--primary)]" />
          </div>
          <h1 className="mb-3 font-mono text-2xl font-black uppercase tracking-tight text-[var(--text-primary)]">
            Proyecto no disponible
          </h1>
          <p className="mb-8 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            El proyecto no existe o no tienes credenciales suficientes para visualizar este centro de costo.
          </p>
          <Link
            href="/dashboard/proyectos"
            className="inline-flex items-center gap-2 border border-[var(--primary)] bg-[var(--bg-surface)] px-6 py-3 font-mono text-[13px] font-bold uppercase tracking-wider text-[var(--primary)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--bg-surface)]"
          >
            Volver al Portafolio <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  const hoyMediodia = new Date();
  hoyMediodia.setHours(12, 0, 0, 0);
  const diasRestantes = proyecto.fechaTermino
    ? Math.round((fechaLocal(proyecto.fechaTermino).getTime() - hoyMediodia.getTime()) / 86_400_000)
    : null;
  const plazo = calcularPlazoObra(proyecto.fechaInicio, proyecto.fechaTermino);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 pb-20 @xl:px-6 @3xl:px-12 @3xl:py-10">
      
      {/* ══ Encabezado Hero ══ */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-stretch border border-[var(--text-primary)] bg-[var(--bg-surface)] lg:flex-row"
      >
        <div className="flex min-w-0 flex-1 flex-col justify-center p-5 @xl:p-6 @4xl:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <Box size={15} className="text-[var(--text-muted)]" />
            </div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Centro de Mando
            </span>
            <div className="ml-1 sm:ml-4">
              <B2BBadge tono={getStatusTono(proyecto.fase)}>
                {proyecto.estado || "Sin estado"}
              </B2BBadge>
            </div>
            {proyecto.tipo && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] border border-[var(--text-muted)] px-2 py-0.5 ml-1 sm:ml-2">
                {proyecto.tipo}
              </span>
            )}
          </div>
          <h1 className="mb-2 font-sans text-3xl font-black tracking-tighter text-[var(--text-primary)] @3xl:text-5xl max-w-5xl leading-[1.1] break-words">
            {proyecto.nombre}
          </h1>
          {(proyecto.comuna || proyecto.region) && (
            <p className="flex items-center gap-2 text-[13px] text-[var(--text-muted)] mt-4 min-w-0">
              <MapPin size={14} className="shrink-0" />
              {[proyecto.comuna, proyecto.region].filter(Boolean).join(", ")}
            </p>
          )}
        </div>
      </motion.div>

      {/* ══ KPIs Globales ══ */}
      <div className="grid grid-cols-1 gap-6 @2xl:grid-cols-2 @7xl:grid-cols-4">
        <B2BKpi
          etiqueta="Avance físico global"
          valor={proyecto.avanceConocido ? formatPorcentaje(proyecto.avance).replace(/\s*%$/, "") : "—"}
          unidad={proyecto.avanceConocido ? "%" : undefined}
          nota={`Inicio: ${formatFechaCL(proyecto.fechaInicio)}${plazo?.pct != null ? ` · Plazo consumido: ${plazo.pct}%` : ""}`}
          icono={TrendingUp}
        />
        <B2BKpi
          etiqueta="Presupuesto asignado"
          valor={proyecto.presupuesto > 0 ? formatMoneda(proyecto.presupuesto, proyecto.moneda) : "Sin presupuesto"}
          nota="Monto total del contrato"
          icono={DollarSign}
        />
        <B2BKpi
          etiqueta="Dotación en terreno"
          valor={stats.trabajadores}
          unidad="personas"
          nota="Personal activo en obra"
          icono={Users}
        />
        <B2BKpi
          etiqueta={diasRestantes !== null ? (diasRestantes >= 0 ? "Días restantes" : "Días vencido") : "Plazo de término"}
          valor={diasRestantes !== null ? Math.abs(diasRestantes) : "—"}
          nota={`Término: ${formatFechaCL(proyecto.fechaTermino)}${plazo ? ` · ${plazo.dia}` : ""}`}
          alerta={diasRestantes !== null && diasRestantes < 0}
          icono={CalendarDays}
        />
      </div>

      {/* ══ Centro de Riesgos y Ficha Técnica ══ */}
      <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-2">
        
        {/* Riesgos */}
        <B2BPanel marcas>
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
            <B2BSectionTitle numero="01" titulo="Centro de Riesgos" />
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 gap-4">
              <div className={cn("border p-5", stats.rdiAbiertas > 0 ? "border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]" : "border-[var(--text-primary)]")}>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">RDI Abiertos</div>
                <div className={cn("font-mono text-3xl font-black", stats.rdiAbiertas > 0 ? "text-[var(--status-warning)]" : "text-[var(--text-primary)]")}>
                  {stats.rdiAbiertas}
                </div>
              </div>
              <div className={cn("border p-5", stats.ncrAbiertas > 0 ? "border-[var(--primary)] bg-[var(--primary)]/5" : "border-[var(--text-primary)]")}>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">NCR Activas</div>
                <div className={cn("font-mono text-3xl font-black", stats.ncrAbiertas > 0 ? "text-[var(--primary)]" : "text-[var(--text-primary)]")}>
                  {stats.ncrAbiertas}
                </div>
              </div>
            </div>
            {stats.rdiAbiertas === 0 && stats.ncrAbiertas === 0 && (
              <div className="mt-4 flex items-center gap-2 border border-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] p-3">
                <CheckCircle size={16} className="text-[var(--status-success)]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--status-success)]">Operación fluida. Cero hallazgos críticos.</span>
              </div>
            )}
          </div>
        </B2BPanel>

        {/* Ficha */}
        <B2BPanel marcas>
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
            <B2BSectionTitle numero="02" titulo="Ficha Técnica" />
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 [&_dd]:break-words [&>div]:min-w-0">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">Director de Obra</dt>
                <dd className="mt-1 text-[13px] font-bold text-[var(--text-primary)]">{proyecto.encargado || "No Asignado"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">Mandante</dt>
                <dd className="mt-1 text-[13px] font-bold text-[var(--text-primary)]">{proyecto.mandante || "No Especificado"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">I.T.O.</dt>
                <dd className="mt-1 text-[13px] font-bold text-[var(--text-primary)]">{proyecto.ito || "No Definido"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">Contacto</dt>
                <dd className="mt-1 text-[13px] font-bold text-[var(--text-primary)]">{proyecto.contacto?.telefono || "—"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">RUT de la Obra</dt>
                <dd className="mt-1 text-[13px] font-bold text-[var(--text-primary)]">{proyecto.rutObra || "Sin RUT propio"}</dd>
              </div>
            </div>
            {proyecto.descripcion && (
              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                  {proyecto.descripcion}
                </p>
              </div>
            )}
          </div>
        </B2BPanel>
      </div>

      {/* ══ Navegación de Módulos (Acceso a Módulos) ══ */}
      <B2BPanel marcas>
        <div className="border-b border-[var(--border-default)] px-5 py-4">
          <B2BSectionTitle numero="03" titulo="Módulos del Proyecto" />
        </div>
        <div className="grid grid-cols-1 @3xl:grid-cols-3 divide-y @3xl:divide-y-0 @3xl:divide-x divide-[var(--border-default)]">
          
          {/* Estudio y Propuesta */}
          <div className="p-6 bg-[var(--bg-surface)]">
            <div className="flex items-center gap-3 mb-5">
              <Layers size={18} className="text-[var(--primary)]" strokeWidth={1.5} />
              <h4 className="font-mono text-[12px] font-bold uppercase tracking-wider text-[var(--text-primary)]">Estudio y propuesta</h4>
            </div>
            <div className="flex flex-col gap-2">
              <Link href={`/dashboard/proyectos/${id}/cubicacion`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Ruler size={16} strokeWidth={1.5} /> Cubicación</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/presupuesto`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Calculator size={16} strokeWidth={1.5} /> Presupuesto</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/programacion`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><CalendarDays size={16} strokeWidth={1.5} /> Programación</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/ingenieria`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Layers size={16} strokeWidth={1.5} /> Ingeniería</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            </div>
          </div>

          {/* Obra */}
          <div className="p-6 bg-[var(--bg-surface)]">
            <div className="flex items-center gap-3 mb-5">
              <HardHat size={18} className="text-[var(--primary)]" strokeWidth={1.5} />
              <h4 className="font-mono text-[12px] font-bold uppercase tracking-wider text-[var(--text-primary)]">Obra</h4>
            </div>
            <div className="flex flex-col gap-2">
              <Link href={`/dashboard/proyectos/${id}/ejecucion`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><HardHat size={16} strokeWidth={1.5} /> Ejecución</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/plan-semanal`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><CalendarRange size={16} strokeWidth={1.5} /> Plan semanal</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/calidad`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><ShieldCheck size={16} strokeWidth={1.5} /> Calidad</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/sso`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><ShieldAlert size={16} strokeWidth={1.5} /> Prevención SSO</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/bodega`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Package size={16} strokeWidth={1.5} /> Bodega y pañol</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            </div>
          </div>

          {/* Administración */}
          <div className="p-6 bg-[var(--bg-surface)]">
            <div className="flex items-center gap-3 mb-5">
              <Receipt size={18} className="text-[var(--primary)]" strokeWidth={1.5} />
              <h4 className="font-mono text-[12px] font-bold uppercase tracking-wider text-[var(--text-primary)]">Administración</h4>
            </div>
            <div className="flex flex-col gap-2">
              <Link href={`/dashboard/proyectos/${id}/finanzas`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Receipt size={16} strokeWidth={1.5} /> Finanzas</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/abastecimiento/aprobaciones`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><ShoppingCart size={16} strokeWidth={1.5} /> Aprobaciones OC</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/permisos`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><Stamp size={16} strokeWidth={1.5} /> Permisos</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/documentacion`} className="group flex items-center justify-between border border-transparent hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[var(--bg-elevated)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"><FolderOpen size={16} strokeWidth={1.5} /> Documentación</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              <Link href={`/dashboard/proyectos/${id}/ia`} className="group flex items-center justify-between border border-[var(--primary)] bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] p-3 transition-colors hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--primary)]"><Sparkles size={16} strokeWidth={2} /> Copiloto IA</div>
                <ArrowRight size={14} className="text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            </div>
          </div>
          
        </div>
      </B2BPanel>

    </div>
  );
}
