"use client";

import React from "react";
import { 
  FileText, 
  DollarSign, 
  CreditCard, 
  Building2, 
  PieChart, 
  LineChart, 
  Wallet, 
  LayoutDashboard,
  CheckSquare,
  Activity,
  ArrowRightLeft
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { FinanzasAlertsPanel } from "@/components/finanzas/FinanzasAlertsPanel";

export default function FinanzasHubPage() {
  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">
      
      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-5xl md:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Dirección de Finanzas
            </h1>
            <p className="text-base text-zinc-500 dark:text-zinc-400 mt-4 max-w-2xl leading-relaxed font-medium">
              Control estructural de la salud financiera de la empresa. Facturación, cuentas por cobrar, presupuestos, proyecciones y consolidación tributaria unificados en una sola vista de alto rendimiento.
            </p>
          </div>

          {/* Top KPI Cards row - Premium Nested Architecture */}
          <div className="flex flex-wrap gap-4 items-stretch mt-4">
            
            {/* Módulos Activos / Estado - Double Bezel */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex gap-8 items-center h-full">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <LayoutDashboard size={12} /> Módulos Activos
                  </span>
                  <div className="text-2xl font-black text-zinc-800 dark:text-zinc-100">8<span className="text-sm font-medium text-zinc-400">/8</span></div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Activity size={12} /> Estado del Sistema
                  </span>
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    Operativo
                  </div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                    Flujo Financiero
                  </span>
                  <div className="text-sm font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                    Ingresos <ArrowRightLeft size={14} className="text-blue-500" /> Egresos
                  </div>
                </div>
              </div>
            </div>

            {/* Cumplimiento Tributario */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Cumplimiento Fiscal</span>
                <div className="flex items-center gap-2 text-xs font-bold text-green-600 dark:text-green-400 bg-green-500/10 px-2.5 py-1 rounded-md border border-green-500/20">
                  <CheckSquare size={14} /> F29 Declarado
                </div>
              </div>
            </div>
            
            {/* Alertas */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex items-center gap-4 h-full">
                <div className="text-3xl font-black text-amber-500">2</div>
                <div className="flex flex-col text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  <span>Pagos</span>
                  <span>Pendientes</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* Left Column: 4 Cards (2x2) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 xl:col-span-2">
            
            <PremiumModuleCard
              title="Ingresos y Cobranza"
              icon={<DollarSign size={22} />}
              themeColor="blue"
              links={[
                { label: "Facturación", href: "/dashboard/finanzas/facturacion", icon: <FileText size={18} />, badge: "Registro Interno" },
                { label: "Cuentas por Cobrar", href: "/dashboard/finanzas/cxc", icon: <DollarSign size={18} />, badge: "Gestión" },
              ]}
            />

            <PremiumModuleCard
              title="Egresos y Obligaciones"
              icon={<CreditCard size={22} />}
              themeColor="orange"
              links={[
                { label: "Cuentas por Pagar", href: "/dashboard/finanzas/cxp", icon: <CreditCard size={18} />, badge: "Ley 21.131" },
                { label: "Tributario / F29", href: "/dashboard/finanzas/tributario", icon: <Building2 size={18} />, badge: "DL 825 · IVA" },
              ]}
            />

            <PremiumModuleCard
              title="Planificación Financiera"
              icon={<PieChart size={22} />}
              themeColor="green"
              links={[
                { label: "Presupuestos", href: "/dashboard/finanzas/presupuestos", icon: <PieChart size={18} />, badge: "Control" },
                { label: "Flujo de Caja", href: "/dashboard/finanzas/flujo-caja", icon: <LineChart size={18} />, badge: "Proyección" },
                { label: "Control Center (CFO)", href: "/dashboard/finanzas/control-center", icon: <LayoutDashboard size={18} />, badge: "NUEVO" },
              ]}
            />

            <PremiumModuleCard
              title="Tesorería Bancaria"
              icon={<Wallet size={22} />}
              themeColor="gray"
              links={[
                { label: "Tesorería", href: "/dashboard/finanzas/tesoreria", icon: <Wallet size={18} />, badge: "Conciliación" },
              ]}
            />

          </div>

          {/* Right Column: Panel de Alertas Financieras */}
          <div className="flex flex-col gap-6 xl:col-span-1">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] min-h-[500px]">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] h-full overflow-hidden">
                <FinanzasAlertsPanel />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
