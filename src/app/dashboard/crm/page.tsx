"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Target,
  FileText,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Clock,
  XCircle,
  FileEdit,
  ChevronRight,
  BarChart3,
  Loader2,
} from "lucide-react";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { PropuestaComercial } from "@/lib/domain/crm/models";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";

// ── Helpers ──────────────────────────────────────────────────────────────────

const formatMoney = (amount: number) => formatCLP(amount);

// `creadoEn` puede venir vacío o corrupto: nunca mostrar "Invalid Date".
const formatearFecha = (iso: string) => formatFechaCL(iso);

// ── Estado config ─────────────────────────────────────────────────────────────

const ESTADOS = {
  EN_PREPARACION: {
    label: "Borrador",
    color: "text-[var(--text-muted)]",
    bg: "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]",
    dot: "bg-[var(--border-strong)]",
    icon: FileEdit,
  },
  ENVIADA: {
    label: "En Negociación",
    color: "text-[var(--status-info)]",
    bg: "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
    dot: "bg-[var(--status-info)]",
    icon: Clock,
  },
  APROBADA: {
    label: "Aprobada",
    color: "text-[var(--status-success)]",
    bg: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
    dot: "bg-[var(--status-success)]",
    icon: CheckCircle2,
  },
  RECHAZADA: {
    label: "Rechazada",
    color: "text-[var(--status-error)]",
    bg: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
    dot: "bg-[var(--status-error)]",
    icon: XCircle,
  },
} as const;

type EstadoKey = keyof typeof ESTADOS;

// ── KPI Card ──────────────────────────────────────────────────────────────────

function KPICard({
  label,
  value,
  sub,
  accent,
  delay = 0,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className={cn(
        "h-full min-w-0 p-5 @md:p-6 border flex items-center justify-between gap-3 group transition-colors duration-300",
        accent
          ? "bg-[var(--text-primary)] border-[var(--text-primary)]"
          : "bg-[var(--bg-surface)] border-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:border-[var(--text-primary)]",
      )}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <span
          className={cn(
            "text-[10px] font-mono font-black uppercase tracking-widest transition-colors",
            accent ? "text-[var(--text-muted)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-muted)]",
          )}
        >
          {label}
        </span>
        <div
          className={cn(
            "break-words text-2xl @3xl:text-3xl font-mono font-black tracking-tighter tabular-nums transition-colors",
            accent ? "text-[var(--bg-surface)]" : "text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]",
          )}
        >
          {value}
        </div>
        <div
          className={cn(
            "text-[11px] font-mono transition-colors",
            accent ? "text-[var(--text-muted)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-muted)]",
          )}
        >
          {sub}
        </div>
      </div>
      <BarChart3
        size={24}
        className={cn(
          "transition-colors shrink-0",
          accent ? "text-[var(--text-secondary)]" : "text-[var(--bg-surface)] group-hover:text-[var(--text-secondary)]",
        )}
      />
    </motion.div>
  );
}

// ── Pipeline Stage ────────────────────────────────────────────────────────────

function PipelineStage({
  estado,
  propuestas,
}: {
  estado: EstadoKey;
  propuestas: PropuestaComercial[];
}) {
  const cfg = ESTADOS[estado];
  const IconComponent = cfg.icon;
  const total = propuestas.reduce((s, p) => s + (p.precioVenta || 0), 0);

  return (
    <div className="flex flex-col gap-0 shrink-0 w-[85%] @md:w-72 @6xl:grow snap-start min-w-0">
      {/* Header de columna */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border border-[var(--text-primary)] bg-[var(--bg-elevated)] mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("w-2 h-2 shrink-0 rounded-full", cfg.dot)} />
          <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[var(--text-primary)]">
            {cfg.label}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            {formatMoney(total)}
          </span>
          <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 bg-[var(--text-primary)] text-[var(--bg-surface)]">
            {propuestas.length}
          </span>
        </div>
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-2">
        <AnimatePresence>
          {propuestas.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
            >
              <Link
                href="/dashboard/crm/propuestas"
                className="block border border-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--text-primary)] transition-colors duration-200 group/card"
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="break-words text-[13px] font-mono font-bold text-[var(--text-primary)] group-hover/card:text-[var(--bg-surface)] transition-colors leading-tight">
                        {p.cliente.nombre}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors mt-0.5 uppercase">
                        {p.cliente.contacto}
                      </p>
                    </div>
                    <IconComponent
                      size={14}
                      className={cn(
                        "shrink-0 mt-0.5 transition-colors",
                        cfg.color,
                        "group-hover/card:text-[var(--bg-surface)]",
                      )}
                    />
                  </div>
                  {p.descripcion && (
                    <p className="text-[11px] font-mono text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors line-clamp-2 mb-3">
                      {p.descripcion}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span className="tabular-nums whitespace-nowrap text-[13px] font-mono font-black text-[var(--text-primary)] group-hover/card:text-[var(--bg-surface)] transition-colors">
                      {formatMoney(p.precioVenta)}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors">
                      {formatearFecha(p.creadoEn)}
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </AnimatePresence>

        {propuestas.length === 0 && (
          <div className="border border-dashed border-[var(--border-default)] p-6 text-center">
            <p className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">
              Sin propuestas
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Estado Badge ──────────────────────────────────────────────────────────────

function EstadoBadge({ estado }: { estado: string }) {
  const cfg = ESTADOS[estado as EstadoKey] ?? ESTADOS.EN_PREPARACION;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold border uppercase tracking-widest",
        cfg.color,
        cfg.bg,
        cfg.border,
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

// ── Vista Toggle ──────────────────────────────────────────────────────────────

type Vista = "tabla" | "pipeline";

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ComercialHubPage() {
  const [propuestas, setPropuestas] = useState<PropuestaComercial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [vista, setVista] = useState<Vista>("tabla");

  useEffect(() => {
    CRMRepository.getAllPropuestas()
      .then(setPropuestas)
      .catch((err) => {
        console.error("Error cargando propuestas", err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const aprobadas = useMemo(
    () => propuestas.filter((p) => p.estado === "APROBADA"),
    [propuestas],
  );
  const enviadas = useMemo(
    () => propuestas.filter((p) => p.estado === "ENVIADA"),
    [propuestas],
  );
  const borradores = useMemo(
    () => propuestas.filter((p) => p.estado === "EN_PREPARACION"),
    [propuestas],
  );
  const rechazadas = useMemo(
    () => propuestas.filter((p) => p.estado === "RECHAZADA"),
    [propuestas],
  );

  const dineroAprobado = aprobadas.reduce(
    (acc, p) => acc + (p.precioVenta || 0),
    0,
  );
  const dineroPipeline = enviadas.reduce(
    (acc, p) => acc + (p.precioVenta || 0),
    0,
  );

  // Conversión sobre propuestas ya resueltas: los borradores y las enviadas sin
  // respuesta no son "pérdidas" y no deben diluir la tasa.
  const resueltas = aprobadas.length + rechazadas.length;
  const tasaConversion = resueltas > 0 ? Math.round((aprobadas.length / resueltas) * 100) : null;

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col @3xl:flex-row @3xl:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6"
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--primary)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro Comercial
              </p>
            </div>
            <h1 className="break-words text-3xl @md:text-4xl @4xl:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Cotizador Inteligente
            </h1>
            <p className="text-sm font-mono text-[var(--text-muted)] mt-3 max-w-xl leading-relaxed">
              Motor de propuestas para clientes privados. Crea cotizaciones en
              minutos con APUs e IA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Vista toggle */}
            <div className="hidden md:flex border border-[var(--text-primary)]">
              {(["tabla", "pipeline"] as Vista[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setVista(v)}
                  className={cn(
                    "px-4 py-2 text-[10px] font-mono font-black uppercase tracking-widest transition-colors",
                    vista === v
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-base)]",
                  )}
                >
                  {v === "tabla" ? "Lista" : "Pipeline"}
                </button>
              ))}
            </div>

            <Link
              href="/dashboard/crm/nueva"
              className="flex items-center justify-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-bold px-6 py-3 border border-[var(--text-primary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              <Plus size={16} />
              NUEVA
            </Link>
          </div>
        </motion.div>

        {/* ── KPIs ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @7xl:grid-cols-4 gap-[1px] bg-[var(--text-primary)] border border-[var(--text-primary)]">
          {[
            {
              label: "Total Propuestas",
              value: String(propuestas.length),
              sub: `${aprobadas.length} aprobadas · ${enviadas.length} en negociación`,
              accent: false,
              delay: 0,
            },
            {
              label: "Pipeline Activo",
              value: formatMoney(dineroPipeline),
              sub: `${enviadas.length} propuestas en negociación`,
              accent: false,
              delay: 0.05,
            },
            {
              label: "Tasa de Conversión",
              value: tasaConversion === null ? "—" : `${tasaConversion}%`,
              sub: "Aprobadas vs total enviadas",
              accent: false,
              delay: 0.1,
            },
            {
              label: "Negocios Ganados",
              value: formatMoney(dineroAprobado),
              sub: `${aprobadas.length} contratos cerrados`,
              accent: true,
              delay: 0.15,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="w-full h-full min-w-0 bg-[var(--bg-surface)]">
              <KPICard {...kpi} />
            </div>
          ))}
        </div>

        {/* ── Content Area ── */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-[var(--text-muted)]" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border border-[var(--status-error)] p-8 text-center text-[var(--status-error)] font-mono text-sm"
          >
            No se pudieron cargar las propuestas. Recarga la página para reintentar.
          </div>
        ) : propuestas.length === 0 ? (
          /* Empty state */
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-[var(--text-primary)] p-8 @xl:p-16 text-center flex flex-col items-center bg-[var(--bg-elevated)]"
          >
            <div className="w-16 h-16 border border-[var(--text-primary)] bg-[var(--bg-surface)] flex items-center justify-center mb-6">
              <Target size={28} className="text-[var(--text-primary)]" />
            </div>
            <p className="text-[var(--text-primary)] font-mono font-black mb-2 uppercase tracking-tight text-lg">
              Aún no hay propuestas comerciales
            </p>
            <p className="text-xs font-mono text-[var(--text-muted)] mb-8 max-w-xs">
              Empieza a enviar cotizaciones a tus clientes privados de forma
              inteligente y profesional.
            </p>
            <Link
              href="/dashboard/crm/nueva"
              className="flex items-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-bold px-6 py-3 border border-[var(--text-primary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors text-sm"
            >
              <Plus size={16} />
              Crear mi primera cotización
            </Link>
          </motion.div>
        ) : vista === "pipeline" ? (
          /* Vista Pipeline (Kanban) */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex overflow-x-auto snap-x gap-4 pb-2"
          >
            <PipelineStage estado="EN_PREPARACION" propuestas={borradores} />
            <PipelineStage estado="ENVIADA" propuestas={enviadas} />
            <PipelineStage estado="APROBADA" propuestas={aprobadas} />
            <PipelineStage estado="RECHAZADA" propuestas={rechazadas} />
          </motion.div>
        ) : (
          /* Vista Tabla mejorada */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="border border-[var(--text-primary)] bg-[var(--bg-surface)]"
          >
            <div className="p-4 md:p-5 border-b border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2 bg-[var(--bg-elevated)]">
              <h2 className="text-sm font-mono font-black flex items-center gap-2 text-[var(--text-primary)] uppercase tracking-tight">
                <FileText size={14} />
                Historial de Cotizaciones
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-[var(--text-primary)] text-[var(--bg-surface)]">
                  {propuestas.length}
                </span>
              </h2>
              <div className="flex items-center gap-1">
                <TrendingUp size={14} className="text-[var(--status-success)]" />
                <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">
                  {tasaConversion === null ? "Sin propuestas resueltas" : `${tasaConversion}% conversión`}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm text-left">
                <thead className="text-[10px] font-mono font-black text-[var(--text-muted)] bg-[var(--bg-elevated)] border-b border-[var(--text-primary)] uppercase tracking-widest">
                  <tr>
                    <th className="px-5 py-3.5">Cliente</th>
                    <th className="px-5 py-3.5 hidden md:table-cell">
                      Descripción
                    </th>
                    <th className="px-5 py-3.5 text-right">Monto</th>
                    <th className="px-5 py-3.5 text-center">Estado</th>
                    <th className="px-5 py-3.5 hidden lg:table-cell">Fecha</th>
                    <th className="px-5 py-3.5 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {propuestas.map((p, i) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-elevated)] transition-colors group"
                    >
                      <td className="px-5 py-4">
                        <p className="break-words font-mono font-bold text-[var(--text-primary)] text-[13px]">
                          {p.cliente.nombre}
                        </p>
                        <p className="text-[10px] font-mono text-[var(--text-muted)] uppercase mt-0.5">
                          {p.cliente.contacto}
                        </p>
                      </td>
                      <td className="px-5 py-4 hidden md:table-cell">
                        <p className="line-clamp-2 max-w-xs text-xs font-mono text-[var(--text-muted)]">
                          {p.descripcion}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-black text-[var(--text-primary)] whitespace-nowrap">
                        {formatMoney(p.precioVenta)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <EstadoBadge estado={p.estado} />
                      </td>
                      <td className="px-5 py-4 text-xs font-mono text-[var(--text-muted)] hidden lg:table-cell whitespace-nowrap">
                        {formatearFecha(p.creadoEn)}
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href="/dashboard/crm/propuestas"
                          className="flex items-center justify-center w-9 h-9 border border-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] text-[var(--text-primary)] transition-colors opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <ChevronRight size={14} />
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">
                {propuestas.length} registros totales
              </span>
              <Link
                href="/dashboard/crm/nueva"
                className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-[var(--text-primary)] hover:text-[var(--text-muted)] transition-colors uppercase tracking-widest"
              >
                <Plus size={12} />
                Agregar
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
