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

// ── Helpers ──────────────────────────────────────────────────────────────────

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount);

const formatearFecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

// ── Estado config ─────────────────────────────────────────────────────────────

const ESTADOS = {
  EN_PREPARACION: {
    label: "Borrador",
    color: "text-zinc-500",
    bg: "bg-zinc-500/10",
    border: "border-zinc-500/20",
    dot: "bg-zinc-400",
    icon: FileEdit,
  },
  ENVIADA: {
    label: "En Negociación",
    color: "text-blue-600",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    dot: "bg-blue-500",
    icon: Clock,
  },
  APROBADA: {
    label: "Aprobada",
    color: "text-emerald-600",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    dot: "bg-emerald-500",
    icon: CheckCircle2,
  },
  RECHAZADA: {
    label: "Rechazada",
    color: "text-red-600",
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    dot: "bg-red-500",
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
        "p-6 border flex items-center justify-between group transition-colors duration-300",
        accent
          ? "bg-[#050505] border-[#050505]"
          : "bg-white border-[#050505] hover:bg-[#050505] hover:border-[#050505]",
      )}
    >
      <div className="flex flex-col gap-1.5">
        <span
          className={cn(
            "text-[10px] font-mono font-black uppercase tracking-widest transition-colors",
            accent ? "text-gray-400" : "text-gray-500 group-hover:text-gray-400",
          )}
        >
          {label}
        </span>
        <div
          className={cn(
            "text-3xl font-mono font-black tracking-tighter transition-colors",
            accent ? "text-white" : "text-[#050505] group-hover:text-white",
          )}
        >
          {value}
        </div>
        <div
          className={cn(
            "text-[11px] font-mono transition-colors",
            accent ? "text-gray-400" : "text-gray-500 group-hover:text-gray-400",
          )}
        >
          {sub}
        </div>
      </div>
      <BarChart3
        size={24}
        className={cn(
          "transition-colors shrink-0",
          accent ? "text-gray-600" : "text-gray-200 group-hover:text-gray-700",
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
    <div className="flex flex-col gap-0">
      {/* Header de columna */}
      <div className="flex items-center justify-between px-4 py-3 border border-[#050505] bg-gray-50 mb-3">
        <div className="flex items-center gap-2">
          <span className={cn("w-2 h-2 rounded-full", cfg.dot)} />
          <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#050505]">
            {cfg.label}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-gray-500">
            {formatMoney(total)}
          </span>
          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-[#050505] text-white">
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
                href={`/dashboard/crm/${p.id}`}
                className="block border border-[#050505] bg-white hover:bg-[#050505] transition-colors duration-200 group/card"
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <p className="text-[13px] font-mono font-bold text-[#050505] group-hover/card:text-white transition-colors leading-tight">
                        {p.cliente.nombre}
                      </p>
                      <p className="text-[10px] font-mono text-gray-500 group-hover/card:text-gray-400 transition-colors mt-0.5 uppercase">
                        {p.cliente.contacto}
                      </p>
                    </div>
                    <IconComponent
                      size={14}
                      className={cn(
                        "shrink-0 mt-0.5 transition-colors",
                        cfg.color,
                        "group-hover/card:text-white",
                      )}
                    />
                  </div>
                  {p.descripcion && (
                    <p className="text-[11px] font-mono text-gray-500 group-hover/card:text-gray-300 transition-colors line-clamp-2 mb-3">
                      {p.descripcion}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-mono font-black text-[#050505] group-hover/card:text-white transition-colors">
                      {formatMoney(p.precioVenta)}
                    </span>
                    <span className="text-[10px] font-mono text-gray-400 group-hover/card:text-gray-500 transition-colors">
                      {formatearFecha(p.creadoEn)}
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </AnimatePresence>

        {propuestas.length === 0 && (
          <div className="border border-dashed border-gray-300 p-6 text-center">
            <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">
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
  const [vista, setVista] = useState<Vista>("tabla");

  useEffect(() => {
    CRMRepository.getAllPropuestas()
      .then(setPropuestas)
      .catch(console.error)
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

  const tasaConversion =
    propuestas.length > 0
      ? Math.round((aprobadas.length / propuestas.length) * 100)
      : 0;

  return (
    <div className="flex flex-col p-6 lg:p-8 bg-white min-h-[100dvh]">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#050505] pb-6"
        >
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-gray-100 border border-[#050505] mb-4">
              <span className="w-2 h-2 bg-violet-500" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#050505]">
                Centro Comercial
              </p>
            </div>
            <h1 className="text-4xl md:text-5xl font-mono font-black text-[#050505] uppercase tracking-tight">
              Cotizador Inteligente
            </h1>
            <p className="text-sm font-mono text-gray-500 mt-3 max-w-xl leading-relaxed">
              Motor de propuestas para clientes privados. Crea cotizaciones en
              minutos con APUs e IA.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Vista toggle */}
            <div className="hidden md:flex border border-[#050505]">
              {(["tabla", "pipeline"] as Vista[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setVista(v)}
                  className={cn(
                    "px-4 py-2 text-[10px] font-mono font-black uppercase tracking-widest transition-colors",
                    vista === v
                      ? "bg-[#050505] text-white"
                      : "bg-white text-[#050505] hover:bg-gray-100",
                  )}
                >
                  {v === "tabla" ? "Lista" : "Pipeline"}
                </button>
              ))}
            </div>

            <Link
              href="/dashboard/crm/nueva"
              className="flex items-center justify-center gap-2 bg-[#050505] text-white font-mono font-bold px-6 py-3 border border-[#050505] hover:bg-white hover:text-[#050505] transition-colors whitespace-nowrap"
            >
              <Plus size={16} />
              NUEVA
            </Link>
          </div>
        </motion.div>

        {/* ── KPIs ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[1px] bg-[#050505] border border-[#050505]">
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
              value: `${tasaConversion}%`,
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
            <div key={kpi.label} className="w-full h-full bg-white">
              <KPICard {...kpi} />
            </div>
          ))}
        </div>

        {/* ── Content Area ── */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-gray-400" />
          </div>
        ) : propuestas.length === 0 ? (
          /* Empty state */
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-[#050505] p-16 text-center flex flex-col items-center bg-gray-50"
          >
            <div className="w-16 h-16 border border-[#050505] bg-white flex items-center justify-center mb-6">
              <Target size={28} className="text-[#050505]" />
            </div>
            <p className="text-[#050505] font-mono font-black mb-2 uppercase tracking-tight text-lg">
              Aún no hay propuestas comerciales
            </p>
            <p className="text-xs font-mono text-gray-500 mb-8 max-w-xs">
              Empieza a enviar cotizaciones a tus clientes privados de forma
              inteligente y profesional.
            </p>
            <Link
              href="/dashboard/crm/nueva"
              className="flex items-center gap-2 bg-[#050505] text-white font-mono font-bold px-6 py-3 border border-[#050505] hover:bg-white hover:text-[#050505] transition-colors text-sm"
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
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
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
            className="border border-[#050505] bg-white"
          >
            <div className="p-4 md:p-5 border-b border-[#050505] flex justify-between items-center bg-gray-50">
              <h2 className="text-sm font-mono font-black flex items-center gap-2 text-[#050505] uppercase tracking-tight">
                <FileText size={14} />
                Historial de Cotizaciones
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-[#050505] text-white">
                  {propuestas.length}
                </span>
              </h2>
              <div className="flex items-center gap-1">
                <TrendingUp size={14} className="text-emerald-500" />
                <span className="text-[10px] font-mono text-gray-500 uppercase">
                  {tasaConversion}% conversión
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[10px] font-mono font-black text-gray-500 bg-gray-50 border-b border-[#050505] uppercase tracking-widest">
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
                      className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors group"
                    >
                      <td className="px-5 py-4">
                        <p className="font-mono font-bold text-[#050505] text-[13px]">
                          {p.cliente.nombre}
                        </p>
                        <p className="text-[10px] font-mono text-gray-400 uppercase mt-0.5">
                          {p.cliente.contacto}
                        </p>
                      </td>
                      <td className="px-5 py-4 hidden md:table-cell">
                        <p className="line-clamp-2 max-w-xs text-xs font-mono text-gray-500">
                          {p.descripcion}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-black text-[#050505] whitespace-nowrap">
                        {formatMoney(p.precioVenta)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <EstadoBadge estado={p.estado} />
                      </td>
                      <td className="px-5 py-4 text-xs font-mono text-gray-400 hidden lg:table-cell whitespace-nowrap">
                        {formatearFecha(p.creadoEn)}
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/crm/${p.id}`}
                          className="flex items-center justify-center w-8 h-8 border border-[#050505] bg-white hover:bg-[#050505] hover:text-white text-[#050505] transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <ChevronRight size={14} />
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">
                {propuestas.length} registros totales
              </span>
              <Link
                href="/dashboard/crm/nueva"
                className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-[#050505] hover:text-gray-500 transition-colors uppercase tracking-widest"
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
