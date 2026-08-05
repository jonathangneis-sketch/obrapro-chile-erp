"use client";

import React from "react";
import Link from "next/link";
import {
  Scale,
  Gavel,
  Shield,
  FileCheck,
  Building2,
  ClipboardCheck,
  FileText,
  ScrollText,
  Landmark,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";

// ── Paletas de acento — clases LITERALES (Tailwind JIT no genera clases
// armadas por template string tipo `bg-${accent}-500/10`; deben existir tal
// cual en el código fuente para que el compilador las incluya en el build). ──
const ACCENT_CLASSES: Record<
  string,
  { halo: string; iconBg: string; iconText: string; iconBorder: string }
> = {
  blue: { halo: "bg-blue-500/5", iconBg: "bg-blue-500/10", iconText: "text-blue-500", iconBorder: "border-blue-500/20" },
  emerald: { halo: "bg-emerald-500/5", iconBg: "bg-emerald-500/10", iconText: "text-emerald-500", iconBorder: "border-emerald-500/20" },
  rose: { halo: "bg-rose-500/5", iconBg: "bg-rose-500/10", iconText: "text-rose-500", iconBorder: "border-rose-500/20" },
  amber: { halo: "bg-amber-500/5", iconBg: "bg-amber-500/10", iconText: "text-amber-500", iconBorder: "border-amber-500/20" },
  slate: { halo: "bg-[var(--text-muted)]/5", iconBg: "bg-[var(--text-muted)]/10", iconText: "text-[var(--text-muted)]", iconBorder: "border-[var(--text-muted)]/20" },
  cyan: { halo: "bg-cyan-500/5", iconBg: "bg-cyan-500/10", iconText: "text-cyan-500", iconBorder: "border-cyan-500/20" },
};

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: keyof typeof ACCENT_CLASSES;
  normativa: string;
  group: "contratos" | "litigios" | "dom" | "normativa";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Contratos Corporativos",
    description: "Repositorio de contratos de consorcios, promesas de compraventa y acuerdos.",
    href: "/dashboard/legal/contratos",
    icon: Scale,
    accent: "blue",
    normativa: "Gestión Contractual",
    group: "contratos",
  },
  {
    title: "Pólizas y Garantías",
    description: "Control de vencimientos, renovaciones y montos de boletas de garantía.",
    href: "/dashboard/legal/garantias",
    icon: Shield,
    accent: "emerald",
    normativa: "Boletas de Garantía",
    group: "contratos",
  },
  {
    title: "Juicios y Demandas",
    description: "Estado de causas laborales o civiles y provisiones legales.",
    href: "/dashboard/legal/juicios",
    icon: Gavel,
    accent: "rose",
    normativa: "Control de Causas",
    group: "litigios",
  },
  {
    title: "Auditorías de Cumplimiento",
    description: "F30-1, certificados DT y Mutual de subcontratistas por proyecto.",
    href: "/dashboard/legal/auditorias",
    icon: ClipboardCheck,
    accent: "amber",
    normativa: "Ley 20.123 Subcontratación",
    group: "litigios",
  },
  {
    title: "Permisos DOM",
    description: "Seguimiento de permisos de edificación y plazos ante la Dirección de Obras.",
    href: "/dashboard/legal/permisos-dom",
    icon: Building2,
    accent: "slate",
    normativa: "Ley 21.718 · OGUC",
    group: "dom",
  },
  {
    title: "Recepciones DOM",
    description: "Recepción municipal de obra, observaciones y certificados finales.",
    href: "/dashboard/legal/recepciones",
    icon: FileCheck,
    accent: "cyan",
    normativa: "OGUC · Recepción Final",
    group: "dom",
  },
  {
    title: "Informes ITO",
    description: "Inspección técnica de obra: informes de avance y observaciones.",
    href: "/dashboard/legal/ito",
    icon: ScrollText,
    accent: "blue",
    normativa: "Inspección Técnica",
    group: "dom",
  },
  {
    title: "Expediente Técnico",
    description: "Documentación técnica y legal centralizada del proyecto.",
    href: "/dashboard/legal/expediente",
    icon: FileText,
    accent: "slate",
    normativa: "Repositorio Documental",
    group: "dom",
  },
  {
    title: "Normativas",
    description: "Catálogo de normativa laboral, tributaria, ambiental y de seguridad vigente.",
    href: "/dashboard/legal/normativas",
    icon: Landmark,
    accent: "emerald",
    normativa: "Actualización Normativa",
    group: "normativa",
  },
];

const GROUPS = [
  { id: "contratos", label: "Contratos y Garantías", description: "Resguardo de acuerdos y boletas de garantía" },
  { id: "litigios", label: "Litigios y Cumplimiento", description: "Causas legales y auditorías de subcontratistas" },
  { id: "dom", label: "Documentación de Obra (DOM)", description: "Permisos, recepciones e inspección técnica" },
  { id: "normativa", label: "Normativa", description: "Catálogo normativo vigente" },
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
            <Scale size={12} className="text-[var(--text-muted)]" />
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

export default function LegalHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      <div className="mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-[var(--text-muted)]/10 border border-[var(--text-muted)]/20">
            <div className="absolute inset-0 bg-[var(--text-muted)] rounded-xl blur-md opacity-20" />
            <Scale size={16} className="text-[var(--text-muted)] relative z-10" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Centro de Operaciones / Módulo Principal
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-6 font-sora">
              Gestión{" "}
              <span className="italic font-serif font-normal text-[var(--text-muted)] relative">
                Legal
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-slate-500 to-transparent rounded-full" />
              </span>
            </h1>
            <p className="text-base md:text-lg text-[var(--text-secondary)] leading-relaxed font-medium">
              Protección y normativas corporativas. Repositorio central de contratos, control de pólizas de garantía, causas legales y documentación de obra ante la DOM.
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
                Blindaje Legal
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Banner Ejecutivo Zero-Trust & Blindaje Ley 20.123 ── */}
      <div className="mb-14 p-6 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden shadow-sm">
        <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/30 shadow-inner">
            <AlertTriangle size={24} strokeWidth={2} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-black uppercase tracking-wider bg-amber-500 text-amber-950 px-2 py-0.5 rounded-md font-mono">
                RETENCIÓN PREVENTIVA ACTIVA
              </span>
              <span className="text-xs font-bold text-amber-500 font-mono">
                LEY N° 20.123 · CHILE
              </span>
            </div>
            <p className="text-sm font-bold text-[var(--text-primary)] mb-1 font-sora">
              Protección de Responsabilidad Solidaria en Terreno
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-3xl">
              El motor de auditoría <strong className="text-[var(--text-primary)]">Zero-Trust</strong> de ObraPro monitorea en tiempo real las certificaciones F30 y F30-1 de los subcontratos. Si un contratista presenta cotizaciones previsionales vencidas (Previred), el sistema bloquea automáticamente la liberación de sus Estados de Pago (EEPP) en Tesorería.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/legal/auditorias"
          className="shrink-0 bg-amber-500 hover:bg-amber-400 text-amber-950 px-5 py-3 rounded-2xl text-xs font-extrabold uppercase tracking-wider transition-all shadow-md hover:scale-105 flex items-center gap-2"
        >
          Ver Auditorías F30
          <ArrowRight size={14} strokeWidth={2.5} />
        </Link>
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
                      <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-[var(--text-muted)]">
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
