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
    <div className="flex flex-col p-6 lg:p-8 bg-[var(--bg-surface)] min-h-[100dvh]">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-gray-100 border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-blue-500" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Dirección de Finanzas
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Control estructural de la salud financiera de la empresa. Facturación, cuentas por cobrar, presupuestos, proyecciones y consolidación tributaria unificados en una sola vista de alto rendimiento.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Módulos Activos / Estado */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex items-center justify-between group hover:bg-[var(--ink)] transition-colors duration-300">
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-black text-gray-500 uppercase tracking-widest flex items-center gap-2 group-hover:text-gray-400">
                <LayoutDashboard size={14} /> Módulos Activos
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-white">
                8<span className="text-lg text-gray-500">/8</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-[10px] font-mono font-black text-gray-500 uppercase tracking-widest group-hover:text-gray-400">
                Estado
              </span>
              <div className="inline-flex items-center gap-2 px-2 py-1 bg-gray-100 border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] group-hover:text-white transition-colors">
                <span className="w-1.5 h-1.5 bg-emerald-500 animate-pulse" /> Operativo
              </div>
            </div>
          </div>

          {/* Cumplimiento Tributario */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--ink)] transition-colors duration-300">
            <span className="text-[10px] font-mono font-black text-gray-500 uppercase tracking-widest group-hover:text-gray-400">Cumplimiento Fiscal</span>
            <div className="inline-flex items-center gap-2 px-3 py-2 bg-gray-100 border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--bg-surface)] group-hover:text-[var(--text-primary)] transition-colors w-fit">
              <CheckSquare size={14} /> F29 Declarado
            </div>
          </div>
          
          {/* Alertas */}
          <div className="bg-[var(--ink)] border border-[var(--text-primary)] p-6 flex items-center gap-6">
            <div className="text-5xl font-mono font-black text-white">2</div>
            <div className="flex flex-col">
              <span className="text-[11px] font-mono font-bold text-gray-300 uppercase tracking-wider">
                Pagos
              </span>
              <span className="text-[11px] font-mono text-gray-500 uppercase tracking-wider">
                Pendientes
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          
          {/* Main Modules (Left Column) */}
          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            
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

          {/* Alerts Panel (Right Column) */}
          <div className="xl:col-span-1 border border-[var(--text-primary)] bg-[var(--bg-surface)] overflow-hidden">
            <FinanzasAlertsPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
