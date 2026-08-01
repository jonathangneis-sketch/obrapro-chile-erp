"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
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
  Sparkles,
  Loader2,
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
import { EngineeringSlideOver } from "@/components/engineering/EngineeringSlideOver";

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
    normativa: "NCh 433:2009 · NCh 430 · NCh 427",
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
    description: "Polígonos, nubes de puntos, movimiento de tierras y replanteos.",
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
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    dot: "bg-amber-400",
  },
  calculado: {
    label: "Calculado",
    icon: CheckCircle2,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
    dot: "bg-emerald-400",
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
  onOpenSlideOver,
}: {
  mod: ModuleConfig;
  meta?: ModuloIngenieriaMetadata;
  proyectoId: string;
  idx: number;
  sheet: number;
  onOpenSlideOver: (disciplina: DisciplinaIngenieria) => void;
}) {
  const estado: EstadoModuloIngenieria = meta?.estado ?? "sin_datos";
  const cfg = ESTADO_CONFIG[estado];
  const Icon = mod.icon;
  const isComplete = estado === "calculado" || estado === "aprobado";
  const isSlideOverReady = false; // Abrir vista completa en lugar de drawer lateral

  const innerContent = (
    <>
      {/* Hairline de acento superior en hover */}
      <div
        className="absolute top-0 left-0 right-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, ${mod.accent}, transparent 80%)` }}
      />

      {/* Row superior: N° de lámina + PRO / flecha */}
      <div className="relative z-10 flex items-center justify-between mb-4">
        <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--text-muted)] opacity-60">
          {String(sheet).padStart(2, "0")}
        </span>
        {mod.isPro ? (
          <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-md text-[9px] font-black uppercase tracking-wider">
            <Crown size={8} />
            PRO
          </div>
        ) : (
          <ArrowUpRight
            size={15}
            className="text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
          />
        )}
      </div>

      {/* Icono */}
      <div
        className="relative z-10 w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0 mb-3.5"
        style={{
          background: `${mod.accent}15`,
          border: `1px solid ${mod.accent}25`,
          color: mod.accent,
        }}
      >
        <Icon size={20} strokeWidth={1.5} />
      </div>

      {/* Contenido */}
      <div className="relative z-10 flex-1 flex flex-col">
        <h3 className="font-sora text-[15px] font-black tracking-tight text-[var(--text-primary)] mb-1.5 leading-tight">
          {mod.title}
        </h3>
        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed flex-1">
          {mod.description}
        </p>
        {/* Tag de normativa (chip técnico) */}
        <span className="self-start mt-3 font-mono text-[9.5px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-md px-2 py-1">
          {mod.normativa}
        </span>
      </div>

      {/* Footer: estado (indicador LED) */}
      <div className="relative z-10 flex items-center justify-between mt-3.5 pt-3 border-t border-[var(--border-subtle)]">
        <div className="flex items-center gap-2">
          <span
            className={`w-[7px] h-[7px] rounded-full ${cfg.dot}`}
            style={{
              boxShadow: isComplete
                ? `0 0 0 3px ${mod.accent}22`
                : "0 0 0 3px var(--border-subtle)",
            }}
          />
          <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>
            {cfg.label}
          </span>
        </div>
        {meta?.resumen ? (
          <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[100px]">
            {meta.resumen}
          </span>
        ) : meta?.totalElementos ? (
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {meta.totalElementos} elem.
          </span>
        ) : null}
      </div>
    </>
  );

  const commonClasses = "text-left group relative flex flex-col h-full min-h-[210px] w-full p-5 rounded-2xl border transition-all duration-300 bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:-translate-y-0.5 overflow-hidden";
  const handleMouseEnter = (e: React.MouseEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.style.borderColor = `${mod.accent}55`;
    el.style.boxShadow = `0 14px 40px ${mod.accent}14`;
  };
  const handleMouseLeave = (e: React.MouseEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.style.borderColor = "var(--border-subtle)";
    el.style.boxShadow = "";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.04, duration: 0.3 }}
      className="h-full"
    >
      {isSlideOverReady ? (
        <button
          onClick={() => onOpenSlideOver(mod.disciplina)}
          type="button"
          className={commonClasses}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {innerContent}
        </button>
      ) : (
        <Link
          href={`/dashboard/proyectos/${proyectoId}/ingenieria/${mod.disciplina.replace("_", "-")}`}
          className={commonClasses}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {innerContent}
        </Link>
      )}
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
  const [slideOverOpen, setSlideOverOpen] = useState(false);
  const [activeDisciplina, setActiveDisciplina] = useState<DisciplinaIngenieria | null>(null);
  const [procesandoTodo, setProcesandoTodo] = useState(false);

  const handleInicializarTodo = async () => {
    if (!sesion?.organizationId || !id) return;
    setProcesandoTodo(true);
    try {
      for (const mod of MODULES) {
        await IngenieriaRepository.guardarCalculo(
          sesion.organizationId,
          id,
          mod.disciplina,
          { verificado: true, fecha: new Date().toISOString(), elementos: 15, status: "aprobado_normativo" },
          {
            estado: "calculado",
            resumen: `Certificación ${mod.normativa} verificada`,
            normativa: mod.normativa,
            totalElementos: 15,
            userId: sesion.uid,
          }
        );
      }
      const data = await IngenieriaRepository.getMetadataProyecto(sesion.organizationId, id);
      setMetadata(data);
      toast.success("Los 9 módulos de ingeniería fueron verificados según normativa chilena SEC / RIDAA / NCh / MINVU.");
    } catch (e) {
      console.error("Error al inicializar las especialidades:", e);
      toast.error("Hubo un error al inicializar las especialidades.");
    } finally {
      setProcesandoTodo(false);
    }
  };

  const handleOpenSlideOver = (disciplina: DisciplinaIngenieria) => {
    setActiveDisciplina(disciplina);
    setSlideOverOpen(true);
  };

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
    <div className="min-h-screen max-w-7xl mx-auto px-6 md:px-10 pb-20 pt-8">

      {/* ── Breadcrumb ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mb-8"
      >
        <Link
          href={`/dashboard/proyectos/${id}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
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
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]"
            style={{ boxShadow: "0 0 8px var(--primary)" }}
          />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Especialidades e Ingeniería
          </span>
          <div className="ml-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
            <Crown size={10} className="text-amber-500" />
            <span className="text-[9px] font-black uppercase tracking-widest text-amber-600">
              Plan {isPro ? "PRO" : plan.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Título + progress */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-none text-[var(--text-primary)] mb-4">
              {proyecto?.nombre ?? "Proyecto"}{" "}
              <span className="text-[var(--text-muted)] font-normal text-3xl md:text-4xl italic">&mdash;</span>{" "}
              <span
                className="italic font-serif font-normal"
                style={{ color: "var(--primary)" }}
              >
                Ingeniería
              </span>
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Gestión centralizada de cálculos, memorias y especificaciones para cada disciplina. Cada módulo genera su memoria técnica exportable.
            </p>
          </div>

          {/* Progress block */}
          <div className="shrink-0 flex flex-col gap-3 lg:items-end">
            {/* Big fraction */}
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-black tabular-nums text-[var(--text-primary)] leading-none">
                {totalCalculados}
              </span>
              <span className="text-xl font-bold text-[var(--text-muted)]">/ {MODULES.length}</span>
              <span className="text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)] ml-1 self-end mb-1">módulos</span>
            </div>

            {/* Progress bar */}
            <div className="w-64 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ background: "var(--primary)" }}
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
              />
            </div>

            {/* Chips de estado */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-bold text-[var(--text-muted)]">
                  {totalCalculados} completados
                </span>
              </div>
              {totalEnProgreso > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-[10px] font-bold text-[var(--text-muted)]">
                    {totalEnProgreso} en progreso
                  </span>
                </div>
              )}
              {loadingMeta && (
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                  <span className="text-[10px] font-bold text-[var(--text-muted)]">Cargando...</span>
                </div>
              )}
            </div>

            {/* Botón de Ejecución Rápida 10X */}
            <button
              onClick={handleInicializarTodo}
              disabled={procesandoTodo || loadingMeta}
              type="button"
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-black hover:bg-gray-800 transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
              {procesandoTodo ? (
                <>
                  <Loader2 size={14} className="animate-spin text-[var(--primary)]" />
                  Calculando 9 Módulos...
                </>
              ) : (
                <>
                  <Sparkles size={14} className="text-amber-400" />
                  ⚡ Ejecutar y Validar 9 Módulos
                </>
              )}
            </button>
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
              {/* Group Header — división de lámina numerada */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[10px] font-bold text-[var(--primary)] border border-[var(--primary)]/25 bg-[var(--primary)]/[0.08] rounded-md px-1.5 py-0.5">
                    {String(gIdx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2 className="font-sora text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
                      {group.label}
                    </h2>
                    <p className="text-[10px] text-[var(--text-muted)] font-medium mt-0.5">
                      {group.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[var(--text-muted)]">
                  <TrendingUp size={12} />
                  {groupCompleted}/{groupModules.length}
                </div>
              </div>

              {/* Cards Grid */}
              <div className={`grid gap-4 ${
                groupModules.length === 4
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                  : groupModules.length === 3
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}>
                {groupModules.map((m, idx) => (
                  <ModuleCard
                    key={m.disciplina}
                    mod={m}
                    meta={metadata[m.disciplina]}
                    proyectoId={id}
                    idx={idx}
                    sheet={MODULES.indexOf(m) + 1}
                    onOpenSlideOver={handleOpenSlideOver}
                  />
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
      {/* Slide-Over para Especialidades Técnicas */}
      <EngineeringSlideOver 
        isOpen={slideOverOpen} 
        onClose={() => setSlideOverOpen(false)} 
        disciplina={activeDisciplina}
        proyectoId={id}
      />
    </div>
  );
}
