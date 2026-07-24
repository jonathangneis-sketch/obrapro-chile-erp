"use client";

import React from "react";
import Link from "next/link";
import {
  Users,
  FileText,
  DollarSign,
  ShieldCheck,
  Calendar,
  ScrollText,
  BookOpen,
  ArrowUpRight,
  QrCode,
  Briefcase,
  Pickaxe,
} from "lucide-react";

// ── Configuración de módulos ────────────────────────────────────────────────

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: string;
  normativa: string;
  isNew?: boolean;
  group: "personal" | "remuneraciones" | "terreno" | "desarrollo";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Trabajadores",
    description: "Ficha personal, ausentismos, amonestaciones y gestión integral del colaborador.",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    accent: "#2D6BE4",
    normativa: "Código del Trabajo",
    group: "personal",
  },
  {
    title: "Contratos",
    description: "Generación automática, anexos, firmas electrónicas y vigencias.",
    href: "/dashboard/rrhh/contratos",
    icon: FileText,
    accent: "#10b981",
    normativa: "Código del Trabajo",
    group: "personal",
  },
  {
    title: "Vacaciones",
    description: "Solicitudes, días progresivos, comprobantes y saldos por trabajador.",
    href: "/dashboard/rrhh/vacaciones",
    icon: Calendar,
    accent: "#6366f1",
    normativa: "Art. 68 y 73 CT",
    group: "personal",
  },
  {
    title: "Liquidaciones",
    description: "Cálculo de haberes, descuentos, horas extras y generación de colillas.",
    href: "/dashboard/rrhh/liquidaciones",
    icon: DollarSign,
    accent: "#eab308",
    normativa: "CT Arts. 41–68",
    group: "remuneraciones",
  },
  {
    title: "Previred y Mutual",
    description: "Consolidación de leyes sociales, certificados y pago de cotizaciones.",
    href: "/dashboard/rrhh/previred-mutual",
    icon: ShieldCheck,
    accent: "#f43f5e",
    normativa: "DL 3.500 · Ley 16.744",
    group: "remuneraciones",
  },
  {
    title: "Finiquitos",
    description: "Cálculo por causal, indemnizaciones, feriado proporcional y cartas de aviso.",
    href: "/dashboard/rrhh/finiquitos",
    icon: ScrollText,
    accent: "#a855f7",
    normativa: "Art. 159–163 CT",
    group: "remuneraciones",
  },
  {
    title: "Reloj Control",
    description: "Control QR, geocerca, marcaje masivo y exportación DT. Vistas por proyecto y consolidado global.",
    href: "/dashboard/rrhh/asistencia",
    icon: QrCode,
    accent: "#22c55e",
    normativa: "Res. Exenta N°38 DT",
    isNew: true,
    group: "terreno",
  },
  {
    title: "Control Subcontratistas",
    description: "Auditoría de F30-1, Previred y cruce de Responsabilidad Solidaria. Bloqueo automático de EEPP.",
    href: "/dashboard/rrhh/subcontratos",
    icon: Briefcase,
    accent: "#ff6b2b",
    normativa: "Ley 20.123",
    isNew: true,
    group: "terreno",
  },
  {
    title: "Tratos y Producción",
    description: "Gestión de anexos por obra, aprobación de avance físico y carga directa a liquidaciones.",
    href: "/dashboard/rrhh/tratos",
    icon: Pickaxe,
    accent: "#f97316",
    normativa: "Trato / Destajo",
    isNew: true,
    group: "terreno",
  },
  {
    title: "SENCE",
    description: "Capacitaciones, franquicia tributaria y evaluación de desempeño.",
    href: "/dashboard/rrhh/sence",
    icon: BookOpen,
    accent: "#06b6d4",
    normativa: "Franquicia Tributaria",
    group: "desarrollo",
  },
];

const GROUPS = [
  { id: "personal", label: "Ciclo del Colaborador", description: "Ingreso, contrato y descanso" },
  { id: "remuneraciones", label: "Remuneraciones y Cumplimiento", description: "Haberes, leyes sociales y término" },
  { id: "terreno", label: "Terreno y Obra", description: "Asistencia, subcontratos y producción" },
  { id: "desarrollo", label: "Desarrollo", description: "Capacitación y franquicia" },
] as const;

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({ mod, sheet }: { mod: ModuleConfig; sheet: number }) {
  const Icon = mod.icon;

  return (
    <Link
      href={mod.href}
      className="group relative flex flex-col h-full min-h-[210px] p-5 rounded-2xl border transition-all duration-300 bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:-translate-y-0.5 overflow-hidden"
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = `${mod.accent}55`;
        el.style.boxShadow = `0 14px 40px ${mod.accent}14`;
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = "var(--border-subtle)";
        el.style.boxShadow = "";
      }}
    >
      {/* Hairline de acento superior en hover */}
      <div
        className="absolute top-0 left-0 right-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, ${mod.accent}, transparent 80%)` }}
      />

      {/* Row superior: N° de lámina + Nuevo / flecha */}
      <div className="relative z-10 flex items-center justify-between mb-4">
        <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--text-muted)] opacity-60">
          {String(sheet).padStart(2, "0")}
        </span>
        {mod.isNew ? (
          <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-md text-[9px] font-black uppercase tracking-wider">
            Nuevo
          </div>
        ) : (
          <ArrowUpRight
            size={15}
            className="text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
          />
        )}
      </div>

      {/* Icono */}
      <div
        className="relative z-10 w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0 mb-3.5"
        style={{ background: `${mod.accent}15`, border: `1px solid ${mod.accent}25`, color: mod.accent }}
      >
        <Icon size={20} strokeWidth={1.5} />
      </div>

      {/* Contenido */}
      <div className="relative z-10 flex-1 flex flex-col">
        <h3 className="font-sora text-[15px] font-black tracking-tight text-[var(--text-primary)] mb-1.5 leading-tight">
          {mod.title}
        </h3>
        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed flex-1">
          {mod.description}
        </p>
        <span className="self-start mt-3 font-mono text-[9.5px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-md px-2 py-1">
          {mod.normativa}
        </span>
      </div>
    </Link>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function RRHHHubPage() {
  return (
    <div className="min-h-screen max-w-7xl mx-auto px-6 md:px-10 pb-20 pt-8">
      {/* Header */}
      <div className="mb-12">
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]"
            style={{ boxShadow: "0 0 8px var(--primary)" }}
          />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-none text-[var(--text-primary)] mb-4">
          Capital{" "}
          <span className="italic font-serif font-normal" style={{ color: "var(--primary)" }}>
            Humano
          </span>
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-xl">
          Gestión integral del equipo de trabajo. Desde la contratación hasta el cálculo centralizado de remuneraciones y obligaciones laborales.
        </p>
      </div>

      {/* Grupos de módulos */}
      <div className="flex flex-col gap-12">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          return (
            <div key={group.id}>
              {/* Group Header — división de lámina numerada */}
              <div className="flex items-center gap-3 mb-5">
                <span className="font-mono text-[10px] font-bold text-[var(--primary)] border border-[var(--primary)]/25 bg-[var(--primary)]/[0.08] rounded-md px-1.5 py-0.5">
                  {String(gIdx + 1).padStart(2, "0")}
                </span>
                <div>
                  <h2 className="font-sora text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
                    {group.label}
                  </h2>
                  <p className="text-[10px] text-[var(--text-muted)] font-medium mt-0.5">
                    {group.description}
                  </p>
                </div>
              </div>

              {/* Cards Grid */}
              <div
                className={`grid gap-4 ${
                  groupModules.length === 3
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    : groupModules.length === 1
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                    : "grid-cols-1 sm:grid-cols-2"
                }`}
              >
                {groupModules.map((mod) => (
                  <ModuleCard key={mod.href} mod={mod} sheet={MODULES.indexOf(mod) + 1} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
