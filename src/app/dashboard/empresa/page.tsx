"use client";

import React from "react";
import { 
  Building2, 
  FileText, 
  MapPin, 
  Target, 
  FileSignature, 
  ShieldAlert, 
  CheckCircle2,
  Activity
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { EmpresaCompliancePanel } from "@/components/empresa/EmpresaCompliancePanel";

export default function EmpresaHubPage() {
  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">
      
      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Centro de Operaciones / Módulo Principal
              </p>
            </div>
            
            <h1 className="text-5xl md:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Gestión <span className="italic font-serif font-normal text-slate-600 dark:text-slate-400">Corporativa</span>
            </h1>
            <p className="text-base text-zinc-500 dark:text-zinc-400 mt-4 max-w-2xl leading-relaxed font-medium">
              Control general de la empresa. Planificación estratégica, gestión de directorio, auditoría interna y cumplimiento de normativas de calidad.
            </p>
          </div>

          {/* Top KPI Cards row - Premium Nested Architecture */}
          <div className="flex flex-wrap gap-4 items-stretch mt-4">
            
            {/* Módulos Activos & Estado - Double Bezel */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex gap-8 items-center h-full">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Building2 size={12} /> Módulos Activos
                  </span>
                  <div className="text-2xl font-black text-zinc-800 dark:text-zinc-100">6<span className="text-sm font-medium text-zinc-400">/6</span></div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Activity size={12} /> Estado del Sistema
                  </span>
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    Operación Normal
                  </div>
                </div>
              </div>
            </div>

            {/* Compliance Alert */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Auditoría & Cumplimiento</span>
                <div className="flex items-center gap-2 text-xs font-bold text-green-600 dark:text-green-400 bg-green-500/10 px-2.5 py-1 rounded-md border border-green-500/20">
                  <CheckCircle2 size={14} /> Certificado ISO
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* Left Column: 4 Cards (2x2) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 xl:col-span-2">
            
            <PremiumModuleCard
              title="Datos de la Empresa"
              icon={<Building2 size={22} />}
              themeColor="gray"
              links={[
                { label: "Perfil de la Empresa", href: "/dashboard/empresa/perfil", icon: <Building2 size={18} />, badge: "Datos Maestros" },
                { label: "Documentos de Empresa", href: "/dashboard/empresa/documentos", icon: <FileText size={18} />, badge: "Repositorio Legal" },
                { label: "Sucursales", href: "/dashboard/empresa/sucursales", icon: <MapPin size={18} />, badge: "Presencia Territorial" },
              ]}
            />

            <PremiumModuleCard
              title="Visión y Objetivos"
              icon={<Target size={22} />}
              themeColor="blue"
              links={[
                { label: "Estrategia y Metas", href: "/dashboard/empresa/estrategia", icon: <Target size={18} />, badge: "KPIs Corporativos" },
              ]}
            />

            <PremiumModuleCard
              title="Gobierno Corporativo"
              icon={<FileSignature size={22} />}
              themeColor="indigo"
              links={[
                { label: "Directorio y Actas", href: "/dashboard/empresa/directorio", icon: <FileSignature size={18} />, badge: "Gobernanza" },
              ]}
            />

            <PremiumModuleCard
              title="Control y Auditoría"
              icon={<ShieldAlert size={22} />}
              themeColor="rose"
              links={[
                { label: "Auditoría Interna", href: "/dashboard/empresa/auditoria", icon: <ShieldAlert size={18} />, badge: "ISO 9001 / Compliance" },
              ]}
            />

          </div>

          {/* Right Column: Panel de Compliance y Estado */}
          <div className="flex flex-col gap-6 xl:col-span-1">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] min-h-[500px]">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] h-full overflow-hidden">
                <EmpresaCompliancePanel />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
