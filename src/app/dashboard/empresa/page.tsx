"use client";

import React from "react";
import Link from "next/link";
import {
  Target,
  FileSignature,
  ShieldAlert,
  Building2,
  FileText,
  MapPin,
  ArrowRight,
} from "lucide-react";

// ── Paletas de acento — clases LITERALES (Tailwind JIT no genera clases
// armadas por template string tipo `bg-${accent}-500/10`; deben existir tal
// cual en el código fuente para que el compilador las incluya en el build). ──
const ACCENT_CLASSES: Record<
  string,
  { halo: string; iconBg: string; iconText: string; iconBorder: string }
> = {
  blue: { halo: "bg-blue-500/5", iconBg: "bg-blue-500/10", iconText: "text-blue-500", iconBorder: "border-blue-500/20" },
  indigo: { halo: "bg-indigo-500/5", iconBg: "bg-indigo-500/10", iconText: "text-indigo-500", iconBorder: "border-indigo-500/20" },
  rose: { halo: "bg-rose-500/5", iconBg: "bg-rose-500/10", iconText: "text-rose-500", iconBorder: "border-rose-500/20" },
  slate: { halo: "bg-slate-500/5", iconBg: "bg-slate-500/10", iconText: "text-slate-500", iconBorder: "border-slate-500/20" },
  cyan: { halo: "bg-cyan-500/5", iconBg: "bg-cyan-500/10", iconText: "text-cyan-500", iconBorder: "border-cyan-500/20" },
  emerald: { halo: "bg-emerald-500/5", iconBg: "bg-emerald-500/10", iconText: "text-emerald-500", iconBorder: "border-emerald-500/20" },
};

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: keyof typeof ACCENT_CLASSES;
  normativa: string;
  group: "datos" | "estrategia" | "directorio" | "auditoria";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Perfil de la Empresa",
    description: "Razón social, RUT, giro, representante legal y datos de contacto.",
    href: "/dashboard/empresa/perfil",
    icon: Building2,
    accent: "slate",
    normativa: "Datos Maestros",
    group: "datos",
  },
  {
    title: "Documentos de Empresa",
    description: "Escrituras, certificados, poderes y documentación corporativa vigente.",
    href: "/dashboard/empresa/documentos",
    icon: FileText,
    accent: "cyan",
    normativa: "Repositorio Legal",
    group: "datos",
  },
  {
    title: "Sucursales",
    description: "Oficinas, casas matrices y direcciones operativas de la empresa.",
    href: "/dashboard/empresa/sucursales",
    icon: MapPin,
    accent: "emerald",
    normativa: "Presencia Territorial",
    group: "datos",
  },
  {
    title: "Estrategia y Metas",
    description: "OKRs, KPIs de la compañía y planificación estratégica.",
    href: "/dashboard/empresa/estrategia",
    icon: Target,
    accent: "blue",
    normativa: "KPIs Corporativos",
    group: "estrategia",
  },
  {
    title: "Directorio y Actas",
    description: "Gestión de reuniones, acuerdos y firmas de directorio.",
    href: "/dashboard/empresa/directorio",
    icon: FileSignature,
    accent: "indigo",
    normativa: "Gobernanza",
    group: "directorio",
  },
  {
    title: "Auditoría Interna",
    description: "Reportes de control de calidad y cumplimiento normativo.",
    href: "/dashboard/empresa/auditoria",
    icon: ShieldAlert,
    accent: "rose",
    normativa: "ISO 9001 / Compliance",
    group: "auditoria",
  },
];

const GROUPS = [
  { id: "datos", label: "Datos de la Empresa", description: "Identidad, documentación y sucursales" },
  { id: "estrategia", label: "Visión y Objetivos", description: "Metas corporativas y estrategia" },
  { id: "directorio", label: "Gobierno Corporativo", description: "Directorio, firmas y actas" },
  { id: "auditoria", label: "Control y Auditoría", description: "Gestión de calidad y normativas" },
] as const;

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({ mod, index }: { mod: ModuleConfig; index: number }) {
  const Icon = mod.icon;
  const accent = ACCENT_CLASSES[mod.accent];

  return (
    <Link
      href={mod.href}
      className="group relative flex flex-col justify-between p-7 rounded-3xl transition-all duration-500 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:shadow-2xl overflow-hidden hover:-translate-y-1"
    >
      <div className={`absolute inset-0 ${accent.halo} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      <div className="relative z-10 flex items-start justify-between mb-8">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${accent.iconBg} ${accent.iconText} ${accent.iconBorder} group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-inner`}>
          <Icon size={24} strokeWidth={1.5} />
        </div>
        <span className="font-mono text-[11px] font-black tracking-[0.2em] text-[var(--text-muted)] opacity-60">
          {String(index).padStart(2, "0")}
        </span>
      </div>

      <div className="relative z-10">
        <h3 className="font-sora text-xl font-bold tracking-tight text-[var(--text-primary)] mb-2 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed font-medium min-h-[60px]">
          {mod.description}
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <Target size={12} className="text-[var(--text-muted)]" />
            {mod.normativa}
          </div>
          <div className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] transition-colors">
            <ArrowRight size={14} className="text-[var(--text-secondary)] group-hover:text-white transition-colors" />
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function EmpresaHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      <div className="mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <div className="absolute inset-0 bg-blue-500 rounded-xl blur-md opacity-20" />
            <Target size={16} className="text-blue-500 relative z-10" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Centro de Operaciones / Módulo Principal
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-6 font-sora">
              Gestión{" "}
              <span className="italic font-serif font-normal text-blue-500 relative">
                Corporativa
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-transparent rounded-full" />
              </span>
            </h1>
            <p className="text-base md:text-lg text-[var(--text-secondary)] leading-relaxed font-medium">
              Control general de la empresa. Planificación estratégica, gestión de directorio, auditoría interna y cumplimiento de normativas de calidad.
            </p>
          </div>

          <div className="hidden lg:flex items-center gap-4 bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            <div className="text-right">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Módulos Activos</div>
              <div className="text-2xl font-black text-[var(--text-primary)]">{MODULES.length}<span className="text-sm font-medium text-[var(--text-muted)] ml-1">/{MODULES.length}</span></div>
            </div>
            <div className="w-px h-12 bg-[var(--border-subtle)]" />
            <div className="text-left">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Estado del Sistema</div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-lg">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                Operación Normal
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-16 md:space-y-24">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupNumber = String(gIdx + 1).padStart(2, "0");

          return (
            <div key={group.id} className="relative">
              <div className="hidden lg:block absolute left-[31px] top-24 bottom-[-60px] w-px bg-gradient-to-b from-[var(--border-strong)] to-transparent opacity-20" />

              <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">

                <div className="lg:w-1/4 shrink-0 relative z-10">
                  <div className="sticky top-24">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-blue-500">
                        {groupNumber}
                      </div>
                      <div className="h-px flex-1 bg-[var(--border-subtle)] lg:hidden" />
                    </div>
                    <h2 className="font-sora text-2xl font-black tracking-tight text-[var(--text-primary)] mb-3 leading-tight">
                      {group.label}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed font-medium">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="lg:w-3/4">
                  <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
                    {groupModules.map((mod) => (
                      <ModuleCard
                        key={mod.href}
                        mod={mod}
                        index={MODULES.indexOf(mod) + 1}
                      />
                    ))}
                  </div>
                </div>

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
