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
    <div className="flex flex-col p-4 md:p-6 lg:p-8 bg-[var(--bg-surface)] min-h-[100dvh]">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--border-strong)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro de Operaciones / Módulo Principal
              </p>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Gestión Corporativa
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Control general de la empresa. Planificación estratégica, gestión de directorio, auditoría interna y cumplimiento de normativas de calidad.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Módulos Activos & Estado */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group hover:bg-[var(--ink)] transition-colors duration-300">
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2 group-hover:text-[var(--text-muted)]">
                <Building2 size={14} /> Módulos Activos
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">
                6<span className="text-lg text-[var(--text-muted)]">/6</span>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2 text-left sm:text-right">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">
                Estado del Sistema
              </span>
              <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--status-success)] group-hover:border-[var(--status-success)] group-hover:text-[var(--bg-surface)] transition-colors">
                <span className="w-1.5 h-1.5 shrink-0 bg-[var(--status-success)] animate-pulse" /> <span className="truncate">Operación Normal</span>
              </div>
            </div>
          </div>

          {/* Compliance Alert */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--ink)] transition-colors duration-300">
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">Auditoría & Cumplimiento</span>
            <div className="inline-flex items-center gap-2 px-3 py-2 bg-[var(--bg-base)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--bg-surface)] transition-colors w-fit">
              <CheckCircle2 size={14} /> Certificado ISO
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          
          {/* Main Modules (Left Column) */}
          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            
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

          {/* Compliance Panel (Right Column) */}
          <div className="xl:col-span-1 border border-[var(--text-primary)] bg-[var(--bg-surface)] overflow-hidden">
            <EmpresaCompliancePanel />
          </div>
        </div>
      </div>
    </div>
  );
}
