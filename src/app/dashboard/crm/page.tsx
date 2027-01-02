"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Target,
  FileText,
  TrendingUp,
  CheckCircle2,
  Clock,
  XCircle,
  FileEdit,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { PropuestaComercial } from "@/lib/domain/crm/models";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL, fechaISOLocal } from "@/lib/utils/fechaChile";
import { esEnviadaVigente } from "@/lib/domain/crm/pipelinePropuestas";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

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
  delay = 0,
}: {
  label: string;
  value: string;
  sub: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className="flex h-full min-w-0 flex-col justify-center gap-2 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-card @md:p-6"
    >
      <span className="text-caption font-medium text-[var(--text-secondary)]">{label}</span>
      <div className="break-words font-mono text-titulo font-bold tracking-tighter tabular-nums text-[var(--text-primary)] @3xl:text-titulo">
        {value}
      </div>
      <div className="text-caption text-[var(--text-muted)]">{sub}</div>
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
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 border border-[var(--text-primary)] bg-[var(--bg-elevated)] mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("w-2 h-2 shrink-0 rounded-full", cfg.dot)} aria-hidden />
          <span className="text-caption font-mono font-black uppercase tracking-widest text-[var(--text-primary)]">
            {cfg.label}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-caption font-mono text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            {formatMoney(total)}
          </span>
          <span className="text-caption font-mono font-bold px-2 py-0.5 bg-[var(--text-primary)] text-[var(--bg-surface)]">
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
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="min-w-0">
                      <p className="break-words text-caption font-mono font-bold text-[var(--text-primary)] group-hover/card:text-[var(--bg-surface)] transition-colors leading-tight">
                        {p.cliente.nombre}
                      </p>
                      <p className="text-caption font-mono text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors mt-2 uppercase">
                        {p.cliente.contacto}
                      </p>
                    </div>
                    <IconComponent
                      size={14}
                      aria-hidden
                      className={cn(
                        "shrink-0 mt-2 transition-colors",
                        cfg.color,
                        "group-hover/card:text-[var(--bg-surface)]",
                      )}
                    />
                  </div>
                  {p.descripcion && (
                    <p className="break-words text-caption text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors line-clamp-2 mb-4">
                      {p.descripcion}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
                    <span className="tabular-nums whitespace-nowrap text-caption font-mono font-black text-[var(--text-primary)] group-hover/card:text-[var(--bg-surface)] transition-colors">
                      {formatMoney(p.precioVenta)}
                    </span>
                    <span className="text-caption font-mono text-[var(--text-muted)] group-hover/card:text-[var(--text-muted)] transition-colors">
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
            <p className="text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">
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
        "inline-flex items-center gap-2 px-2 py-1 text-caption font-mono font-bold border uppercase tracking-widest",
        cfg.color,
        cfg.bg,
        cfg.border,
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} aria-hidden />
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
  // En negociación = enviadas con validez vigente (mismo criterio que la
  // lista de Propuestas, que muestra las vencidas como «Vencida»).
  const enviadasTodas = useMemo(
    () => propuestas.filter((p) => p.estado === "ENVIADA"),
    [propuestas],
  );
  const enviadas = useMemo(() => {
    const hoy = fechaISOLocal();
    return propuestas.filter((p) => esEnviadaVigente(p, hoy));
  }, [propuestas]);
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
  /** Mientras carga o si falló la lectura, los indicadores muestran «—» y no 0. */
  const sinDatos = loading || error;
  const tasaConversion = resueltas > 0 ? Math.round((aprobadas.length / resueltas) * 100) : null;

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-base)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── Header ── */}
        <EncabezadoPagina
          seccion="CRM"
          icono={Target}
          titulo="Clientes y negocios"
          descripcion="Motor de propuestas para clientes privados. Crea cotizaciones en minutos con APUs e IA."
          dato={{
            valor: sinDatos ? "—" : formatMoney(dineroPipeline),
            etiqueta: "Pipeline activo",
            nota: loading ? "Cargando…" : error ? "No se pudieron cargar" : `${enviadas.length} propuestas en negociación`,
          }}
          acciones={
          <>
            {/* Vista toggle */}
            <div className="hidden @md:flex rounded-lg bg-[var(--bg-relleno)] p-0.5">
              {(["tabla", "pipeline"] as Vista[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setVista(v)}
                  className={cn(
                    "min-h-9 rounded-md px-4 text-caption font-medium transition-colors",
                    vista === v
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {v === "tabla" ? "Lista" : "Pipeline"}
                </button>
              ))}
            </div>

            {[
              { href: "/dashboard/crm/pipeline", texto: "Oportunidades" },
              { href: "/dashboard/crm/propuestas", texto: "Propuestas" },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="flex min-h-10 items-center border border-[var(--text-primary)] px-4 text-caption font-mono font-black uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-base)]"
              >
                {l.texto}
              </Link>
            ))}

            <Link
              href="/dashboard/crm/nueva"
              className="flex min-h-10 items-center justify-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] text-caption font-mono font-bold px-6 py-2 border border-[var(--text-primary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              <Plus size={16} aria-hidden />
              Nueva
            </Link>
          </>
          }
        />

        {/* ── KPIs ── */}
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-4">
          {[
            {
              label: "Total Propuestas",
              value: sinDatos ? "—" : String(propuestas.length),
              sub: sinDatos ? "—" : `${aprobadas.length} aprobadas · ${enviadas.length} en negociación`,
              delay: 0,
            },
            {
              label: "Tasa de Conversión",
              value: sinDatos || tasaConversion === null ? "—" : `${tasaConversion}%`,
              sub: "Aprobadas sobre propuestas resueltas",
              delay: 0.1,
            },
            {
              label: "Negocios Ganados",
              value: sinDatos ? "—" : formatMoney(dineroAprobado),
              sub: sinDatos ? "—" : `${aprobadas.length} contratos cerrados`,
              delay: 0.15,
            },
          ].map((kpi) => (
            <div data-kpi key={kpi.label} className="w-full h-full min-w-0">
              <KPICard {...kpi} />
            </div>
          ))}
        </div>

        {/* ── Content Area ── */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} aria-hidden className="animate-spin text-[var(--text-muted)]" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border border-[var(--status-error)] p-8 text-center text-[var(--status-error)] font-mono text-cuerpo"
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
              <Target size={28} aria-hidden className="text-[var(--text-primary)]" />
            </div>
            <p className="text-[var(--text-primary)] font-mono font-black mb-2 uppercase tracking-tight text-titulo">
              Aún no hay propuestas comerciales
            </p>
            <p className="text-caption text-[var(--text-muted)] mb-8 max-w-xs">
              Empieza a enviar cotizaciones a tus clientes privados de forma
              inteligente y profesional.
            </p>
            <Link
              href="/dashboard/crm/nueva"
              className="flex items-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-bold px-6 py-4 border border-[var(--text-primary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors text-cuerpo"
            >
              <Plus size={16} aria-hidden />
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
            <PipelineStage estado="ENVIADA" propuestas={enviadasTodas} />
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
            <div className="p-4 @md:p-6 border-b border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2 bg-[var(--bg-elevated)]">
              <h2 className="text-cuerpo font-mono font-black flex items-center gap-2 text-[var(--text-primary)] uppercase tracking-tight">
                <FileText size={14} aria-hidden />
                Historial de Cotizaciones
                <span className="text-caption font-mono font-bold px-2 py-0.5 bg-[var(--text-primary)] text-[var(--bg-surface)]">
                  {propuestas.length}
                </span>
              </h2>
              <div className="flex items-center gap-2">
                <TrendingUp size={14} aria-hidden className="text-[var(--status-success)]" />
                <span className="text-caption font-mono text-[var(--text-muted)] uppercase">
                  {tasaConversion === null ? "Sin propuestas resueltas" : `${tasaConversion}% conversión`}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-cuerpo text-left">
                <thead className="text-caption font-mono font-black text-[var(--text-muted)] bg-[var(--bg-elevated)] border-b border-[var(--text-primary)] uppercase tracking-widest">
                  <tr>
                    <th className="px-6 py-4">Cliente</th>
                    <th className="px-6 py-4 hidden @2xl:table-cell">
                      Descripción
                    </th>
                    <th className="px-6 py-4 text-right">Monto</th>
                    <th className="px-6 py-4 text-center">Estado</th>
                    <th className="px-6 py-4 hidden @4xl:table-cell">Fecha</th>
                    <th className="px-6 py-4 w-10" />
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
                      <td className="px-6 py-4">
                        <p className="break-words font-mono font-bold text-[var(--text-primary)] text-caption">
                          {p.cliente.nombre}
                        </p>
                        <p className="text-caption font-mono text-[var(--text-muted)] uppercase mt-2">
                          {p.cliente.contacto}
                        </p>
                      </td>
                      <td className="px-6 py-4 hidden @2xl:table-cell">
                        <p className="line-clamp-2 max-w-xs break-words text-caption text-[var(--text-muted)]">
                          {p.descripcion}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-black text-[var(--text-primary)] whitespace-nowrap">
                        {formatMoney(p.precioVenta)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <EstadoBadge estado={p.estado} />
                      </td>
                      <td className="px-6 py-4 text-caption font-mono text-[var(--text-muted)] hidden @4xl:table-cell whitespace-nowrap">
                        {formatearFecha(p.creadoEn)}
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          href="/dashboard/crm/propuestas"
                          aria-label={`Ver propuesta de ${p.cliente.nombre}`}
                          className="flex items-center justify-center w-9 h-9 border border-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] text-[var(--text-primary)] transition-colors opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <ChevronRight size={14} aria-hidden />
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <span className="text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">
                {propuestas.length} registros totales
              </span>
              <Link
                href="/dashboard/crm/nueva"
                className="flex items-center gap-2 text-caption font-mono font-bold text-[var(--text-primary)] hover:text-[var(--text-muted)] transition-colors uppercase tracking-widest"
              >
                <Plus size={12} aria-hidden />
                Agregar
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
