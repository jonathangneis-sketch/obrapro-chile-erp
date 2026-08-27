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
  ShieldCheck
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { motion } from "framer-motion";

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

function formatCLP(v: number) {
  return v >= 1_000_000
    ? `$${(v / 1_000_000).toFixed(2)}M`
    : `$${v.toLocaleString("es-CL")}`;
}

const getStatusBadge = (estado: string) => {
  const isActivo = estado === "ejecucion" || estado === "activo" || estado === "Activo" || estado === "ACTIVO";
  const isEstudio = estado === "licitacion" || estado === "EN_ESTUDIO";
  const isPausado = estado === "pausado" || estado === "En pausa";
  
  if (isActivo) {
    return (
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20 shadow-sm">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Ejecución Activa
      </div>
    );
  }
  if (isEstudio) {
    return (
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 bg-blue-500/10 px-3 py-1.5 rounded-full border border-blue-500/20 shadow-sm">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        En Estudio
      </div>
    );
  }
  if (isPausado) {
    return (
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-full border border-amber-500/20 shadow-sm">
        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Obra Detenida
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 px-3 py-1.5 rounded-full border border-zinc-500/20 shadow-sm">
      <div className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
      {estado || "Borrador"}
    </div>
  );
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
      <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] flex justify-center items-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] flex justify-center items-center p-6">
        <div className="border border-red-500/20 bg-red-500/5 backdrop-blur-xl rounded-2xl p-10 max-w-md text-center shadow-lg">
          <ShieldAlert size={48} className="text-red-500 mx-auto mb-6 opacity-90" />
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Proyecto no disponible</h3>
          <p className="text-zinc-500 text-sm mb-8">El proyecto no existe o no tienes credenciales suficientes para visualizar este centro de costo.</p>
          <Link href="/dashboard/proyectos" className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-[0_4px_14px_rgba(239,68,68,0.3)] hover:scale-105 inline-block">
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
    <div className="min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505] pb-32">
      
      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[600px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-500/20 via-blue-500/5 to-transparent blur-[100px] rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 px-6 md:px-12 pt-8">
        
        {/* HEADER HERO */}
        <div className="flex flex-col gap-6 mb-12">
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-6">
              {getStatusBadge(proyecto.estado)}
              {proyecto.tipo && (
                <span className="px-3 py-1.5 rounded-full text-[10px] font-bold tracking-widest uppercase bg-zinc-100 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700/50">
                  {proyecto.tipo}
                </span>
              )}
            </div>
            
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter leading-[1.1]">
              {proyecto.nombre}
            </h1>
            
            {(proyecto.comuna || proyecto.region) && (
              <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400 mt-6 font-medium">
                <div className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center">
                  <MapPin size={16} className="text-zinc-400" />
                </div>
                {[proyecto.comuna, proyecto.region].filter(Boolean).join(", ")}
              </div>
            )}
          </div>
        </div>

        {/* METRICS & PROGRESS SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12 items-stretch">
          
          {/* Main Progress Card */}
          <div className="lg:col-span-2 bg-white dark:bg-zinc-900/50 rounded-[1.5rem] border border-black/[0.04] dark:border-white/[0.05] p-8 shadow-sm flex flex-col justify-center relative overflow-hidden group">
            {/* Soft inner glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
            
            <div className="relative z-10">
              <div className="flex justify-between items-end mb-6">
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-400">Avance Físico Global</span>
                <span className="text-5xl font-black text-blue-600 dark:text-blue-500 tracking-tighter">{proyecto.avance || 0}%</span>
              </div>
              
              <div className="h-3 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden mb-5 relative shadow-inner">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, proyecto.avance || 0))}%` }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className="h-full rounded-full relative bg-gradient-to-r from-blue-500 to-blue-400"
                >
                  <div className="absolute top-0 right-0 bottom-0 w-20 bg-gradient-to-r from-transparent to-white/30" />
                </motion.div>
              </div>
              
              <div className="flex justify-between text-xs font-bold text-zinc-400 tracking-wide uppercase">
                <span>Inicio: {proyecto.fechaInicio ? new Date(proyecto.fechaInicio).toLocaleDateString("es-CL") : "—"}</span>
                <span className="text-zinc-600 dark:text-zinc-300">Término: {proyecto.fechaTermino ? new Date(proyecto.fechaTermino).toLocaleDateString("es-CL") : "—"}</span>
              </div>
            </div>
          </div>

          {/* Quick KPIs */}
          <div className="flex flex-col gap-4">
            <div className="flex-1 bg-white dark:bg-zinc-900/50 rounded-[1.5rem] border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex items-center justify-between group">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-1 block">Presupuesto Asignado</span>
                <span className="text-2xl font-black text-zinc-800 dark:text-zinc-100 font-mono tracking-tight">{formatCLP(proyecto.presupuestoTotal || proyecto.presupuesto || 0)}</span>
              </div>
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                <DollarSign size={24} />
              </div>
            </div>
            
            <div className="flex-1 bg-white dark:bg-zinc-900/50 rounded-[1.5rem] border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex items-center justify-between group">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-1 block">Dotación en Terreno</span>
                <span className="text-2xl font-black text-zinc-800 dark:text-zinc-100 font-mono tracking-tight">{stats.trabajadores} <span className="text-sm font-bold text-zinc-400">personas</span></span>
              </div>
              <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                <Users size={24} />
              </div>
            </div>

            <div className="flex-1 bg-white dark:bg-zinc-900/50 rounded-[1.5rem] border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex items-center justify-between group">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-1 block">
                  {diasRestantes !== null ? (diasRestantes >= 0 ? "Días Restantes" : "Días Vencido") : "Plazo"}
                </span>
                <span className={cn("text-2xl font-black font-mono tracking-tight", diasRestantes !== null && diasRestantes < 0 ? "text-red-500" : "text-zinc-800 dark:text-zinc-100")}>
                  {diasRestantes !== null ? Math.abs(diasRestantes) : "—"}
                </span>
              </div>
              <div className={cn("w-12 h-12 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform", diasRestantes !== null && diasRestantes < 0 ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-600")}>
                <Calendar size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* ALERTS & INFO GRID */}
        <BentoGrid className="max-w-none items-start mb-16">
          <BentoGridItem colSpan={2} className="h-full">
            <div className="h-full p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 rounded-lg bg-red-500/10 text-red-500">
                    <ShieldAlert size={20} />
                  </div>
                  <h3 className="text-[14px] font-black uppercase tracking-[0.1em] text-zinc-900 dark:text-white">Centro de Riesgos</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className={cn("p-6 rounded-[1rem] border flex flex-col gap-2", stats.rdiAbiertas > 0 ? "bg-amber-500/5 border-amber-500/20" : "bg-black/5 dark:bg-white/5 border-transparent")}>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">RDI Abiertos</span>
                    <span className={cn("text-4xl font-black font-mono", stats.rdiAbiertas > 0 ? "text-amber-500" : "text-zinc-300 dark:text-zinc-700")}>{stats.rdiAbiertas}</span>
                  </div>
                  <div className={cn("p-6 rounded-[1rem] border flex flex-col gap-2", stats.ncrAbiertas > 0 ? "bg-red-500/5 border-red-500/20" : "bg-black/5 dark:bg-white/5 border-transparent")}>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">NCR Activas</span>
                    <span className={cn("text-4xl font-black font-mono", stats.ncrAbiertas > 0 ? "text-red-500" : "text-zinc-300 dark:text-zinc-700")}>{stats.ncrAbiertas}</span>
                  </div>
                </div>
              </div>

              {stats.rdiAbiertas === 0 && stats.ncrAbiertas === 0 && (
                <div className="mt-6 flex items-center gap-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                  <CheckCircle size={18} className="text-emerald-500" />
                  <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-400">Operación fluida. Cero hallazgos críticos.</span>
                </div>
              )}
            </div>
          </BentoGridItem>

          <BentoGridItem colSpan={2} className="h-full">
            <div className="h-full p-8 flex flex-col">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                  <Briefcase size={20} />
                </div>
                <h3 className="text-[14px] font-black uppercase tracking-[0.1em] text-zinc-900 dark:text-white">Ficha Técnica</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-x-8 gap-y-6">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Director de Obra</span>
                  <span className="text-[13px] font-bold text-zinc-900 dark:text-white">{proyecto.encargado || "No Asignado"}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Mandante</span>
                  <span className="text-[13px] font-bold text-zinc-900 dark:text-white">{proyecto.mandante || "No Especificado"}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">I.T.O.</span>
                  <span className="text-[13px] font-bold text-zinc-900 dark:text-white">{proyecto.ito || "No Definido"}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Contacto</span>
                  <span className="text-[13px] font-bold text-zinc-900 dark:text-white">{proyecto.contacto?.telefono || "—"}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">RUT de la Obra</span>
                  <span className="text-[13px] font-bold text-zinc-900 dark:text-white">{proyecto.rutObra || "Sin RUT propio (usa RUT empresa)"}</span>
                </div>
              </div>
              
              {proyecto.descripcion && (
                <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5">
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed font-medium">
                    {proyecto.descripcion}
                  </p>
                </div>
              )}
            </div>
          </BentoGridItem>
        </BentoGrid>

        {/* ── MÓDULOS DEL CENTRO DE COSTO (PREMIUM) ── */}
        <div>
          <h3 className="text-[14px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-6 px-2">Acceso a Módulos</h3>
          
          <BentoGrid className="max-w-none">
            <BentoGridItem colSpan={4} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 !p-0 !bg-transparent !border-0 !shadow-none">
              
              <PremiumModuleCard
                title="Ejecución y Terreno"
                icon={<HardHat size={22} />}
                themeColor="amber"
                links={[
                  { label: "Panel de Ejecución", href: `/dashboard/proyectos/${id}/ejecucion`, icon: <Activity size={18} /> },
                  { label: "Plan Semanal Lean", href: `/dashboard/proyectos/${id}/plan-semanal`, icon: <Kanban size={18} /> },
                  { label: "Bodega y Pañol", href: `/dashboard/proyectos/${id}/bodega`, icon: <Package size={18} /> },
                ]}
              />

              <PremiumModuleCard
                title="Estudios e Ingeniería"
                icon={<Layers size={22} />}
                themeColor="blue"
                links={[
                  { label: "Presupuesto y APUs", href: `/dashboard/proyectos/${id}/presupuesto`, icon: <DollarSign size={18} /> },
                  { label: "Programación Gantt", href: `/dashboard/proyectos/${id}/programacion`, icon: <Calendar size={18} /> },
                  { label: "Cubicaciones", href: `/dashboard/proyectos/${id}/cubicacion`, icon: <Ruler size={18} /> },
                ]}
              />

              <PremiumModuleCard
                title="Control y Finanzas"
                icon={<ShieldCheck size={22} />}
                themeColor="gray"
                links={[
                  { label: "Flujo de Finanzas", href: `/dashboard/proyectos/${id}/finanzas`, icon: <Wallet size={18} /> },
                  { label: "Aprobaciones OC", href: `/dashboard/proyectos/${id}/abastecimiento/aprobaciones`, icon: <ShoppingCart size={18} /> },
                  { label: "Calidad PAC", href: `/dashboard/proyectos/${id}/calidad`, icon: <ShieldAlert size={18} /> },
                  { label: "Copiloto IA", href: `/dashboard/proyectos/${id}/ia`, icon: <Sparkles size={18} /> },
                ]}
              />

            </BentoGridItem>
          </BentoGrid>
        </div>

      </div>
    </div>
  );
}
