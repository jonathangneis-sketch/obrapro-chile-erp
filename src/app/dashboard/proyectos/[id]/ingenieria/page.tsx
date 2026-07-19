"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Zap,
  Droplets,
  Flame,
  Thermometer,
  FlaskConical,
  Cpu,
  Layers,
  MapPin,
  Box,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Shield,
  Crown,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import {
  IngenieriaRepository,
  type DisciplinaIngenieria,
  type ModuloIngenieriaMetadata,
  type EstadoModuloIngenieria,
} from "@/lib/repositories/IngenieriaRepository";

// ── Configuración estática de cada módulo ────────────────────────────────────

const MODULES: {
  disciplina: DisciplinaIngenieria;
  title: string;
  description: string;
  icon: React.ElementType;
  accent: string;
  normativa: string;
}[] = [
  {
    disciplina: "electrico",
    title: "Eléctrico",
    description: "Tableros, circuitos, conductores y verificación RIC completa.",
    icon: Zap,
    accent: "#eab308",
    normativa: "RIC N°3/4 · NCh Elec. 4/2003",
  },
  {
    disciplina: "sanitario",
    title: "Sanitario",
    description: "Agua potable, alcantarillado y cálculo Hunter NCh 2485.",
    icon: Droplets,
    accent: "#2D6BE4",
    normativa: "NCh 2485 · RIDAA DS N°50",
  },
  {
    disciplina: "gas",
    title: "Gas",
    description: "Redes gas natural/licuado, cálculos Renouard y memoria SEC.",
    icon: Flame,
    accent: "#f97316",
    normativa: "DS N°66/2007 SEC",
  },
  {
    disciplina: "termico",
    title: "Térmico",
    description: "Acondicionamiento, envolvente térmica CEV y certificación MINVU.",
    icon: Thermometer,
    accent: "#f43f5e",
    normativa: "NCh 853 · OGUC Art. 4.1.10",
  },
  {
    disciplina: "estructural",
    title: "Estructura",
    description: "Análisis sísmico NCh 433, vigas HA, losas, pilares y zapatas.",
    icon: FlaskConical,
    accent: "#64748b",
    normativa: "NCh 433:2009 · NCh 430 · NCh 427",
  },
  {
    disciplina: "mecanica_suelos",
    title: "Mecánica de Suelos",
    description: "USCS, Terzaghi, SPT, compactación Proctor y asentamientos.",
    icon: Cpu,
    accent: "#78716c",
    normativa: "NCh 1508 · NCh 1534 · NCh 2369",
  },
  {
    disciplina: "cubicacion",
    title: "Cubicaciones",
    description: "Itemizado de obras, presupuesto con IVA y APU por partida.",
    icon: Layers,
    accent: "#6366f1",
    normativa: "MINVU / Mercado Local CL",
  },
  {
    disciplina: "topografia",
    title: "Topografía",
    description: "Polígonos, nubes de puntos, movimiento de tierras y replanteos.",
    icon: MapPin,
    accent: "#10b981",
    normativa: "Manual MOP Vol.5",
  },
  {
    disciplina: "bim",
    title: "Modelo BIM",
    description: "PEB, visor IFC 5D y vínculo con partidas de presupuesto.",
    icon: Box,
    accent: "#06b6d4",
    normativa: "ISO 19650 · BIM Chile MINVU",
  },
];

// ── Helpers de estado ─────────────────────────────────────────────────────────

const ESTADO_CONFIG: Record<
  EstadoModuloIngenieria,
  { label: string; icon: React.ElementType; colorClass: string; bgClass: string }
> = {
  sin_datos: {
    label: "Sin datos",
    icon: AlertTriangle,
    colorClass: "text-[var(--text-muted)]",
    bgClass: "bg-[var(--bg-base)] border-[var(--border-subtle)]",
  },
  en_progreso: {
    label: "En progreso",
    icon: Clock,
    colorClass: "text-amber-500",
    bgClass: "bg-amber-500/10 border-amber-500/20",
  },
  calculado: {
    label: "Calculado",
    icon: CheckCircle2,
    colorClass: "text-emerald-500",
    bgClass: "bg-emerald-500/10 border-emerald-500/20",
  },
  aprobado: {
    label: "Aprobado",
    icon: Shield,
    colorClass: "text-[var(--primary)]",
    bgClass: "bg-[var(--primary)]/10 border-[var(--primary)]/20",
  },
};

// ── Componente principal ──────────────────────────────────────────────────────

export default function IngenieriaHubPage() {
  const params = useParams();
  const id = params?.id as string;
  const { sesion } = useAuth();
  const { plan, isPro } = useSubscription();

  const [metadata, setMetadata] = useState<
    Partial<Record<DisciplinaIngenieria, ModuloIngenieriaMetadata>>
  >({});
  const [loadingMeta, setLoadingMeta] = useState(false);

  // Carga los metadatos de todas las disciplinas del proyecto
  useEffect(() => {
    if (!sesion?.organizationId || !id) return;
    setLoadingMeta(true);
    IngenieriaRepository.getMetadataProyecto(sesion.organizationId, id)
      .then(setMetadata)
      .catch(console.error)
      .finally(() => setLoadingMeta(false));
  }, [sesion?.organizationId, id]);

  const totalCalculados = Object.values(metadata).filter(
    (m) => m && (m.estado === "calculado" || m.estado === "aprobado"),
  ).length;

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="relative z-10 mb-12 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div
            style={{ boxShadow: "0 0 10px rgba(45,107,228,0.8)" }}
            className="w-2 h-2 rounded-full bg-[var(--primary)]"
          />
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Hub del Proyecto
          </span>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/10 border border-amber-500/30 ml-auto">
            <Crown size={12} className="text-amber-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-600">Plan {isPro ? "PRO" : plan.toUpperCase()}</span>
          </div>
        </div>

        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-none text-[var(--text-primary)]">
              Especialidades e{" "}
              <span className="italic font-serif font-normal text-[var(--primary)]">
                Ingeniería
              </span>
            </h1>
            <p className="text-sm md:text-base max-w-2xl leading-relaxed mt-3 text-[var(--text-secondary)]">
              Gestión centralizada de planos, memorias de cálculo y
              especificaciones técnicas para cada disciplina del proyecto.
            </p>
          </div>

          {/* Contador de progreso */}
          <div className="shrink-0 flex flex-col items-center gap-1 px-8 py-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem]">
            <span className="text-3xl font-black text-[var(--text-primary)]">
              {totalCalculados}/{MODULES.length}
            </span>
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider text-center">
              Especialidades<br/>completadas
            </span>
          </div>
        </div>
      </div>

      {/* ── Bento Grid ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => {
          const meta = metadata[mod.disciplina];
          const estado: EstadoModuloIngenieria = meta?.estado ?? "sin_datos";
          const estadoConfig = ESTADO_CONFIG[estado];
          const EstadoIcon = estadoConfig.icon;
          const ModIcon = mod.icon;

          return (
            <motion.div
              key={mod.disciplina}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Link
                href={`/dashboard/proyectos/${id}/ingenieria/${mod.disciplina.replace("_", "-")}`}
                className="group relative flex flex-col p-8 rounded-[2rem] overflow-hidden transition-all duration-500 hover:-translate-y-1 bg-[var(--bg-surface)] border border-[var(--border-default)] block"
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = `${mod.accent}50`;
                  (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 32px ${mod.accent}15`;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = "var(--border-default)";
                  (e.currentTarget as HTMLElement).style.boxShadow = "none";
                }}
              >
                {/* Top row */}
                <div className="flex items-start justify-between mb-8 relative z-10">
                  <div className="flex gap-2 items-start">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-500"
                      style={{
                        background: `${mod.accent}14`,
                        border: `1px solid ${mod.accent}30`,
                        color: mod.accent,
                      }}
                    >
                      <ModIcon size={26} strokeWidth={1.5} />
                    </div>
                    {/* Badge Pro para ciertos módulos si estamos mostrando el plan */}
                    {(mod.disciplina === "estructural" || mod.disciplina === "cubicacion" || mod.disciplina === "mecanica_suelos") && (
                      <div className="flex items-center gap-1 px-2 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-lg text-[9px] font-black uppercase tracking-wider">
                        <Crown size={10} /> ERP
                      </div>
                    )}
                  </div>
                  <ArrowUpRight
                    size={20}
                    className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors"
                  />
                </div>

                {/* Content */}
                <div className="mt-auto relative z-10">
                  <h3 className="text-xl md:text-2xl font-bold tracking-tight mb-2 text-[var(--text-primary)]">
                    {mod.title}
                  </h3>
                  <p className="text-sm font-medium leading-relaxed mb-4 text-[var(--text-secondary)]">
                    {mod.description}
                  </p>

                  {/* Normativa */}
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-4">
                    {mod.normativa}
                  </p>

                  {/* Estado badge */}
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${estadoConfig.bgClass}`}
                    >
                      <EstadoIcon size={12} className={estadoConfig.colorClass} />
                      <span className={estadoConfig.colorClass}>{estadoConfig.label}</span>
                    </div>

                    {/* Resumen del cálculo si existe */}
                    {meta?.resumen && (
                      <span className="text-[10px] font-medium text-[var(--text-muted)] truncate max-w-[120px]" title={meta.resumen}>
                        {meta.resumen}
                      </span>
                    )}

                    {/* Número de elementos si existe */}
                    {meta?.totalElementos && !meta?.resumen && (
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {meta.totalElementos} elemento{meta.totalElementos !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>

                {/* Barra de acento superior al hover */}
                <div
                  className="absolute top-0 left-0 right-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-t-[2rem]"
                  style={{ background: `linear-gradient(90deg, ${mod.accent}, ${mod.accent}50)` }}
                />
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Loading overlay */}
      {loadingMeta && (
        <div className="absolute top-6 right-6 flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-sm">
          <div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
          <span className="text-[11px] font-bold text-[var(--text-muted)]">Cargando estado...</span>
        </div>
      )}
    </div>
  );
}
