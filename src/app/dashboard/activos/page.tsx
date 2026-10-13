"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  Tractor,
  Box,
  Wrench,
  MapPin,
  ArrowRight,
} from "lucide-react";

// ── Paletas de acento — clases LITERALES (Tailwind JIT no genera clases
// armadas por template string tipo `bg-${accent}-500/10`; deben existir tal
// cual en el código fuente para que el compilador las incluya en el build). ──
const ACCENT_CLASSES: Record<
  string,
  { halo: string; iconBg: string; iconText: string; iconBorder: string }
> = {
  amber: { halo: "bg-[color-mix(in_srgb,var(--status-warning)_5%,transparent)]", iconBg: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]", iconText: "text-[var(--status-warning)]", iconBorder: "border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]" },
  blue: { halo: "bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)]", iconBg: "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)]", iconText: "text-[var(--status-info)]", iconBorder: "border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]" },
  rose: { halo: "bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)]", iconBg: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]", iconText: "text-[var(--status-error)]", iconBorder: "border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]" },
  indigo: { halo: "bg-[color-mix(in_srgb,var(--primary)_5%,transparent)]", iconBg: "bg-[color-mix(in_srgb,var(--primary)_10%,transparent)]", iconText: "text-[var(--primary)]", iconBorder: "border-[color-mix(in_srgb,var(--primary)_20%,transparent)]" },
};

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: keyof typeof ACCENT_CLASSES;
  normativa: string;
  group: "registro" | "mantenimiento" | "trazabilidad";
}

const MODULES: ModuleConfig[] = [
  {
    title: "Flota de Maquinaria",
    description: "Registro de vehículos y equipos: patente, marca, tipo y estado operativo.",
    href: "/dashboard/activos/maquinaria",
    icon: Tractor,
    accent: "amber",
    normativa: "Registro de Activos Fijos",
    group: "registro",
  },
  {
    title: "Inventario de Bodega",
    description: "Stock de insumos y consumibles por bodega, con alertas de stock mínimo.",
    href: "/dashboard/activos/inventario",
    icon: Box,
    accent: "blue",
    normativa: "Control de Stock",
    group: "registro",
  },
  {
    title: "Mantenimiento Preventivo",
    description: "Calendario de mantenciones, alertas de servicio y reparaciones por máquina.",
    href: "/dashboard/activos/mantenciones",
    icon: Wrench,
    accent: "rose",
    normativa: "Plan de Mantenimiento",
    group: "mantenimiento",
  },
  {
    title: "Traslados y Asignaciones",
    description: "Control de qué máquina está operando en qué proyecto o faena.",
    href: "/dashboard/activos/traslados",
    icon: MapPin,
    accent: "indigo",
    normativa: "Guías de Traslado",
    group: "trazabilidad",
  },
];

const GROUPS = [
  { id: "registro", label: "Registro de Activos", description: "Flota e inventario centralizado" },
  { id: "mantenimiento", label: "Mantenciones", description: "Reparaciones y alertas preventivas" },
  { id: "trazabilidad", label: "Ubicación en Obra", description: "Trazabilidad de equipos y traslados" },
] as const;

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({ mod, index }: { mod: ModuleConfig; index: number }) {
  const Icon = mod.icon;
  const accent = ACCENT_CLASSES[mod.accent];

  return (
    <Link
      href={mod.href}
      className="group relative flex flex-col justify-between p-5 rounded-2xl transition-all duration-500 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:shadow-xl overflow-hidden hover:-translate-y-1"
    >
      <div className={`absolute inset-0 ${accent.halo} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      <div className="relative z-10 flex items-start justify-between mb-6">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${accent.iconBg} ${accent.iconText} ${accent.iconBorder} group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-inner`}>
          <Icon size={18} strokeWidth={2} aria-hidden />
        </div>
        <span className="font-mono text-[10px] font-black tracking-[0.2em] text-[var(--text-muted)] opacity-60">
          {String(index).padStart(2, "0")}
        </span>
      </div>

      <div className="relative z-10">
        <h3 className="font-sora text-base font-bold tracking-tight text-[var(--text-primary)] mb-1.5 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-medium">
          {mod.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <Tractor size={10} className="text-[var(--text-muted)]" aria-hidden />
            {mod.normativa}
          </div>
          <div className="w-7 h-7 shrink-0 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] transition-colors">
            <ArrowRight size={12} aria-hidden className="text-[var(--text-secondary)] group-hover:text-[var(--bg-surface)] transition-colors" />
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function ActivosHubPage() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  // Conteos reales de la flota (antes: "Módulos Activos 4/4" y un chip fijo
  // "Equipos Operativos" que no leían ningún dato).
  const [flota, setFlota] = useState<
    { total: number; operativos: number; enTaller: number } | null
  >(null);
  const [flotaError, setFlotaError] = useState(false);

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous) return;
    let cancelado = false;
    activosRepository
      .listMaquinaria(organizationId)
      .then((lista) => {
        if (cancelado) return;
        setFlota({
          total: lista.length,
          operativos: lista.filter((m) => m.estado === "Operativo").length,
          enTaller: lista.filter((m) => m.estado === "En Taller").length,
        });
      })
      .catch((e) => {
        console.error("Error cargando flota:", e);
        if (!cancelado) setFlotaError(true);
      });
    return () => {
      cancelado = true;
    };
  }, [authLoading, organizationId, isAnonymous]);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Centro de operaciones"
        icono={Tractor}
        titulo="Activos y maquinaria"
        descripcion="Control de flota, herramientas pesadas y equipos. Planificación de mantenciones, asignaciones en faena y trazabilidad completa de activos."
      />

      <div className="mb-12 @3xl:mb-16 flex flex-wrap items-center gap-4 bg-[var(--bg-surface)] p-4 border border-[var(--border-subtle)] w-full @xl:w-fit max-w-full">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Equipos en flota</div>
          <div className="text-2xl font-mono font-black text-[var(--text-primary)] tabular-nums">
            {flotaError ? "—" : flota ? flota.total : "…"}
          </div>
        </div>
        <div className="w-px h-12 shrink-0 bg-[var(--border-subtle)]" aria-hidden />
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Operativos / En taller</div>
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {flotaError
              ? "No disponible"
              : flota
              ? `${flota.operativos} operativos · ${flota.enTaller} en taller`
              : "Cargando…"}
          </div>
        </div>
      </div>

      <div className="space-y-16 @3xl:space-y-24">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupNumber = String(gIdx + 1).padStart(2, "0");

          return (
            <div key={group.id} className="relative">
              <div className="hidden @5xl:block absolute left-[31px] top-24 bottom-[-60px] w-px bg-gradient-to-b from-[var(--border-strong)] to-transparent opacity-20" />

              <div className="flex flex-col @5xl:flex-row gap-8 @5xl:gap-16">

                <div className="@5xl:w-1/4 shrink-0 relative z-10">
                  <div className="sticky top-24">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 shrink-0 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-[var(--status-warning)]">
                        {groupNumber}
                      </div>
                      <div className="h-px flex-1 bg-[var(--border-subtle)] @5xl:hidden" />
                    </div>
                    <h2 className="font-sora text-2xl font-black tracking-tight text-[var(--text-primary)] mb-3 leading-tight">
                      {group.label}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed font-medium">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="@5xl:w-3/4 min-w-0">
                  <div className={`grid gap-6 ${groupModules.length >= 2 ? "grid-cols-1 @xl:grid-cols-2" : "grid-cols-1 @xl:grid-cols-2"}`}>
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
