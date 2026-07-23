"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Users,
  FileText,
  Briefcase,
  ArrowUpRight,
  ChevronLeft,
} from "lucide-react";

export default function CRMHubPage() {
  const MODULES = [
    {
      title: "Pipeline de Ventas",
      description:
        "Visualización Kanban del embudo de conversión, oportunidades y proyecciones.",
      href: "/dashboard/crm/pipeline",
      icon: Activity,
      color: "text-teal-500",
      bgHover: "hover:bg-teal-500/5 hover:border-teal-500/30",
    },
    {
      title: "Gestión de Clientes",
      description:
        "Directorio de clientes, historial de interacciones, reuniones y datos de contacto.",
      href: "/dashboard/crm/clientes",
      icon: Users,
      color: "text-sky-500",
      bgHover: "hover:bg-sky-500/5 hover:border-sky-500/30",
    },
    {
      title: "Contratos Comerciales",
      description:
        "Borradores, negociaciones y repositorio de acuerdos comerciales vigentes.",
      href: "/dashboard/crm/contratos",
      icon: FileText,
      color: "text-violet-500",
      bgHover: "hover:bg-violet-500/5 hover:border-violet-500/30",
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors w-fit mb-2">
          <ChevronLeft size={16} />
          Volver al Dashboard
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Gestión{" "}
          <span className="text-teal-500 italic font-serif font-normal">
            Comercial
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Centro de relaciones corporativas y ventas. Administra el pipeline de
          proyectos, haz seguimiento de tus clientes clave y centraliza tus
          contratos.
        </p>
      </div>

      {/* Premium Bento Grid */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => (
          <Link
            key={idx}
            href={mod.href}
            className={`group relative flex flex-col p-8 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[#0B0F17] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1 ${mod.bgHover}`}
          >
            <div className="flex items-start justify-between mb-16 relative z-10">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-[var(--bg-base)] /[0.03] border border-[var(--border-subtle)] /[0.05] group-hover:scale-110 transition-transform duration-500 ${mod.color}`}
              >
                <mod.icon size={26} strokeWidth={1.5} />
              </div>
              <ArrowUpRight
                size={24}
                className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] dark:group-hover:text-[var(--text-primary)] transition-colors duration-300"
              />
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
