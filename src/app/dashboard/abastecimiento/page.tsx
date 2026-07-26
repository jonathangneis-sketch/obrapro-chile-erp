"use client";

import React from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Users,
  Package,
  ArrowRight,
  BookOpen
} from "lucide-react";

// ── Configuración de módulos ────────────────────────────────────────────────

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: string;
  normativa: string;
  isNew?: boolean;
  group: "compras" | "proveedores" | "bodega";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Órdenes de Compra",
    description: "Creación, aprobación multinivel y seguimiento de OC.",
    href: "/dashboard/abastecimiento/ordenes-compra",
    icon: ShoppingCart,
    accent: "orange",
    normativa: "Flujo de Aprobación",
    group: "compras",
  },
  {
    title: "Proveedores",
    description: "Ficha de proveedores, evaluación de desempeño y cuentas corrientes.",
    href: "/dashboard/abastecimiento/proveedores",
    icon: Users,
    accent: "blue",
    normativa: "Registro de Proveedores",
    group: "proveedores",
  },
  {
    title: "Bodega y Recepción",
    description: "Control de inventario en obra, guías de despacho y devoluciones.",
    href: "/dashboard/abastecimiento/bodega-central",
    icon: Package,
    accent: "emerald",
    normativa: "Guías de Despacho",
    group: "bodega",
  }
];

const GROUPS = [
  { id: "compras", label: "Gestión de Compras", description: "Emisión y seguimiento de OC" },
  { id: "proveedores", label: "Red de Proveedores", description: "Evaluación y estado de cuentas" },
  { id: "bodega", label: "Control de Inventario", description: "Bodega, despachos y recepciones" },
] as const;

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({ mod, index }: { mod: ModuleConfig; index: number }) {
  const Icon = mod.icon;

  return (
    <Link
      href={mod.href}
      className={`group relative flex flex-col justify-between p-7 rounded-3xl transition-all duration-500 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:shadow-2xl overflow-hidden hover:-translate-y-1`}
    >
      <div className={`absolute inset-0 bg-${mod.accent}-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      <div className="relative z-10 flex items-start justify-between mb-8">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border bg-${mod.accent}-500/10 text-${mod.accent}-500 border-${mod.accent}-500/20 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-inner`}>
          <Icon size={24} strokeWidth={1.5} />
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <span className="font-mono text-[11px] font-black tracking-[0.2em] text-[var(--text-muted)] opacity-60">
            {String(index).padStart(2, "0")}
          </span>
          {mod.isNew && (
            <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg">
              NUEVO
            </span>
          )}
        </div>
      </div>

      <div className="relative z-10">
        <h3 className="font-sora text-xl font-bold tracking-tight text-[var(--text-primary)] mb-2 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed font-medium min-h-[60px]">
          {mod.description}
        </p>
        
        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <BookOpen size={12} className="text-[var(--text-muted)]" />
            {mod.normativa}
          </div>
          <div className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] transition-colors">
            <ArrowRight size={14} className="text-[var(--text-secondary)] group-hover:text-white transition-colors" />
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function AbastecimientoHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      <div className="mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/20">
            <div className="absolute inset-0 bg-orange-500 rounded-xl blur-md opacity-20" />
            <ShoppingCart size={16} className="text-orange-500 relative z-10" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Centro de Operaciones / Módulo Principal
          </span>
        </div>
        
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-6 font-sora">
              Abastecimiento{" "}
              <span className="italic font-serif font-normal text-orange-500 relative">
                y OC
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-transparent rounded-full" />
              </span>
            </h1>
            <p className="text-base md:text-lg text-[var(--text-secondary)] leading-relaxed font-medium">
              Gestión centralizada de compras para obras. Órdenes de compra, control de proveedores y administración de inventario en bodega en tiempo real.
            </p>
          </div>
          
          <div className="hidden lg:flex items-center gap-4 bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            <div className="text-right">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Módulos Activos</div>
              <div className="text-2xl font-black text-[var(--text-primary)]">3<span className="text-sm font-medium text-[var(--text-muted)] ml-1">/3</span></div>
            </div>
            <div className="w-px h-12 bg-[var(--border-subtle)]" />
            <div className="text-left">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Estado del Sistema</div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-lg">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                Flujos Optimizados
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-16 md:space-y-24">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupNumber = String(gIdx + 1).padStart(2, "0");
          
          return (
            <div key={group.id} className="relative">
              <div className="hidden lg:block absolute left-[31px] top-24 bottom-[-60px] w-px bg-gradient-to-b from-[var(--border-strong)] to-transparent opacity-20" />
              
              <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
                
                <div className="lg:w-1/4 shrink-0 relative z-10">
                  <div className="sticky top-24">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-orange-500">
                        {groupNumber}
                      </div>
                      <div className="h-px flex-1 bg-[var(--border-subtle)] lg:hidden" />
                    </div>
                    <h2 className="font-sora text-2xl font-black tracking-tight text-[var(--text-primary)] mb-3 leading-tight">
                      {group.label}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed font-medium">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="lg:w-3/4">
                  <div className={`grid gap-6 ${
                    groupModules.length === 3
                      ? "grid-cols-1 md:grid-cols-3"
                      : groupModules.length === 1
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                  }`}>
                    {groupModules.map((mod) => (
                      <ModuleCard 
                        key={mod.href} 
                        mod={mod} 
                        index={MODULES.indexOf(mod) + 1} 
                      />
                    ))}
                  </div>
                </div>
                
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
