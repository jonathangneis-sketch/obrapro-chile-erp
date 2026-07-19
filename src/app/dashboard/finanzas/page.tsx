"use client";

import React from "react";
import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  FileText,
  Activity,
  Receipt,
  PieChart,
  BarChart3,
  ArrowUpRight,
} from "lucide-react";

export default function FinanzasHubPage() {
  const MODULES = [
    {
      title: "Tesorería",
      description: "Conciliación bancaria, cartolas y posiciones de liquidez.",
      href: "/dashboard/finanzas/tesoreria",
      icon: DollarSign,
      color: "text-emerald-500",
      bgHover: "hover:bg-emerald-500/5 hover:border-emerald-500/30",
      glow: "bg-emerald-500",
    },
    {
      title: "Cuentas por Cobrar",
      description: "Estados de pago emitidos, anticipos y gestión de cobranza.",
      href: "/dashboard/finanzas/cxc",
      icon: TrendingUp,
      color: "text-[var(--primary)]",
      bgHover: "hover:bg-blue-500/5 hover:border-blue-500/30",
      glow: "bg-blue-500",
    },
    {
      title: "Cuentas por Pagar",
      description:
        "Nóminas de pago, retenciones y control de deuda a proveedores.",
      href: "/dashboard/finanzas/cxp",
      icon: FileText,
      color: "text-rose-500",
      bgHover: "hover:bg-rose-500/5 hover:border-rose-500/30",
      glow: "bg-rose-500",
    },
    {
      title: "Flujo de Caja",
      description:
        "Proyecciones financieras, análisis de burn rate y capital de trabajo.",
      href: "/dashboard/finanzas/flujo-caja",
      icon: Activity,
      color: "text-indigo-500",
      bgHover: "hover:bg-indigo-500/5 hover:border-indigo-500/30",
      glow: "bg-indigo-500",
    },
    {
      title: "Facturación",
      description: "Centro de facturación electrónica e integración con SII.",
      href: "/dashboard/finanzas/facturacion",
      icon: Receipt,
      color: "text-amber-500",
      bgHover: "hover:bg-amber-500/5 hover:border-amber-500/30",
      glow: "bg-amber-500",
    },
    {
      title: "Presupuestos",
      description: "Control presupuestario, variaciones y versiones base.",
      href: "/dashboard/finanzas/presupuestos",
      icon: PieChart,
      color: "text-purple-500",
      bgHover: "hover:bg-purple-500/5 hover:border-purple-500/30",
      glow: "bg-purple-500",
    },
    {
      title: "Tributario / F29",
      description:
        "Consolidación para pago de impuestos, centralización de IVA y balance.",
      href: "/dashboard/finanzas/tributario",
      icon: BarChart3,
      color: "text-cyan-500",
      bgHover: "hover:bg-cyan-500/5 hover:border-cyan-500/30",
      glow: "bg-cyan-500",
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Dirección de{" "}
          <span className="text-emerald-500 italic font-serif font-normal">
            Finanzas
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Control absoluto de la salud financiera de la empresa. Facturación,
          presupuestos, proyecciones y flujos de capital en tiempo real.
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
