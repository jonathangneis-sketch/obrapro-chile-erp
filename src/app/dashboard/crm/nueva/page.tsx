import React from "react";
import Link from "next/link";
import { ChevronLeft, Target } from "lucide-react";
import { PropuestaForm } from "@/components/crm/PropuestaForm";

export default function NuevaPropuestaPage() {
  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-inter">
      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-[var(--bg-base)]/80 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="max-w-[1400px] mx-auto px-4 @xl:px-6 min-h-16 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 @md:gap-4 min-w-0">
            <Link 
              href="/dashboard/crm"
              className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors border border-transparent hover:border-[var(--border-default)]"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px shrink-0 bg-[var(--border-default)]" />
            <h1 className="min-w-0 text-[14px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
              <Target size={16} className="shrink-0 text-[var(--primary)]" />
              Nueva Propuesta Comercial
            </h1>
          </div>
          
          <div className="flex items-center gap-3 bg-[var(--bg-surface)] border border-[var(--border-default)] px-3 py-1.5 rounded-full">
            <div className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse" />
            <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Motor de Cotizaciones</span>
          </div>
        </div>
      </header>

      <div className="max-w-[1400px] mx-auto px-4 @xl:px-6 py-6 @3xl:py-10">
        <div className="mb-8">
          <h2 className="break-words text-xl @md:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Generador de Cotizaciones Rápidas
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-2 max-w-3xl">
            Ingresa los datos del cliente privado y describe el requerimiento. La Inteligencia Artificial cruzará la información con la base de precios unitarios para generar un presupuesto instantáneo.
          </p>
        </div>

        {/* Carga del componente Client-Side */}
        <PropuestaForm />
      </div>
    </div>
  );
}
