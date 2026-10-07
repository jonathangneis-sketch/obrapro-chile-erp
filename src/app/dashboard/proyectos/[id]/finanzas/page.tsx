"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Package,
  FileText,
  CheckCircle,
  BarChart3,
  ArrowUpRight,
} from "lucide-react";

export default function FinanzasProyectoHubPage() {
  const params = useParams();
  const id = params?.id as string;

  const MODULES = [
    {
      title: "Estados de Pago",
      description: "Emisión de EDPs al mandante y control de retenciones.",
      href: `/dashboard/proyectos/${id}/finanzas/edp`,
      icon: FileText,
      color: "text-[var(--status-success)]",
      bgHover: "hover:bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)] hover:border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]",
    },
    {
      title: "Aprobaciones de Pago",
      description: "Flujo de aprobación para V°B° de jefatura de obra.",
      href: `/dashboard/proyectos/${id}/finanzas/aprobaciones`,
      icon: CheckCircle,
      color: "text-[var(--primary)]",
      bgHover: "hover:bg-[color-mix(in_srgb,var(--primary)_5%,transparent)] hover:border-[color-mix(in_srgb,var(--primary)_30%,transparent)]",
    },
    {
      title: "F29 Tributario (Proporcional)",
      description:
        "Crédito fiscal generado por la obra para consolidación global.",
      href: `/dashboard/proyectos/${id}/finanzas/f29`,
      icon: BarChart3,
      color: "text-[var(--status-warning)]",
      bgHover: "hover:bg-[color-mix(in_srgb,var(--status-warning)_5%,transparent)] hover:border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]",
    },
  ];

  return (
    <div className="relative min-h-full p-4 @xl:p-6 @3xl:p-12 @5xl:p-16 max-w-7xl mx-auto">
      <div className="relative z-10 mb-10 @3xl:mb-16 flex flex-col gap-4 min-w-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-[var(--status-info)] shadow-[0_0_10px_rgba(59,130,246,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub del Proyecto
          </span>
        </div>
        <h1 className="text-4xl @3xl:text-6xl break-words font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Finanzas de la{" "}
          <span className="text-[var(--primary)] italic font-serif font-normal">
            Obra
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Control financiero descentralizado. Mantén un seguimiento riguroso de
          cada peso invertido y cobrado en este contrato.
        </p>
      </div>

      <div className="relative z-10 grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => (
          <Link
            key={idx}
            href={mod.href}
            className={`group relative flex flex-col min-w-0 p-6 @md:p-8 rounded-none bg-[var(--bg-surface)] border border-[var(--border-default)] /[0.05] shadow-xl shadow-[color:color-mix(in_srgb,var(--border-subtle)_50%,transparent)] dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1 ${mod.bgHover}`}
          >
            <div className="flex items-start justify-between mb-10 @md:mb-16 relative z-10">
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
