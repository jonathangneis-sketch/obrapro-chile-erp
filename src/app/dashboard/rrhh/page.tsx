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
  ClipboardList,
} from "lucide-react";

type Module = {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  color: string;
  bgHover: string;
  badge?: boolean;
};

const MODULES: Module[] = [
  {
    title: "Trabajadores",
    description:
      "Ficha personal, ausentismos, amonestaciones y gestión integral del colaborador.",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    color: "text-[var(--primary)]",
    bgHover: "hover:bg-blue-500/5 hover:border-blue-500/30",
  },
  {
    title: "Contratos",
    description:
      "Generación automática, anexos, firmas electrónicas y vigencias.",
    href: "/dashboard/rrhh/contratos",
    icon: FileText,
    color: "text-emerald-500",
    bgHover: "hover:bg-emerald-500/5 hover:border-emerald-500/30",
  },
  {
    title: "Liquidaciones",
    description:
      "Cálculo de haberes, descuentos, horas extras y generación de colillas.",
    href: "/dashboard/rrhh/liquidaciones",
    icon: DollarSign,
    color: "text-amber-500",
    bgHover: "hover:bg-amber-500/5 hover:border-amber-500/30",
  },
  {
    title: "Previred y Mutual",
    description:
      "Consolidación de leyes sociales, certificados y pago de cotizaciones.",
    href: "/dashboard/rrhh/previred-mutual",
    icon: ShieldCheck,
    color: "text-rose-500",
    bgHover: "hover:bg-rose-500/5 hover:border-rose-500/30",
  },
  {
    title: "Vacaciones",
    description:
      "Solicitudes, días progresivos, comprobantes y saldos por trabajador.",
    href: "/dashboard/rrhh/vacaciones",
    icon: Calendar,
    color: "text-indigo-500",
    bgHover: "hover:bg-indigo-500/5 hover:border-indigo-500/30",
  },
  {
    title: "Finiquitos",
    description:
      "Cálculo por causal, indemnizaciones, feriado proporcional y cartas de aviso.",
    href: "/dashboard/rrhh/finiquitos",
    icon: ScrollText,
    color: "text-purple-500",
    bgHover: "hover:bg-purple-500/5 hover:border-purple-500/30",
  },
  {
    title: "SENCE",
    description:
      "Capacitaciones, franquicia tributaria y evaluación de desempeño.",
    href: "/dashboard/rrhh/sence",
    icon: BookOpen,
    color: "text-cyan-500",
    bgHover: "hover:bg-cyan-500/5 hover:border-cyan-500/30",
  },
  {
    title: "Asistencia",
    description:
      "Control QR, geocerca y hash SHA-256. Cumplimiento Res. Exenta N°38 y Ley 40 Horas.",
    href: "/dashboard/rrhh/asistencia",
    icon: QrCode,
    color: "text-green-500",
    bgHover: "hover:bg-green-500/5 hover:border-green-500/30",
    badge: true,
  },
  {
    title: "Asistencia Global",
    description:
      "Dashboard live, QR manager por proyecto, marcaje masivo capataz y exportación DT.",
    href: "/dashboard/rrhh/asistencia-global",
    icon: ClipboardList,
    color: "text-teal-500",
    bgHover: "hover:bg-teal-500/5 hover:border-teal-500/30",
    badge: true,
  },
];

export default function RRHHHubPage() {
  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Capital{" "}
          <span className="text-[var(--primary)] italic font-serif font-normal">
            Humano
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Gestión integral del equipo de trabajo. Desde la contratación hasta el
          cálculo centralizado de remuneraciones y obligaciones laborales.
        </p>
      </div>

      {/* Premium Bento Grid */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => (
          <Link
            key={idx}
            href={mod.href}
            className={[
              "group relative flex flex-col p-8 rounded-[2rem]",
              "bg-[var(--bg-surface)] dark:bg-[#0B0F17]",
              "border border-[var(--border-default)] /[0.05]",
              "shadow-xl shadow-slate-200/50 dark:shadow-none",
              "overflow-hidden transition-all duration-500 hover:-translate-y-1",
              mod.bgHover,
            ].join(" ")}
          >
            <div className="flex items-start justify-between mb-16 relative z-10">
              <div
                className={[
                  "w-14 h-14 rounded-2xl flex items-center justify-center",
                  "bg-[var(--bg-base)] /[0.03]",
                  "border border-[var(--border-subtle)] /[0.05]",
                  "group-hover:scale-110 transition-transform duration-500",
                  mod.color,
                ].join(" ")}
              >
                <mod.icon size={26} strokeWidth={1.5} />
              </div>
              <div className="flex items-center gap-2">
                {mod.badge && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 border border-green-500/20 uppercase tracking-wider">
                    Nuevo
                  </span>
                )}
                <ArrowUpRight
                  size={24}
                  className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] dark:group-hover:text-[var(--text-primary)] transition-colors duration-300"
                />
              </div>
            </div>

            <div className="mt-auto relative z-10">
              <h3 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-3">
                {mod.title}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] font-medium leading-relaxed">
                {mod.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
