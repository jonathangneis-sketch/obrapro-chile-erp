"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FileText,
  FolderOpen,
  ClipboardCheck,
  HardHat,
  ArrowUpRight,
} from "lucide-react";

export default function LegalHubPage() {
  const MODULES = [
    {
      title: "Permisos DOM",
      description:
        "Edificación, roturas, grúas y cierres perimetrales con la Dirección de Obras.",
      href: "/dashboard/legal/permisos-dom",
      icon: FileText,
      color: "text-rose-500",
      bgHover: "hover:bg-rose-500/5 hover:border-rose-500/30",
      glow: "bg-rose-500",
    },
    {
      title: "Expediente",
      description:
        "Planos As-Built, especificaciones técnicas y trazabilidad documental.",
      href: "/dashboard/legal/expediente",
      icon: FolderOpen,
      color: "text-amber-500",
      bgHover: "hover:bg-amber-500/5 hover:border-amber-500/30",
      glow: "bg-amber-500",
    },
    {
      title: "Recepciones",
      description:
        "Hitos de avance, certificados de dotación, ascensores y recepciones finales.",
      href: "/dashboard/legal/recepciones",
      icon: ClipboardCheck,
      color: "text-emerald-500",
      bgHover: "hover:bg-emerald-500/5 hover:border-emerald-500/30",
      glow: "bg-emerald-500",
    },
    {
      title: "Inspección Técnica (ITO)",
      description:
        "Informes de calidad, hitos de supervisión y protocolos normativos.",
      href: "/dashboard/legal/ito",
      icon: HardHat,
      color: "text-indigo-500",
      bgHover: "hover:bg-indigo-500/5 hover:border-indigo-500/30",
      glow: "bg-indigo-500",
    },
    {
      title: "Auditorías de Subcontratos",
      description:
        "Certificados F30, F30-1, DT y Mutual por subcontratista y periodo.",
      href: "/dashboard/legal/auditorias",
      icon: ShieldCheck,
      color: "text-cyan-500",
      bgHover: "hover:bg-cyan-500/5 hover:border-cyan-500/30",
      glow: "bg-cyan-500",
    },
    {
      title: "Cumplimiento Normativo",
      description:
        "Registra y da seguimiento a la normativa laboral, tributaria, ambiental y de seguridad que aplica a tu empresa.",
      href: "/dashboard/legal/normativas",
      icon: FileText,
      color: "text-violet-500",
      bgHover: "hover:bg-violet-500/5 hover:border-violet-500/30",
      glow: "bg-violet-500",
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Gestión{" "}
          <span className="text-rose-500 italic font-serif font-normal">
            Legal
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Cumplimiento normativo y trazabilidad administrativa. Mantén en regla
          todos los permisos, recepciones y el expediente municipal del
          proyecto.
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
