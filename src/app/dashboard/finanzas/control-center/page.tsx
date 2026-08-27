'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import BudgetOverview from '@/components/finance/BudgetOverview';
import ProjectsTable from '@/components/finance/ProjectsTable';
import { kpis, cashflow, projects } from '@/mocks/finance';

const CashflowChart = dynamic(() => import('@/components/finance/CashflowChart'), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse bg-[var(--bg-subtle)] rounded-premium border border-[var(--border-subtle)]"></div>,
});

export default function FinanceDashboardPage() {
  return (
    <main className="p-6 md:p-10 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-primary)]">
            Centro de Control Financiero
          </h1>
          <p className="text-sm font-medium text-[var(--text-secondary)] mt-2">
            Vista consolidada de Presupuesto Maestro y Flujo de Caja (CFO Level)
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="px-5 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors">
            Descargar Reporte PDF
          </button>
          <button className="px-5 py-2.5 bg-blue-600 rounded-xl text-xs font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-500 transition-colors">
            Aprobar Estados de Pago
          </button>
        </div>
      </header>

      {/* Overview KPIs */}
      <section>
        <BudgetOverview kpis={kpis} />
      </section>

      {/* Main Grid: Cashflow (2/3) + Projects (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col">
          <CashflowChart series={cashflow} />
        </div>
        <div className="flex flex-col">
          <ProjectsTable projects={projects} />
        </div>
      </section>

    </main>
  );
}
