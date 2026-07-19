"use client";

import React from "react";
import Link from "next/link";
import { FileCog, ShieldCheck, ArrowUpRight } from "lucide-react";

export default function DocumentacionHubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);

  const MODULES = [
    {
      title: "Expediente DOM",
      description:
        "Permiso de Edificación, aprobaciones SEREMI y resoluciones sanitarias.",
      href: `/dashboard/proyectos/${id}/ejecucion/expediente-dom`,
      icon: FileCog,
      color: "text-amber-500",
      bgHover: "hover:bg-amber-500/5 hover:border-amber-500/30",
    },
    {
      title: "Permisos y Certificados",
      description:
        "Trazabilidad de tramitaciones, notarios, y pólizas de garantía.",
      href: `/dashboard/proyectos/${id}/permisos`,
      icon: ShieldCheck,
      color: "text-rose-500",
      bgHover: "hover:bg-rose-500/5 hover:border-rose-500/30",
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub del Proyecto
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Documentación{" "}
          <span className="text-amber-500 italic font-serif font-normal">
            Legal
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Bóveda digital de la obra. Todos los respaldos legales, técnicos y
          administrativos requeridos para la recepción final.
        </p>
      </div>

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
