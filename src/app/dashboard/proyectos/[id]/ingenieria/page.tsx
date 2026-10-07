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
  ChevronLeft,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  IngenieriaRepository,
  type DisciplinaIngenieria,
  type ModuloIngenieriaMetadata,
  type EstadoModuloIngenieria,
} from "@/lib/repositories/IngenieriaRepository";

// ── Configuración de módulos ────────────────────────────────────────────────

interface ModuleConfig {
  disciplina: DisciplinaIngenieria;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ElementType;
  accent: string;
  normativa: string;
  isPro?: boolean;
  group: "instalaciones" | "calculo" | "modelado";
}

const MODULES: ModuleConfig[] = [
  {
    disciplina: "electrico",
    title: "Eléctrico",
    subtitle: "Instalaciones",
    description: "Tableros, circuitos, conductores y verificación RIC completa.",
    icon: Zap,
    accent: "#eab308",
    normativa: "Pliegos RIC SEC N°01 al N°19",
    group: "instalaciones",
  },
  {
    disciplina: "sanitario",
    title: "Sanitario",
    subtitle: "Instalaciones",
    description: "Agua potable, alcantarillado y cálculo Hunter NCh 2485.",
    icon: Droplets,
    accent: "#3b82f6",
    normativa: "NCh 2485 · RIDAA DS N°50",
    group: "instalaciones",
  },
  {
    disciplina: "gas",
    title: "Gas",
    subtitle: "Instalaciones",
    description: "Redes gas natural/licuado, cálculos Renouard y memoria SEC.",
    icon: Flame,
    accent: "#f97316",
    normativa: "DS N°66/2007 SEC",
    group: "instalaciones",
  },
  {
    disciplina: "termico",
    title: "Térmico",
    subtitle: "Instalaciones",
    description: "Envolvente térmica CEV, acondicionamiento y certificación MINVU.",
    icon: Thermometer,
    accent: "#f43f5e",
    normativa: "NCh 853 · OGUC Art. 4.1.10",
    group: "instalaciones",
  },
  {
    disciplina: "estructural",
    title: "Estructural",
    subtitle: "Cálculo Avanzado",
    description: "Análisis sísmico NCh 433, vigas HA, losas, pilares y zapatas.",
    icon: FlaskConical,
    accent: "#64748b",
    // FIX 07-ago-2026 (auditoría de ingeniería): decía "NCh 433:2009", pero la
    // página de Estructural usa engines/motor-nch433-2026.ts — la norma
    // publicada este año, no la de 2009. La etiqueta llevaba meses sin
    // reflejar el motor real.
    normativa: "NCh 433:2026 · NCh 430 · NCh 427",
    isPro: true,
    group: "calculo",
  },
  {
    disciplina: "mecanica_suelos",
    title: "Mecánica de Suelos",
    subtitle: "Cálculo Avanzado",
    description: "USCS, Terzaghi, SPT, compactación Proctor y asentamientos.",
    icon: Cpu,
    accent: "#a78bfa",
    normativa: "NCh 1508 · NCh 1534 · NCh 2369",
    isPro: true,
    group: "calculo",
  },
  {
    disciplina: "cubicacion",
    title: "Cubicaciones",
    subtitle: "Presupuesto",
    description: "Calculadora de obras, presupuesto con IVA y APU por partida.",
    icon: Layers,
    accent: "#10b981",
    normativa: "MINVU / Mercado Local CL",
    isPro: true,
    group: "calculo",
  },
  {
    disciplina: "topografia",
    title: "Topografía",
    subtitle: "Modelado",
    // FIX 07-ago-2026 (auditoría de ingeniería): la descripción prometía 4
    // capacidades ("polígonos, nubes de puntos, movimiento de tierras y
    // replanteos"), pero TopografiaEngine (engines/topografiaEngine.ts) solo
    // implementa 2: calcularPoligono() y calcularMovimientoTierras(). Nubes
    // de puntos y replanteos no existen todavía — se ajusta la descripción a
    // lo real en vez de prometer de más. Reponer "nubes de puntos" y
    // "replanteos" cuando el motor los incorpore.
    description: "Polígonos y cálculo de movimiento de tierras.",
    icon: MapPin,
    accent: "#06b6d4",
    normativa: "Manual MOP Vol.5",
    group: "modelado",
  },
  {
    disciplina: "bim",
    title: "Modelo BIM",
    subtitle: "Modelado",
    description: "PEB, visor IFC 5D y vínculo con partidas de presupuesto.",
    icon: Box,
    accent: "#8b5cf6",
    normativa: "ISO 19650 · BIM Chile MINVU",
    group: "modelado",
  },
];

const GROUPS = [
  { id: "instalaciones", label: "Instalaciones", description: "Sistemas del edificio" },
  { id: "calculo", label: "Cálculo Estructural", description: "Análisis y presupuesto" },
  { id: "modelado", label: "Modelado Digital", description: "Geometría y BIM" },
] as const;

// ── Helpers de estado ─────────────────────────────────────────────────────────

const ESTADO_CONFIG: Record<
  EstadoModuloIngenieria,
  { label: string; icon: React.ElementType; color: string; bg: string; dot: string }
> = {
  sin_datos: {
    label: "Sin iniciar",
    icon: AlertTriangle,
    color: "text-[var(--text-muted)]",
    bg: "bg-[var(--bg-elevated)]",
    dot: "bg-[var(--border-default)]",
  },
  en_progreso: {
    label: "En progreso",
    icon: Clock,
    color: "text-[var(--status-warning)]",
    bg: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]",
    dot: "bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]",
  },
  calculado: {
    label: "Calculado",
    icon: CheckCircle2,
    color: "text-[var(--status-success)]",
    bg: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)]",
    dot: "bg-[color-mix(in_srgb,var(--status-success)_40%,transparent)]",
  },
  aprobado: {
    label: "Aprobado",
    icon: Shield,
    color: "text-[var(--primary)]",
    bg: "bg-[var(--primary)]/10",
    dot: "bg-[var(--primary)]",
  },
};

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({
  mod,
  meta,
  proyectoId,
  idx,
  sheet,
}: {
  mod: ModuleConfig;
  meta?: ModuloIngenieriaMetadata;
  proyectoId: string;
  idx: number;
  sheet: number;
}) {
  const estado: EstadoModuloIngenieria = meta?.estado ?? "sin_datos";
  const cfg = ESTADO_CONFIG[estado];
  const Icon = mod.icon;
  const isComplete = estado === "calculado" || estado === "aprobado";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.04, duration: 0.3 }}
      className="h-full"
    >
      <Link
        href={`/dashboard/proyectos/${proyectoId}/ingenieria/${mod.disciplina.replace("_", "-")}`}
        className="group relative flex flex-col h-full min-h-[210px] w-full p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)] transition-colors"
      >
        {/* Row superior: N° de lámina + PRO / flecha */}
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--text-muted)]">
            {String(sheet).padStart(2, "0")}
          </span>
          {mod.isPro ? (
            <div className="flex items-center gap-1 px-2 py-0.5 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] text-[var(--primary)] text-[9px] font-black uppercase tracking-wider">
              <Crown size={8} />
              PRO
            </div>
          ) : (
            <ArrowUpRight
              size={15}
              className="text-[var(--text-muted)] group-hover:text-[var(--primary)] transition-colors"
            />
          )}
        </div>

        {/* Icono */}
        <div className="mb-4">
          <Icon size={24} className="text-[var(--primary)]" strokeWidth={1.5} />
        </div>

        {/* Contenido */}
        <div className="flex-1 flex flex-col">
          <h3 className="font-mono text-[13px] font-bold tracking-tight text-[var(--text-primary)] uppercase mb-2">
            {mod.title}
          </h3>
          <p className="text-[12px] text-[var(--text-muted)] leading-relaxed flex-1">
            {mod.description}
          </p>
          {/* Tag de normativa (chip técnico) */}
          <span className="self-start max-w-full break-words mt-4 font-mono text-[10px] font-bold text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-1">
            {mod.normativa}
          </span>
        </div>

        {/* Footer: estado (indicador LED) */}
        <div className="flex items-center justify-between gap-2 mt-5 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 ${cfg.dot}`}
            />
            <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>
              {cfg.label}
            </span>
          </div>
          {meta?.resumen ? (
            <span className="font-mono text-[10px] text-[var(--text-muted)] truncate max-w-[100px]">
              {meta.resumen}
            </span>
          ) : meta?.totalElementos ? (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {meta.totalElementos} elem.
            </span>
          ) : null}
        </div>
      </Link>
    </motion.div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function IngenieriaHubPage() {
  const params = useParams();
  const id = params?.id as string;
  const { sesion, loading: authLoading } = useAuth();
  const { plan, isPro } = useSubscription();
  const { proyecto } = useProyectoActivo();

  const [metadata, setMetadata] = useState<
    Partial<Record<DisciplinaIngenieria, ModuloIngenieriaMetadata>>
  >({});
  const [loadingMeta, setLoadingMeta] = useState(false);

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

  const totalEnProgreso = Object.values(metadata).filter(
    (m) => m && m.estado === "en_progreso",
  ).length;

  const progressPct = Math.round((totalCalculados / MODULES.length) * 100);

  return (
    <div className="max-w-7xl mx-auto px-4 @2xl:px-10 pb-20 pt-8">

      {/* ── Breadcrumb ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mb-8"
      >
        <Link
          href={`/dashboard/proyectos/${id}`}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ChevronLeft size={14} strokeWidth={2.5} />
          Volver al Proyecto
        </Link>
      </motion.div>

      {/* ── Header + Stats ─────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-12"
      >
        {/* Label */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="w-2 h-2 bg-[var(--primary)]" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Ingeniería y Especialidades
          </span>
          <div className="ml-auto flex items-center gap-1.5 px-3 py-1 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
            <Crown size={10} className="text-[var(--primary)]" />
            <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-[var(--primary)]">
              Plan {isPro ? "PRO" : plan.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Título + progress */}
        <div className="flex flex-col @4xl:flex-row @4xl:items-end justify-between gap-8 border-b border-[var(--border-subtle)] pb-8">
          <div className="min-w-0">
            <h1 className="text-3xl @md:text-4xl @3xl:text-5xl font-mono tracking-tighter text-[var(--text-primary)] mb-4 uppercase break-words">
              {proyecto?.nombre ?? "Proyecto"}
            </h1>
            <p className="font-mono text-[12px] text-[var(--text-muted)] leading-relaxed max-w-xl">
              CENTRO DE CÁLCULO Y NORMATIVA TÉCNICA. GESTIÓN DE MEMORIAS Y ESPECIFICACIONES POR ESPECIALIDAD.
            </p>
          </div>

          {/* Progress block */}
          <div className="shrink-0 flex flex-col gap-3 @4xl:items-end">
            {/* Big fraction */}
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-5xl font-bold text-[var(--text-primary)] leading-none">
                {String(totalCalculados).padStart(2, '0')}
              </span>
              <span className="font-mono text-xl text-[var(--text-muted)]">/ {String(MODULES.length).padStart(2, '0')}</span>
            </div>

            {/* Progress bar */}
            <div className="w-64 max-w-full h-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] overflow-hidden">
              <motion.div
                className="h-full bg-[var(--primary)]"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
              />
            </div>

            {/* Chips de estado */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-[var(--status-success)]" />
                <span className="font-mono text-[10px] font-bold text-[var(--text-muted)] uppercase">
                  {totalCalculados} Ok
                </span>
              </div>
              {totalEnProgreso > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]" />
                  <span className="font-mono text-[10px] font-bold text-[var(--text-muted)] uppercase">
                    {totalEnProgreso} Pendiente
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Grupos de módulos ────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-12">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupCompleted = groupModules.filter((m) => {
            const e = metadata[m.disciplina]?.estado;
            return e === "calculado" || e === "aprobado";
          }).length;

          return (
            <motion.div
              key={group.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: gIdx * 0.1 + 0.2, duration: 0.3 }}
            >
              {/* Group Header */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[10px] font-bold text-[var(--bg-surface)] bg-[var(--text-primary)] px-2 py-1">
                    0{gIdx + 1}
                  </span>
                  <div>
                    <h2 className="font-mono text-[13px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                      {group.label}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[var(--text-muted)]">
                  <TrendingUp size={12} />
                  {String(groupCompleted).padStart(2, '0')}/{String(groupModules.length).padStart(2, '0')}
                </div>
              </div>

              {/* Cards Grid */}
              <div className={`grid gap-4 ${
                groupModules.length === 4
                  ? "grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4"
                  : groupModules.length === 3
                  ? "grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3"
                  : "grid-cols-1 @xl:grid-cols-2"
              }`}>
                {groupModules.map((m, idx) => (
                  <ModuleCard
                    key={m.disciplina}
                    mod={m}
                    meta={metadata[m.disciplina]}
                    proyectoId={id}
                    idx={idx}
                    sheet={MODULES.indexOf(m) + 1}
                  />
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
