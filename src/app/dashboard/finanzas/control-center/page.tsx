"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Construction } from "lucide-react";

export default function ControlCenterPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/finanzas" className="hover:text-[var(--text-primary)] transition-colors">
            Finanzas
          </Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Control Center</span>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-6 pt-16 text-center space-y-6">
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center border border-blue-500/20 shadow-inner">
            <Construction size={48} strokeWidth={1.5} />
          </div>
        </div>
        <h1 className="text-4xl font-black text-[var(--text-primary)]">
          Control Center
        </h1>
        <p className="text-lg text-[var(--text-secondary)] leading-relaxed">
          Próximamente. Estamos construyendo el puente entre los módulos de
          Construcción, RRHH y Finanzas (Fase 4) para ofrecer una vista
          consolidada del presupuesto maestro y flujo de caja a nivel CFO.
        </p>
        <div className="pt-8">
          <Link
            href="/dashboard/finanzas"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shadow-sm"
          >
            Volver a Finanzas
          </Link>
        </div>
      </main>
    </div>
  );
}
