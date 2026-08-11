"use client";

import React from "react";
import Link from "next/link";
import {
  IdCard,
  FileText,
  DollarSign,
  ShieldCheck,
  Calendar,
  ScrollText,
  BookOpen,
  ArrowRight,
  QrCode,
  Briefcase,
  Pickaxe,
  Users,
} from "lucide-react";

const ACCENT_CLASSES: Record<
  string,
  { halo: string; iconBg: string; iconText: string; iconBorder: string }
> = {
  blue: { halo: "bg-blue-500/5", iconBg: "bg-blue-500/10", iconText: "text-blue-500", iconBorder: "border-blue-500/20" },
  indigo: { halo: "bg-indigo-500/5", iconBg: "bg-indigo-500/10", iconText: "text-indigo-500", iconBorder: "border-indigo-500/20" },
  amber: { halo: "bg-amber-500/5", iconBg: "bg-amber-500/10", iconText: "text-amber-500", iconBorder: "border-amber-500/20" },
  rose: { halo: "bg-rose-500/5", iconBg: "bg-rose-500/10", iconText: "text-rose-500", iconBorder: "border-rose-500/20" },
  purple: { halo: "bg-purple-500/5", iconBg: "bg-purple-500/10", iconText: "text-purple-500", iconBorder: "border-purple-500/20" },
  green: { halo: "bg-emerald-500/5", iconBg: "bg-emerald-500/10", iconText: "text-emerald-500", iconBorder: "border-emerald-500/20" },
  orange: { halo: "bg-orange-500/5", iconBg: "bg-orange-500/10", iconText: "text-orange-500", iconBorder: "border-orange-500/20" },
  cyan: { halo: "bg-cyan-500/5", iconBg: "bg-cyan-500/10", iconText: "text-cyan-500", iconBorder: "border-cyan-500/20" },
};

// ── Configuración de módulos ────────────────────────────────────────────────

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: keyof typeof ACCENT_CLASSES;
  normativa: string;
  isNew?: boolean;
  group: "personal" | "remuneraciones" | "terreno" | "desarrollo";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Expediente y Contratos",
    description: "Ficha personal, contratos automáticos, ausentismos, firmas y gestión integral del colaborador.",
    href: "/dashboard/rrhh/trabajadores",
    icon: IdCard,
    accent: "blue",
    normativa: "Código del Trabajo",
    group: "personal",
  },
  {
    title: "Vacaciones",
    description: "Solicitudes, días progresivos, comprobantes y saldos por trabajador.",
    href: "/dashboard/rrhh/vacaciones",
    icon: Calendar,
    accent: "indigo",
    normativa: "Art. 68 y 73 CT",
    group: "personal",
  },
  {
    title: "Liquidaciones",
    description: "Cálculo de haberes, descuentos, horas extras y generación de colillas.",
    href: "/dashboard/rrhh/liquidaciones",
    icon: DollarSign,
    accent: "amber",
    normativa: "CT Arts. 41–68",
    group: "remuneraciones",
  },
  {
    title: "Previred y Mutual",
    description: "Consolidación de leyes sociales, certificados y pago de cotizaciones.",
    href: "/dashboard/rrhh/previred-mutual",
    icon: ShieldCheck,
    accent: "rose",
    normativa: "DL 3.500 · Ley 16.744",
    group: "remuneraciones",
  },
  {
    title: "Finiquitos",
    description: "Cálculo por causal, indemnizaciones, feriado proporcional y cartas de aviso.",
    href: "/dashboard/rrhh/finiquitos",
    icon: ScrollText,
    accent: "purple",
    normativa: "Art. 159–163 CT",
    group: "remuneraciones",
  },
  {
    title: "Reloj Control",
    description: "Control QR, geocerca, marcaje masivo y exportación DT. Vistas por proyecto y consolidado global.",
    href: "/dashboard/rrhh/asistencia",
    icon: QrCode,
    accent: "green",
    normativa: "Res. Exenta N°38 DT",
    isNew: true,
    group: "terreno",
  },
  {
    title: "Control Subcontratistas",
    description: "Auditoría de F30-1, Previred y cruce de Responsabilidad Solidaria. Bloqueo automático de EEPP.",
    href: "/dashboard/abastecimiento/subcontratos",
    icon: Briefcase,
    accent: "orange",
    normativa: "Ley 20.123",
    isNew: true,
    group: "terreno",
  },
  {
    title: "Tratos y Producción",
    description: "Gestión de anexos por obra, aprobación de avance físico y carga directa a liquidaciones.",
    href: "/dashboard/rrhh/tratos",
    icon: Pickaxe,
    accent: "orange",
    normativa: "Trato / Destajo",
    isNew: true,
    group: "terreno",
  },
  {
    title: "SENCE",
    description: "Capacitaciones, franquicia tributaria y evaluación de desempeño.",
    href: "/dashboard/rrhh/sence",
    icon: BookOpen,
    accent: "cyan",
    normativa: "Franquicia Tributaria",
    group: "desarrollo",
  },
];

const GROUPS = [
  { id: "personal", label: "Ciclo del Colaborador", description: "Ingreso, contrato y descanso" },
  { id: "remuneraciones", label: "Remuneraciones y Cumplimiento", description: "Haberes, leyes sociales y término" },
  { id: "terreno", label: "Terreno y Obra", description: "Asistencia, subcontratos y producción" },
  { id: "desarrollo", label: "Desarrollo y Talento", description: "Capacitación y franquicia SENCE" },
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
      {/* Fondo sutil (Halo) en hover según el acento */}
      <div className={`absolute inset-0 ${accent.halo} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      {/* Cabecera de la Tarjeta */}
      <div className="relative z-10 flex items-start justify-between mb-8">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${accent.iconBg} ${accent.iconText} ${accent.iconBorder} group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-inner`}>
          <Icon size={24} strokeWidth={1.5} />
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <span className="font-mono text-[11px] font-black tracking-[0.2em] text-[var(--text-muted)] opacity-60">
            {String(index).padStart(2, "0")}
          </span>
          {mod.isNew && (
            <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg">
              NUEVO
            </span>
          )}
        </div>
      </div>

      {/* Contenido de la Tarjeta */}
      <div className="relative z-10">
        <h3 className="font-sora text-xl font-bold tracking-tight text-[var(--text-primary)] mb-2 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed font-medium min-h-[60px]">
          {mod.description}
        </p>
        
        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <BookOpen size={12} className="text-[var(--text-muted)]" />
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

export default function RRHHHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      {/* Header Premium */}
      <div className="mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <div className="absolute inset-0 bg-blue-500 rounded-xl blur-md opacity-20" />
            <Users size={16} className="text-blue-500 relative z-10" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Centro de Operaciones / Módulo Principal
          </span>
        </div>
        
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-6 font-sora">
              Capital{" "}
              <span className="italic font-serif font-normal text-[var(--primary)] relative">
                Humano
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-[var(--primary)] to-transparent rounded-full" />
              </span>
            </h1>
            <p className="text-base md:text-lg text-[var(--text-secondary)] leading-relaxed font-medium">
              Gestión integral del equipo de trabajo de la constructora. Desde el proceso de contratación, reloj control georreferenciado, cálculo automatizado de remuneraciones, hasta el estricto cumplimiento legal.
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
                Leyes 100% Cubiertas
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Estructura Agrupada por Fases */}
      <div className="space-y-16 md:space-y-24">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupNumber = String(gIdx + 1).padStart(2, "0");
          
          return (
            <div key={group.id} className="relative">
              {/* Línea conectora lateral (solo visual en desktop) */}
              <div className="hidden lg:block absolute left-[31px] top-24 bottom-[-60px] w-px bg-gradient-to-b from-[var(--border-default)] to-transparent opacity-20" />
              
              <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
                
                {/* Cabecera del Grupo (Columna Izquierda) */}
                <div className="lg:w-1/4 shrink-0 relative z-10">
                  <div className="sticky top-24">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-[var(--primary)]">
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

                {/* Tarjetas del Grupo (Columna Derecha) */}
                <div className="lg:w-3/4">
                  <div className={`grid gap-6 ${
                    groupModules.length === 3
                      ? "grid-cols-1 md:grid-cols-3"
                      : groupModules.length === 1
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                  }`}>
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
