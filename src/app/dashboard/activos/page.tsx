"use client";

import React from "react";
import Link from "next/link";
import { Truck, Box, Wrench, ShieldCheck, ArrowUpRight } from "lucide-react";

export default function ActivosHubPage() {
  const MODULES = [
    {
      title: "Inventario Físico",
      description:
        "Registro de activos fijos con código, valor libro, depreciación y ubicación actual.",
      href: "/dashboard/activos/inventario",
      icon: Box,
      color: "text-purple-500",
      bgHover: "hover:bg-purple-500/5 hover:border-purple-500/30",
    },
    {
      title: "Maquinaria Pesada",
      description:
        "Ficha técnica de equipos mayores. Control de horas máquina, rendimiento y asignación.",
      href: "/dashboard/activos/maquinaria",
      icon: Truck,
      color: "text-emerald-500",
      bgHover: "hover:bg-emerald-500/5 hover:border-emerald-500/30",
    },
    {
      title: "Plan de Mantenciones",
      description:
        "Programa de mantenciones preventivas y correctivas. Historial y repuestos.",
      href: "/dashboard/activos/mantenciones",
      icon: Wrench,
      color: "text-amber-500",
      bgHover: "hover:bg-amber-500/5 hover:border-amber-500/30",
    },
    {
      title: "Pólizas y Seguros",
      description:
        "Control de pólizas de seguro de equipos, deducibles, siniestros y renovaciones.",
      href: "/dashboard/activos/seguros",
      icon: ShieldCheck,
      color: "text-[var(--primary)]",
      bgHover: "hover:bg-blue-500/5 hover:border-blue-500/30",
      pronto: true,
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Activos y{" "}
          <span className="text-purple-500 italic font-serif font-normal">
            Maquinaria
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Centro de control integral para inventario físico, gestión de
          maquinaria pesada, seguros y programas de mantenciones preventivas y
          correctivas de la empresa.
        </p>
      </div>

      {/* Premium Bento Grid */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => {
          const cardBody = (
            <>
              <div className="flex items-start justify-between mb-16 relative z-10">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-[var(--bg-base)] /[0.03] border border-[var(--border-subtle)] /[0.05] group-hover:scale-110 transition-transform duration-500 ${mod.color}`}
                >
                  <mod.icon size={26} strokeWidth={1.5} />
                </div>
                {mod.pronto ? (
                  <span className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    Próximamente
                  </span>
                ) : (
                  <ArrowUpRight
                    size={24}
                    className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] dark:group-hover:text-[var(--text-primary)] transition-colors duration-300"
                  />
                )}
              </div>

              <div className="mt-auto relative z-10">
                <h3 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-3">
                  {mod.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] font-medium leading-relaxed">
                  {mod.description}
                </p>
              </div>
            </>
          );

          // Módulo sin página aún: card honesta "Próximamente", no navegable.
          if (mod.pronto) {
            return (
              <div
                key={idx}
                aria-disabled
                title="Módulo en desarrollo"
                className="group relative flex flex-col p-8 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[#0B0F17] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden opacity-60 cursor-not-allowed"
              >
                {cardBody}
              </div>
            );
          }

          return (
            <Link
              key={idx}
              href={mod.href}
              className={`group relative flex flex-col p-8 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[#0B0F17] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1 ${mod.bgHover}`}
            >
              {cardBody}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
