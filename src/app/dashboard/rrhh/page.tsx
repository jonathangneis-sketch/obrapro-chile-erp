"use client";

import React from "react";
import { 
  Users, 
  LayoutList, 
  FolderOpen, 
  Award, 
  CheckSquare, 
  Clock, 
  ArrowRightLeft, 
  Calendar, 
  FileText, 
  BadgeDollarSign, 
  HeartPulse, 
  Building2, 
  UserCircle, 
  Briefcase, 
  GraduationCap,
  ShieldCheck,
  FileEdit
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { HrAlertsPanel } from "@/components/rrhh/HrAlertsPanel";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";

const subcontratoRepo = new SubcontratoRepository();

export default function RrhhHubPage() {
  const { sesion } = useAuth();
  const [dotacion, setDotacion] = React.useState<number | null>(null);
  const [subcontratos, setSubcontratos] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!sesion?.organizationId) return;
    
    rrhhDocumentosApplicationService.listTrabajadoresActivos(sesion.organizationId)
      .then(trabajadores => setDotacion(trabajadores.length))
      .catch(console.error);
      
    subcontratoRepo.listByOrganizationFlat(sesion.organizationId)
      .then(subs => setSubcontratos(subs.length))
      .catch(console.error);
  }, [sesion?.organizationId]);

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">
      
      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Recursos Humanos
            </h1>
            <p className="text-sm md:text-base text-zinc-500 dark:text-zinc-400 mt-4 max-w-2xl leading-relaxed font-medium">
              Gestión integral del talento. Nómina, remuneraciones, asistencia, ciclo de vida del empleado y cumplimiento laboral consolidado.
            </p>
          </div>

          {/* Top KPI Cards row - Premium Nested Architecture */}
          <div className="flex flex-wrap gap-4 items-stretch mt-4">
            
            {/* Dotación Activa */}
            <div className="flex-1 min-w-[280px] p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex gap-8 items-center h-full">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Users size={12} /> Dotación Activa
                  </span>
                  <div className="text-2xl font-black text-zinc-800 dark:text-zinc-100">
                    {dotacion !== null ? dotacion : "—"}
                  </div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                    Subcontratos
                  </span>
                  <div className="text-xl font-bold text-zinc-700 dark:text-zinc-300">
                    {subcontratos !== null ? subcontratos : "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Asistencia Terreno */}
            <div className="flex-1 min-w-[240px] p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Asistencia Hoy</span>
                <div title="Sin fuente de datos conectada" className="flex items-center gap-2 text-xs font-bold text-zinc-500 bg-zinc-500/10 px-2.5 py-1 rounded-md border border-zinc-500/20 w-fit cursor-help">
                  <CheckSquare size={14} /> —
                </div>
              </div>
            </div>

            {/* Cumplimiento Legal */}
            <div className="flex-1 min-w-[240px] p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Cumplimiento Legal</span>
                <div title="Sin fuente de datos conectada" className="flex items-center gap-2 text-xs font-bold text-zinc-500 bg-zinc-500/10 px-2.5 py-1 rounded-md border border-zinc-500/20 w-fit cursor-help">
                  <CheckSquare size={14} /> —
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <BentoGrid className="max-w-none items-start">
          {/* Left Column: 3 Cards */}
          <BentoGridItem colSpan={3} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* 1. Personas y Expedientes */}
            <PremiumModuleCard
              title="1. Personas y Expedientes"
              icon={<Briefcase size={22} />}
              themeColor="blue"
              links={[
                { label: "Directorio (Fichas y Expedientes)", href: "/dashboard/rrhh/trabajadores", icon: <Users size={18} /> },
                { label: "Contratos de Trabajo", href: "/dashboard/rrhh/contratos", icon: <FileText size={18} />, badge: "Código del Trabajo" },
                { label: "Documentos de Empresa", href: "/dashboard/rrhh/documentos-empresa", icon: <FolderOpen size={18} /> },
              ]}
            />

            {/* 2. Asistencia y Jornada */}
            <PremiumModuleCard
              title="2. Asistencia y Jornada"
              icon={<Clock size={22} />}
              themeColor="green"
              links={[
                { label: "Asistencia Diaria", href: "/dashboard/rrhh/asistencia", icon: <Clock size={18} /> },
                { label: "Control y Conciliación", href: "/dashboard/rrhh/conciliacion", icon: <ArrowRightLeft size={18} />, badge: "Art. 33 CT" },
                { label: "Marcaje Legal (QR) vs Digitado", href: "/dashboard/rrhh/asistencia/legal", icon: <ShieldCheck size={18} />, badge: "Res. Ex. 38" },
                { label: "Vacaciones y Permisos", href: "/dashboard/rrhh/vacaciones", icon: <Calendar size={18} />, badge: "Art. 67 CT" },
              ]}
            />

            {/* 3. Remuneraciones */}
            <PremiumModuleCard
              title="3. Remuneraciones"
              icon={<BadgeDollarSign size={22} />}
              themeColor="orange"
              links={[
                { label: "Liquidaciones", href: "/dashboard/rrhh/liquidaciones", icon: <FileText size={18} /> },
                { label: "Costos por Obra (Cotizaciones)", href: "/dashboard/rrhh/costos-por-obra", icon: <Building2 size={18} /> },
                { label: "Trabajo a Trato", href: "/dashboard/rrhh/tratos", icon: <Briefcase size={18} />, badge: "Art. 44 CT" },
                { label: "Previred y Mutuales", href: "/dashboard/rrhh/previred-mutual", icon: <Building2 size={18} />, badge: "Ley 16.744" },
                { label: "Finiquitos", href: "/dashboard/rrhh/finiquitos", icon: <FileText size={18} /> },
              ]}
            />

            {/* 4. Cumplimiento Laboral */}
            <PremiumModuleCard
              title="4. Cumplimiento Laboral"
              icon={<CheckSquare size={22} />}
              themeColor="gray"
              links={[
                { label: "Vencimientos y Alertas", href: "/dashboard/rrhh/vencimientos", icon: <Clock size={18} /> },
                { label: "Portal Ley Karin", href: "/dashboard/rrhh/ley-karin", icon: <FileText size={18} />, badge: "Ley 21.643" },
                { label: "Derechos ARCOP", href: "/dashboard/rrhh/derechos-arcop", icon: <FileEdit size={18} />, badge: "Ley 21.719" },
                { label: "Comité Paritario", href: "/dashboard/rrhh/cphs", icon: <Users size={18} />, badge: "DS N°54" },
                { label: "Capacitación SENCE", href: "/dashboard/rrhh/sence", icon: <GraduationCap size={18} /> },
              ]}
            />

          </BentoGridItem>

          {/* Right Column: Alerts Panel */}
          <BentoGridItem colSpan={1}>
            {/* Double-Bezel Wrapper for the legacy component or rewrite */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem]">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] overflow-hidden">
                <HrAlertsPanel />
              </div>
            </div>
          </BentoGridItem>
        </BentoGrid>
      </div>
    </div>
  );
}
