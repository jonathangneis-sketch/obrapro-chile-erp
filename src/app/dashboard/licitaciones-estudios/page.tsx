"use client";

import React, { useState, useTransition, useEffect, useMemo } from "react";
import {
  useLicitacionesStore,
  type EtapaLicitacion,
  type Oportunidad,
} from "@/lib/stores/useLicitacionesStore";
import {
  getLicitaciones,
  sincronizarMercadoPublico,
  pasarAEjecucionE2E,
} from "@/app/actions/licitaciones";
import { getSeguimientos } from "@/app/actions/licitacionesSeguimiento";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radar, KanbanSquare, Search, TrendingUp, Target, Award,
  Clock, ShieldCheck, Zap, Map, FileText, Upload, AlertTriangle,
  ShieldAlert, CheckCircle, RefreshCw, Layers, FileSignature,
  CreditCard, Filter, ChevronDown, X, BarChart2, TrendingDown,
  AlertOctagon, Building2, Plus, List, ChevronRight, ArrowRight,
} from "lucide-react";
import CopilotoDrawer from "@/components/licitaciones/CopilotoDrawer";
import { CountdownBadge } from "@/components/licitaciones/CountdownBadge";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";

// ─── Constantes ───────────────────────────────────────────────────────────────
const ETAPAS: EtapaLicitacion[] = [
  "Prospectos",
  "En Estudio Técnico",
  "Aprobadas / Costeadas",
  "Cargadas / Enviadas",
  "Adjudicadas",
  "Perdidas",
];

const ETAPA_CONFIG: Record<
  EtapaLicitacion,
  { color: string; dot: string; bgDrop: string }
> = {
  Prospectos: {
    color: "text-zinc-600 dark:text-zinc-400",
    dot: "bg-zinc-400",
    bgDrop: "bg-zinc-50/50 dark:bg-zinc-900/20",
  },
  "En Estudio Técnico": {
    color: "text-blue-600 dark:text-blue-400",
    dot: "bg-blue-500",
    bgDrop: "bg-blue-50/30 dark:bg-blue-950/10",
  },
  "Aprobadas / Costeadas": {
    color: "text-violet-600 dark:text-violet-400",
    dot: "bg-violet-500",
    bgDrop: "bg-violet-50/30 dark:bg-violet-950/10",
  },
  "Cargadas / Enviadas": {
    color: "text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
    bgDrop: "bg-amber-50/30 dark:bg-amber-950/10",
  },
  Adjudicadas: {
    color: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
    bgDrop: "bg-emerald-50/30 dark:bg-emerald-950/10",
  },
  Perdidas: {
    color: "text-rose-600 dark:text-rose-400",
    dot: "bg-rose-400",
    bgDrop: "bg-rose-50/20 dark:bg-rose-950/10",
  },
};

// ─── Utilities ────────────────────────────────────────────────────────────────
function diasHasta(fechaISO: string): number {
  if (!fechaISO) return 999;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaISO);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

const fmtMoneda = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

const fmtMillones = (n: number) =>
  n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
    ? `$${(n / 1_000).toFixed(0)}K`
    : fmtMoneda(n);

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  colorClass,
  trend,
}: {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  colorClass: string;
  trend?: { value: number; label: string };
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex items-start gap-4 shadow-sm hover:shadow-xl transition-all group cursor-default"
    >
      {/* Glow background */}
      <div
        className={`absolute -right-6 -top-6 w-28 h-28 rounded-full opacity-10 blur-3xl group-hover:opacity-25 transition-opacity duration-700 ${
          colorClass.split(" ")[0]
        }`}
      />
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-inner shrink-0 relative z-10 ${colorClass}`}
      >
        <Icon size={22} />
      </div>
      <div className="relative z-10 flex-1 min-w-0">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.15em] mb-1 truncate">
          {title}
        </p>
        <div className="text-2xl font-black text-zinc-900 dark:text-white font-sora tracking-tight truncate">
          {value}
        </div>
        {sub && (
          <p className="text-[11px] font-medium text-zinc-400 mt-1 truncate">
            {sub}
          </p>
        )}
        {trend && (
          <div
            className={`flex items-center gap-1 mt-1.5 text-[10px] font-bold ${
              trend.value >= 0
                ? "text-emerald-500"
                : "text-rose-500"
            }`}
          >
            {trend.value >= 0 ? (
              <TrendingUp size={11} />
            ) : (
              <TrendingDown size={11} />
            )}
            {trend.label}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Kanban Card ──────────────────────────────────────────────────────────────
function KanbanCard({
  op,
  onClick,
  isDragging,
}: {
  op: Oportunidad;
  onClick: () => void;
  isDragging: boolean;
}) {
  const dias = diasHasta(op.fechaCierre);
  const totalTareas = op.tareas?.length || 0;
  const tareasOk = op.tareas?.filter((t) => t.completada).length || 0;
  const progreso = totalTareas > 0 ? Math.round((tareasOk / totalTareas) * 100) : 0;
  const garantiasActivas = op.garantias?.filter((g) =>
    ["emitida", "presentada"].includes(g.estado)
  ).length || 0;
  const hayPagoVencido = op.pagos?.some((p) => p.estado === "vencida");

  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-[#111] border rounded-2xl p-4 shadow-sm hover:shadow-xl transition-all cursor-pointer group relative overflow-hidden select-none ${
        isDragging
          ? "opacity-90 scale-[1.02] border-violet-500 shadow-2xl ring-4 ring-violet-500/20 z-50"
          : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
      }`}
    >
      {/* Score indicator strip */}
      {op.matchScore >= 90 && (
        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500 rounded-l-2xl" />
      )}
      {hayPagoVencido && (
        <div className="absolute top-0 right-0 w-1 h-full bg-rose-500 rounded-r-2xl" />
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-3 gap-2">
        <span className="text-[10px] font-black px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0A0A0A] text-zinc-600 dark:text-zinc-400 font-mono truncate max-w-[120px]">
          {op.id}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Tipo */}
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            {op.tipo}
          </span>
          {/* Score */}
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 border ${
              op.matchScore >= 90
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50"
                : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700"
            }`}
          >
            {op.matchScore >= 90 && <Zap size={10} />}
            {op.matchScore}%
          </span>
        </div>
      </div>

      {/* Título */}
      <h4 className="font-bold text-sm text-zinc-900 dark:text-zinc-100 leading-snug mb-1 line-clamp-2 group-hover:text-violet-700 dark:group-hover:text-violet-300 transition-colors">
        {op.objeto}
      </h4>
      <p className="text-[11px] font-medium text-zinc-500 line-clamp-1 flex items-center gap-1 mb-3">
        <Building2 size={10} className="text-zinc-400 shrink-0" />
        {op.organismo}
      </p>

      {/* Progress bar de tareas */}
      {totalTareas > 0 && (
        <div className="mb-3">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[9px] text-zinc-400 font-bold uppercase">
              Tareas {tareasOk}/{totalTareas}
            </span>
            <span className="text-[9px] font-black text-zinc-500">{progreso}%</span>
          </div>
          <div className="h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                progreso >= 80 ? "bg-emerald-500" : progreso >= 40 ? "bg-blue-500" : "bg-amber-500"
              }`}
              style={{ width: `${progreso}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-end justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800/80 gap-2">
        <div className="min-w-0">
          <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-[0.1em] mb-0.5">
            Monto (CLP)
          </p>
          <p className="text-sm font-black text-zinc-800 dark:text-white font-mono tracking-tight truncate">
            {fmtMillones(op.monto)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Indicadores extra */}
          {garantiasActivas > 0 && (
            <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded-md">
              <ShieldCheck size={10} />
              <span className="text-[9px] font-bold">{garantiasActivas}</span>
            </div>
          )}
          {hayPagoVencido && (
            <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 text-rose-500 px-1.5 py-0.5 rounded-md">
              <AlertTriangle size={10} />
              <span className="text-[9px] font-bold">Cobro</span>
            </div>
          )}
          <CountdownBadge fechaCierre={new Date(op.fechaCierre)} />
        </div>
      </div>
    </div>
  );
}

// ─── RADAR TABLE ROW ──────────────────────────────────────────────────────────
function RadarRow({ op, onClick }: { op: Oportunidad; onClick: () => void }) {
  const dias = diasHasta(op.fechaCierre);
  return (
    <tr
      onClick={onClick}
      className="hover:bg-violet-50/50 dark:hover:bg-violet-900/10 cursor-pointer transition-colors group"
    >
      <td className="px-5 py-3.5">
        <span className="font-mono text-xs font-black text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-2 py-1 rounded border border-violet-100 dark:border-violet-900/50">
          {op.id}
        </span>
      </td>
      <td className="px-5 py-3.5">
        <p className="font-bold text-sm text-zinc-900 dark:text-white truncate max-w-xs group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
          {op.objeto}
        </p>
        <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5 truncate max-w-xs">
          <Map size={10} className="text-zinc-400 shrink-0" />
          {op.organismo}
        </p>
      </td>
      <td className="px-5 py-3.5">
        <span className="text-[10px] font-black px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
          {op.tipo}
        </span>
      </td>
      <td className="px-5 py-3.5 font-black font-mono text-zinc-800 dark:text-zinc-200 text-sm tracking-tight whitespace-nowrap">
        {fmtMillones(op.monto)}
      </td>
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Clock size={12} className="text-zinc-400 shrink-0" />
          <span
            className={`font-mono text-xs font-bold ${
              dias <= 1
                ? "text-rose-500"
                : dias <= 3
                ? "text-amber-500"
                : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            {dias < 0 ? "Cerrada" : `${dias}d`}
          </span>
        </div>
        <p className="text-[10px] text-zinc-400 mt-0.5 font-mono">
          {new Date(op.fechaCierre).toLocaleDateString("es-CL")}
        </p>
      </td>
      <td className="px-5 py-3.5">
        <div className="w-20">
          <div className="h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden mb-1">
            <div
              className={`h-full rounded-full ${
                op.matchScore >= 90 ? "bg-emerald-500" : "bg-violet-500"
              }`}
              style={{ width: `${op.matchScore}%` }}
            />
          </div>
          <span
            className={`text-[10px] font-black ${
              op.matchScore >= 90
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-zinc-500"
            }`}
          >
            {op.matchScore}% Match
          </span>
        </div>
      </td>
      <td className="px-5 py-3.5 text-right">
        <span className="px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold text-[10px] uppercase tracking-wider border border-zinc-200 dark:border-zinc-700">
          {op.etapaLocal}
        </span>
      </td>
    </tr>
  );
}

// ─── PAGE PRINCIPAL ───────────────────────────────────────────────────────────
export default function LicitacionesEstudiosPage() {
  const { user, sesion, isAnonymous } = useAuth();
  const { oportunidades, setOportunidades, filtros, setFiltros, updateEtapa } =
    useLicitacionesStore();

  type ViewMode = "kanban" | "radar" | "documentos" | "cobranza";
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  type LayoutMode = "kanban" | "lista";
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("lista");
  const [etapasColapsadas, setEtapasColapsadas] = useState<Set<EtapaLicitacion>>(new Set(["Perdidas"]));
  const [selectedOp, setSelectedOp] = useState<Oportunidad | null>(null);
  const [documentosEmpresa, setDocumentosEmpresa] = useState<any[]>([]);
  const [isPending, startTransition] = useTransition();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  // ── Carga inicial ──
  useEffect(() => {
    async function load() {
      setIsLoading(true);
      // getLicitaciones ahora exige sesión — auditoría 2026-09-16, antes era
      // de lectura completamente abierta sin login.
      if (!user) {
        setIsLoading(false);
        return;
      }
      const idToken = await user.getIdToken();
      const res = await getLicitaciones(idToken);
      const resPrivado = await getSeguimientos(idToken);
      
      if (res.success && res.data.length > 0) {
        let merged = res.data;
        if (resPrivado.success && resPrivado.data) {
          merged = res.data.map((op) => ({
            ...op,
            ...resPrivado.data[op.id] // Sobrescribe con datos privados (etapaLocal, tareas, etc.)
          }));
        }
        setOportunidades(merged);
      }

      if (sesion?.organizationId && !isAnonymous) {
        try {
          const docs = await organizacionRepository.listDocumentos(
            sesion.organizationId
          );
          const mappedDocs = docs.map((d: any) => {
            const dias = diasHasta(d.fechaVencimiento);
            const estado =
              dias < 0 ? "rojo" : dias <= 30 ? "amarillo" : "verde";
            const desc =
              dias < 0
                ? "Vencido"
                : dias <= 30
                ? `Vence en ${dias} días`
                : "Al día";
            return { id: d.id, nombre: d.nombre, req: true, vigencia: d.fechaVencimiento, estado, desc };
          });
          setDocumentosEmpresa(mappedDocs);
        } catch (e) {
          console.error("Error cargando documentos", e);
        }
      }
      setIsLoading(false);
    }
    load();
  }, [setOportunidades, sesion?.organizationId, isAnonymous, user]);

  // ── Sincronizar MP ──
  const handleSyncAPI = async () => {
    if (!user) return;
    setIsSyncing(true);
    // La organización se resuelve del token verificado en el servidor, no de
    // un parámetro del cliente (auditoría 2026-09-16).
    const idToken = await user.getIdToken();
    const res = await sincronizarMercadoPublico(idToken);
    if (res.success) {
      const current = await getLicitaciones(idToken);
      const currentPrivado = await getSeguimientos(idToken);
      if (current.success) {
        let merged = current.data;
        if (currentPrivado.success && currentPrivado.data) {
          merged = current.data.map((op) => ({
            ...op,
            ...currentPrivado.data[op.id]
          }));
        }
        setOportunidades(merged);
      }
    } else {
      console.error("Error de sincronización:", res.error);
    }
    setIsSyncing(false);
  };


  // ── Adjudicar E2E ──
  const handlePasarEjecucion = () => {
    if (!selectedOp || !user) return;
    startTransition(async () => {
      const idToken = await user.getIdToken();
      const res = await pasarAEjecucionE2E({
        idToken,
        licitacionId: selectedOp.id,
        objeto: selectedOp.objeto,
        monto: selectedOp.monto,
      });
      if (res.success) {
        updateEtapa(selectedOp.id, "Adjudicadas");
        setSelectedOp(null);
      } else if (res.error) {
        console.error("Error al pasar a ejecución:", res.error);
      }
    });
  };

  // ── Filtrado ──
  const opsFiltradas = useMemo(() => {
    const q = filtros.buscar.toLowerCase();
    return oportunidades.filter((op) => {
      const matchQ =
        !q ||
        op.objeto.toLowerCase().includes(q) ||
        op.organismo.toLowerCase().includes(q) ||
        op.id.toLowerCase().includes(q);
      const matchTipo =
        !filtros.tipo || filtros.tipo === "todos" || op.tipo === filtros.tipo;
      const matchRegion =
        !filtros.region ||
        filtros.region === "todas" ||
        op.region?.includes(filtros.region);
      const matchScore = !filtros.scoreMin || op.matchScore >= filtros.scoreMin;
      const matchUrgentes =
        !filtros.urgentesOnly || diasHasta(op.fechaCierre) <= 3;
      return matchQ && matchTipo && matchRegion && matchScore && matchUrgentes;
    });
  }, [oportunidades, filtros]);

  // ── KPIs ──
  const enEstudio = oportunidades.filter((o) =>
    ["En Estudio Técnico", "Aprobadas / Costeadas", "Cargadas / Enviadas"].includes(
      o.etapaLocal
    )
  ).length;
  const montoEnPipeline = oportunidades
    .filter((o) =>
      ["En Estudio Técnico", "Aprobadas / Costeadas", "Cargadas / Enviadas"].includes(
        o.etapaLocal
      )
    )
    .reduce((s, o) => s + o.monto, 0);
  const adjudicadas = oportunidades.filter(
    (o) => o.etapaLocal === "Adjudicadas"
  ).length;
  const enviadas = oportunidades.filter(
    (o) => o.etapaLocal === "Cargadas / Enviadas"
  ).length;
  const tasaAdj =
    enviadas > 0 ? Math.round((adjudicadas / (adjudicadas + enviadas)) * 100) : 0;
  const garantiasComprometidas = oportunidades
    .flatMap((o) => o.garantias || [])
    .filter((g) => ["emitida", "presentada"].includes(g.estado))
    .reduce((s, g) => s + g.monto, 0);
  const enCobranza = oportunidades
    .flatMap((o) => o.pagos || [])
    .filter((p) => p.estado !== "pagada")
    .reduce((s, p) => s + p.monto, 0);
  const pagosVencidos = oportunidades
    .flatMap((o) => o.pagos || [])
    .filter((p) => p.estado === "vencida").length;

  const hasDocumentosVencidos = documentosEmpresa.some(
    (d) => d.req && (d.estado === "rojo" || d.estado === "amarillo")
  );

  const urgentes = oportunidades.filter(
    (o) =>
      diasHasta(o.fechaCierre) <= 3 &&
      diasHasta(o.fechaCierre) >= 0 &&
      !["Adjudicadas", "Perdidas"].includes(o.etapaLocal)
  ).length;

  // ── View tabs config ──
  const viewTabs: { id: ViewMode; icon: React.ElementType; label: string; badge?: string | number }[] = [
    { id: "kanban", icon: KanbanSquare, label: "Pipeline" },
    { id: "radar", icon: Radar, label: "Radar IA", badge: "Pro" },
    {
      id: "documentos",
      icon: FileSignature,
      label: "Administrativa",
      badge: hasDocumentosVencidos ? "!" : undefined,
    },
    {
      id: "cobranza",
      icon: CreditCard,
      label: "Cobranza 30d",
      badge: pagosVencidos > 0 ? pagosVencidos : undefined,
    },
  ];

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-600 mb-2">
            <Layers size={16} />
            <span className="text-[11px] font-black uppercase tracking-[0.2em]">
              Departamento de Estudios
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-zinc-900 dark:text-white tracking-tight font-sora">
            Ingeniería &{" "}
            <span className="text-zinc-400">Licitaciones</span>
          </h1>
          {urgentes > 0 && (
            <div className="flex items-center gap-2 mt-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 px-3 py-1.5 rounded-full w-fit">
              <AlertOctagon size={13} className="animate-pulse" />
              <span className="text-xs font-black">
                {urgentes} licitación{urgentes > 1 ? "es" : ""} cierra{urgentes > 1 ? "n" : ""} en ≤3 días
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncAPI}
            disabled={isSyncing}
            className="flex items-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold px-4 py-2.5 rounded-xl text-sm shadow-sm hover:border-violet-400 hover:text-violet-600 transition-all disabled:opacity-50"
          >
            <RefreshCw size={15} className={isSyncing ? "animate-spin" : ""} />
            {isSyncing ? "Sincronizando..." : "Radar MercadoPúblico"}
          </button>
          <button className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-sm transition-all">
            <Plus size={15} /> Nueva Manual
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard
          title="En Estudio"
          value={enEstudio}
          sub="Requieren atención técnica"
          icon={Target}
          colorClass="bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-900/50"
        />
        <KpiCard
          title="Monto Pipeline"
          value={fmtMillones(montoEnPipeline)}
          sub="Proyección bruta estimada"
          icon={TrendingUp}
          colorClass="bg-violet-50 text-violet-600 border-violet-200 dark:bg-violet-900/20 dark:text-violet-400 dark:border-violet-900/50"
        />
        <KpiCard
          title="Garantías Activas"
          value={fmtMillones(garantiasComprometidas)}
          sub="Capital inmovilizado (Seriedad)"
          icon={ShieldCheck}
          colorClass="bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/50"
        />
        <KpiCard
          title="Adjudicaciones"
          value={adjudicadas}
          sub="Transaccionados a ejecución"
          icon={Award}
          colorClass="bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/50"
        />
        <KpiCard
          title="Tasa de Éxito"
          value={`${tasaAdj}%`}
          sub={`${adjudicadas} ganadas / ${adjudicadas + enviadas} enviadas`}
          icon={BarChart2}
          colorClass="bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-400 dark:border-indigo-900/50"
        />
        <KpiCard
          title="En Cobranza"
          value={fmtMillones(enCobranza)}
          sub={
            pagosVencidos > 0
              ? `⚠ ${pagosVencidos} vencido(s) — Ley 21.634`
              : "Facturas pendientes de pago"
          }
          icon={CreditCard}
          colorClass={
            pagosVencidos > 0
              ? "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-900/50"
              : "bg-zinc-50 text-zinc-600 border-zinc-200 dark:bg-zinc-900/20 dark:text-zinc-400 dark:border-zinc-800"
          }
        />
      </div>

      {/* ── BARRA DE NAVEGACIÓN Y BÚSQUEDA ── */}
      <div className="bg-white/80 dark:bg-[#0A0A0A]/80 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-sm">
        {/* View tabs */}
        <div className="flex gap-1 w-full md:w-auto overflow-x-auto custom-scrollbar">
          {viewTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 shrink-0 relative ${
                viewMode === tab.id
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-md"
                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
              {tab.badge && (
                <span
                  className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ml-0.5 ${
                    tab.badge === "Pro"
                      ? "bg-violet-500 text-white"
                      : tab.badge === "!"
                      ? "bg-rose-500 text-white animate-pulse"
                      : "bg-rose-500 text-white"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search + filtros */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Buscar ID, organismo, objeto..."
              value={filtros.buscar}
              onChange={(e) => setFiltros({ buscar: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50 dark:bg-[#111] border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50 font-medium transition-all"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-sm font-bold transition-all ${
              showFilters
                ? "bg-violet-600 text-white border-violet-600"
                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-violet-400"
            }`}
          >
            <Filter size={15} />
            Filtros
          </button>
        </div>
      </div>

      {/* ── FILTROS EXPANDIBLES ── */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase mb-1.5 block">
                  Tipo
                </label>
                <select
                  value={filtros.tipo}
                  onChange={(e) => setFiltros({ tipo: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs font-bold focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                >
                  <option value="todos">Todos</option>
                  <option value="L1">L1 (≤100 UTM)</option>
                  <option value="LE">LE (100-1000 UTM)</option>
                  <option value="LP">LP (1000-5000 UTM)</option>
                  <option value="LR">LR (&gt;5000 UTM)</option>
                  <option value="Compra Ágil">Compra Ágil</option>
                  <option value="Convenio Marco">Convenio Marco</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase mb-1.5 block">
                  Región
                </label>
                <select
                  value={filtros.region}
                  onChange={(e) => setFiltros({ region: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs font-bold focus:outline-none"
                >
                  <option value="todas">Todas</option>
                  <option value="Metropolitana">RM</option>
                  <option value="Valparaíso">Valparaíso</option>
                  <option value="Biobío">Biobío</option>
                  <option value="Araucanía">Araucanía</option>
                  <option value="O'Higgins">O'Higgins</option>
                  <option value="Maule">Maule</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase mb-1.5 flex justify-between">
                  <span>Score Mínimo</span>
                  <span className="text-violet-600">{filtros.scoreMin}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={filtros.scoreMin}
                  onChange={(e) =>
                    setFiltros({ scoreMin: Number(e.target.value) })
                  }
                  className="w-full accent-violet-600 cursor-pointer mt-2"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filtros.urgentesOnly}
                    onChange={(e) =>
                      setFiltros({ urgentesOnly: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-zinc-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                    Solo urgentes (≤3d)
                  </span>
                </label>
              </div>
              <div className="flex items-end">
                <button
                  onClick={() =>
                    setFiltros({
                      buscar: "",
                      region: "todas",
                      tipo: "todos",
                      scoreMin: 0,
                      urgentesOnly: false,
                    })
                  }
                  className="w-full py-2 text-sm font-bold text-zinc-500 hover:text-zinc-700 border border-zinc-200 dark:border-zinc-800 rounded-xl transition-colors"
                >
                  Limpiar filtros
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════════
          VISTA 1: PIPELINE
         ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "kanban" && (
        <div className="flex-1 flex flex-col gap-3">

          {/* Sub-toggle Layout */}
          <div className="flex items-center gap-1 self-end bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-1 shadow-sm">
            <button
              onClick={() => setLayoutMode("lista")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                layoutMode === "lista"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-black shadow"
                  : "text-zinc-500 hover:text-zinc-700"
              }`}
            >
              <List size={13} /> Lista
            </button>
            <button
              onClick={() => setLayoutMode("kanban")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                layoutMode === "kanban"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-black shadow"
                  : "text-zinc-500 hover:text-zinc-700"
              }`}
            >
              <KanbanSquare size={13} /> Kanban
            </button>
          </div>

          {/* ── LISTA AGRUPADA POR ETAPA ── */}
          {layoutMode === "lista" && (
            <div className="flex flex-col gap-3">
              {ETAPAS.map((etapa) => {
                const ops = opsFiltradas.filter((o) => o.etapaLocal === etapa);
                const config = ETAPA_CONFIG[etapa];
                const montoEtapa = ops.reduce((s, o) => s + o.monto, 0);
                const colapsada = etapasColapsadas.has(etapa);
                const toggleColapso = () =>
                  setEtapasColapsadas((prev) => {
                    const next = new Set(prev);
                    next.has(etapa) ? next.delete(etapa) : next.add(etapa);
                    return next;
                  });

                return (
                  <div
                    key={etapa}
                    className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm"
                  >
                    {/* Header grupo */}
                    <button
                      onClick={toggleColapso}
                      className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-2.5 rounded-full ${config.dot}`} />
                        <span className={`font-black text-[11px] uppercase tracking-[0.15em] ${config.color}`}>
                          {etapa}
                        </span>
                        <span className="text-[10px] font-black bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2 py-0.5 rounded-full">
                          {ops.length}
                        </span>
                        {montoEtapa > 0 && (
                          <span className="text-[10px] font-mono text-zinc-400 hidden md:block">
                            {fmtMillones(montoEtapa)} en pipeline
                          </span>
                        )}
                      </div>
                      <ChevronRight
                        size={15}
                        className={`text-zinc-400 transition-transform duration-200 ${
                          colapsada ? "" : "rotate-90"
                        }`}
                      />
                    </button>

                    {/* Filas de oportunidades */}
                    <AnimatePresence initial={false}>
                      {!colapsada && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: "easeInOut" }}
                          className="overflow-hidden"
                        >
                          {ops.length === 0 ? (
                            <div className="flex items-center gap-3 px-5 py-4 border-t border-zinc-100 dark:border-zinc-800/60">
                              <div className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                                <Target size={13} className="text-zinc-300 dark:text-zinc-700" />
                              </div>
                              <p className="text-xs text-zinc-400 font-medium">
                                Sin oportunidades en esta etapa — arrastra desde otra columna o sincroniza el Radar
                              </p>
                            </div>
                          ) : (
                            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 border-t border-zinc-100 dark:border-zinc-800/60">
                              {ops.map((op) => {
                                const dias = diasHasta(op.fechaCierre);
                                const totalTareas = op.tareas?.length || 0;
                                const tareasOk = op.tareas?.filter((t) => t.completada).length || 0;
                                const progreso = totalTareas > 0 ? Math.round((tareasOk / totalTareas) * 100) : -1;
                                const garantiasActivas = op.garantias?.filter((g) =>
                                  ["emitida", "presentada"].includes(g.estado)
                                ).length || 0;
                                const hayPagoVencido = op.pagos?.some((p) => p.estado === "vencida");

                                return (
                                  <div
                                    key={op.id}
                                    className="flex items-start gap-4 px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-900/30 transition-colors cursor-pointer group"
                                    onClick={() => setSelectedOp(op)}
                                  >
                                    {/* Score pill */}
                                    <div className="shrink-0 flex flex-col items-center gap-1 pt-0.5">
                                      <div
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-[11px] font-black border ${
                                          op.matchScore >= 90
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/40"
                                            : op.matchScore >= 75
                                            ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900/40"
                                            : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800"
                                        }`}
                                      >
                                        {op.matchScore}%
                                      </div>
                                    </div>

                                    {/* Info principal */}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start gap-2 flex-wrap mb-1">
                                        <span className="font-mono text-[10px] font-black text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-1.5 py-0.5 rounded border border-violet-100 dark:border-violet-900/40 shrink-0">
                                          {op.id}
                                        </span>
                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 shrink-0">
                                          {op.tipo}
                                        </span>
                                        {hayPagoVencido && (
                                          <span className="text-[9px] font-black bg-rose-500 text-white px-1.5 py-0.5 rounded-full shrink-0">
                                            ⚠ Cobro
                                          </span>
                                        )}
                                        {op.redFlags && op.redFlags.length > 0 && (
                                          <span className="text-[9px] font-black bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 px-1.5 py-0.5 rounded-full shrink-0">
                                            {op.redFlags.length} alerta{op.redFlags.length > 1 ? "s" : ""}
                                          </span>
                                        )}
                                      </div>

                                      <h4 className="font-bold text-sm text-zinc-900 dark:text-white leading-snug mb-1 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                                        {op.objeto}
                                      </h4>

                                      <div className="flex items-center gap-1 text-[11px] text-zinc-500 mb-2">
                                        <Building2 size={11} className="text-zinc-400 shrink-0" />
                                        <span className="truncate">{op.organismo}</span>
                                        {op.region && (
                                          <>
                                            <span className="text-zinc-300 dark:text-zinc-700">·</span>
                                            <Map size={10} className="text-zinc-400 shrink-0" />
                                            <span>{op.region}</span>
                                          </>
                                        )}
                                      </div>

                                      {/* Barra de progreso tareas */}
                                      {progreso >= 0 && (
                                        <div className="flex items-center gap-2">
                                          <div className="h-1 flex-1 max-w-[120px] bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                                            <div
                                              className={`h-full rounded-full ${
                                                progreso >= 80 ? "bg-emerald-500" : progreso >= 40 ? "bg-blue-500" : "bg-amber-500"
                                              }`}
                                              style={{ width: `${progreso}%` }}
                                            />
                                          </div>
                                          <span className="text-[10px] text-zinc-400 font-mono">
                                            {tareasOk}/{totalTareas} tareas
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Col: Monto */}
                                    <div className="shrink-0 text-right hidden sm:block">
                                      <p className="text-[9px] text-zinc-400 uppercase font-bold mb-0.5">Presupuesto</p>
                                      <p className="font-black font-mono text-sm text-zinc-900 dark:text-white">
                                        {fmtMillones(op.monto)}
                                      </p>
                                    </div>

                                    {/* Col: Cierre */}
                                    <div className="shrink-0 text-right hidden md:block">
                                      <p className="text-[9px] text-zinc-400 uppercase font-bold mb-0.5">Cierre</p>
                                      <CountdownBadge fechaCierre={new Date(op.fechaCierre)} />
                                      <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                        {new Date(op.fechaCierre).toLocaleDateString("es-CL", { day: "2-digit", month: "short" })}
                                      </p>
                                    </div>

                                    {/* Col: Garantías */}
                                    {garantiasActivas > 0 && (
                                      <div className="shrink-0 hidden lg:flex flex-col items-center gap-1">
                                        <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 px-2 py-1 rounded-lg">
                                          <ShieldCheck size={11} />
                                          <span className="text-[10px] font-bold">{garantiasActivas} gar.</span>
                                        </div>
                                      </div>
                                    )}

                                    {/* Col: Cambiar etapa */}
                                    <div
                                      className="shrink-0 hidden xl:block"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <select
                                        value={op.etapaLocal}
                                        onChange={(e) => updateEtapa(op.id, e.target.value as EtapaLicitacion)}
                                        className="text-[10px] font-bold bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-500/40 cursor-pointer hover:border-violet-400 transition-colors"
                                      >
                                        {ETAPAS.map((e) => (
                                          <option key={e} value={e}>{e}</option>
                                        ))}
                                      </select>
                                    </div>

                                    {/* Flecha abrir copiloto */}
                                    <div className="shrink-0 flex items-center">
                                      <ArrowRight size={15} className="text-zinc-300 dark:text-zinc-700 group-hover:text-violet-500 transition-colors" />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── KANBAN CLÁSICO ── */}
          {layoutMode === "kanban" && (
            <div className="overflow-x-auto pb-6 custom-scrollbar">
          <DragDropContext
            onDragEnd={(res) =>
              res.destination &&
              updateEtapa(
                res.draggableId,
                res.destination.droppableId as EtapaLicitacion
              )
            }
          >
            <div className="flex gap-4 min-h-[620px] items-start px-1 pt-1">
              {ETAPAS.map((etapa) => {
                const ops = opsFiltradas.filter(
                  (o) => o.etapaLocal === etapa
                );
                const config = ETAPA_CONFIG[etapa];
                const montoEtapa = ops.reduce((s, o) => s + o.monto, 0);

                return (
                  <div
                    key={etapa}
                    className="w-[340px] shrink-0 bg-white/40 dark:bg-[#0A0A0A]/40 backdrop-blur-xl border border-zinc-200/80 dark:border-zinc-800/80 rounded-[22px] flex flex-col max-h-[76vh] shadow-sm"
                  >
                    {/* Header columna */}
                    <div className="p-4 flex flex-col border-b border-zinc-100/50 dark:border-zinc-800/50">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${config.dot}`} />
                          <h3
                            className={`font-black text-[11px] uppercase tracking-widest ${config.color}`}
                          >
                            {etapa}
                          </h3>
                        </div>
                        <span className="text-[10px] font-black bg-zinc-900 dark:bg-zinc-100 text-white dark:text-black px-2 py-0.5 rounded-full">
                          {ops.length}
                        </span>
                      </div>
                      {montoEtapa > 0 && (
                        <p className="text-[10px] text-zinc-400 font-mono mt-1 ml-4">
                          {fmtMillones(montoEtapa)} en esta etapa
                        </p>
                      )}
                    </div>

                    <Droppable droppableId={etapa}>
                      {(provided, snap) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`flex-1 p-3 overflow-y-auto space-y-3 custom-scrollbar transition-colors rounded-b-[22px] ${
                            snap.isDraggingOver
                              ? config.bgDrop + " ring-1 ring-inset ring-violet-300/30"
                              : ""
                          }`}
                        >
                          {ops.length === 0 && !snap.isDraggingOver && (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                              <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center mb-3">
                                <Target size={18} className="text-zinc-300 dark:text-zinc-700" />
                              </div>
                              <p className="text-xs font-bold text-zinc-400">
                                Sin oportunidades
                              </p>
                              <p className="text-[10px] text-zinc-300 dark:text-zinc-700 mt-1">
                                Arrastra o sincroniza el radar
                              </p>
                            </div>
                          )}
                          {ops.map((op, idx) => (
                            <Draggable
                              key={op.id}
                              draggableId={op.id}
                              index={idx}
                            >
                              {(prov, isDrag) => (
                                <div
                                  ref={prov.innerRef}
                                  {...prov.draggableProps}
                                  {...prov.dragHandleProps}
                                  style={
                                    prov.draggableProps
                                      .style as React.CSSProperties
                                  }
                                >
                                  <KanbanCard
                                    op={op}
                                    onClick={() => setSelectedOp(op)}
                                    isDragging={isDrag.isDragging}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                );
              })}
            </div>
          </DragDropContext>
            </div>
          )}

        </div>
      )}


      {/* ══════════════════════════════════════════════════════════════════════
          VISTA 2: RADAR IA (TABLA)
         ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "radar" && (
        <div className="bg-white/80 dark:bg-[#0A0A0A]/80 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          {/* Toolbar radar */}
          <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center gap-3 bg-zinc-50/50 dark:bg-zinc-900/30">
            <div className="flex gap-2 overflow-x-auto custom-scrollbar">
              {["MOP", "MINVU", "SERVIU", "Municipalidades", "> 100M", "> 500M"].map(
                (tag) => (
                  <button
                    key={tag}
                    className="px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 transition-colors"
                  >
                    {tag}
                  </button>
                )
              )}
            </div>
            <div className="ml-auto text-xs text-zinc-400 font-mono shrink-0">
              {opsFiltradas.length} resultados
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-zinc-50/80 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  {["ID Licitación", "Proyecto y Organismo", "Tipo", "Presupuesto", "Días / Cierre", "Match IA", "Status"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-5 py-3.5 font-black text-[10px] uppercase tracking-[0.15em] text-zinc-500"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {opsFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center text-sm text-zinc-400">
                      Sin resultados. Ajusta los filtros o sincroniza con Mercado Público.
                    </td>
                  </tr>
                ) : (
                  opsFiltradas.map((op) => (
                    <RadarRow
                      key={op.id}
                      op={op}
                      onClick={() => setSelectedOp(op)}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          VISTA 3: CARPETA ADMINISTRATIVA
         ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "documentos" && (
        <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 md:p-8 max-w-4xl">
          <div className="mb-8 flex justify-between items-end">
            <div>
              <h2 className="text-xl font-black text-zinc-900 dark:text-white flex items-center gap-2 mb-1">
                <FileSignature className="text-violet-500" size={20} />
                Carpeta Administrativa Legal
              </h2>
              <p className="text-sm text-zinc-500">
                Documentación de empresa obligatoria para no quedar fuera de bases.
              </p>
            </div>
            <button className="bg-zinc-900 hover:bg-black dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-colors">
              <Upload size={15} /> Subir Documento
            </button>
          </div>

          <div className="space-y-3">
            {documentosEmpresa.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl text-center">
                <FileText size={32} className="text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
                <p className="text-sm font-bold text-zinc-500">
                  Sin documentos registrados
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Sube tus documentos legales para habilitar el módulo de admisibilidad
                </p>
              </div>
            ) : (
              documentosEmpresa.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col md:flex-row md:items-center justify-between p-4 border border-zinc-200 dark:border-zinc-800 rounded-xl hover:border-violet-300 transition-colors bg-zinc-50/50 dark:bg-zinc-900/20"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-2 rounded-lg ${
                        doc.estado === "verde"
                          ? "bg-emerald-100 text-emerald-600"
                          : doc.estado === "amarillo"
                          ? "bg-amber-100 text-amber-600"
                          : "bg-rose-100 text-rose-600"
                      }`}
                    >
                      {doc.estado === "verde" ? (
                        <CheckCircle size={18} />
                      ) : doc.estado === "amarillo" ? (
                        <AlertTriangle size={18} />
                      ) : (
                        <ShieldAlert size={18} />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-2">
                        {doc.nombre}
                        {doc.req && (
                          <span className="text-[9px] bg-zinc-200 dark:bg-zinc-800 px-1.5 py-0.5 rounded uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                            Requisito Base
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-zinc-500 mt-1 font-mono">
                        Vence: {doc.vigencia} •{" "}
                        <span
                          className={`font-bold ${
                            doc.estado === "amarillo" ? "text-amber-600" : ""
                          }`}
                        >
                          {doc.desc}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 md:mt-0 flex gap-2">
                    <button className="text-xs font-bold text-violet-600 bg-violet-50 hover:bg-violet-100 dark:bg-violet-900/20 dark:hover:bg-violet-900/40 px-3 py-1.5 rounded-lg border border-violet-200/50 transition-colors">
                      Ver Archivo
                    </button>
                    {doc.estado !== "verde" && (
                      <button className="text-xs font-bold text-white bg-rose-500 hover:bg-rose-600 px-3 py-1.5 rounded-lg shadow-sm transition-colors">
                        Renovar
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          VISTA 4: COBRANZA 30 DÍAS (Ley 21.634)
         ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "cobranza" && (
        <div className="space-y-4 max-w-4xl">
          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 rounded-2xl p-5 flex items-start gap-4">
            <CreditCard size={20} className="text-blue-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-blue-700 dark:text-blue-400">
                Ley 21.634 — Tracker de Pago a 30 Días Corridos
              </p>
              <p className="text-sm text-blue-600 dark:text-blue-500 mt-1">
                El Estado debe pagar dentro de 30 días desde la recepción
                conforme. El incumplimiento genera intereses (tasa CMF) + 1 UF
                de comisión por factura vencida.
              </p>
            </div>
          </div>

          {/* Lista de licitaciones adjudicadas con tracker */}
          {oportunidades
            .filter((o) => o.etapaLocal === "Adjudicadas")
            .map((op) => {
              const pagosPendientes = (op.pagos || []).filter(
                (p) => p.estado !== "pagada"
              );
              const montoTotal = (op.pagos || []).reduce(
                (s, p) => s + p.monto,
                0
              );
              const hayVencido = (op.pagos || []).some(
                (p) => p.estado === "vencida"
              );

              return (
                <div
                  key={op.id}
                  onClick={() => setSelectedOp(op)}
                  className={`bg-white dark:bg-[#0A0A0A] border rounded-2xl p-5 cursor-pointer hover:shadow-xl transition-all ${
                    hayVencido
                      ? "border-rose-200 dark:border-rose-900/40"
                      : "border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-black text-violet-600 dark:text-violet-400">
                          {op.id}
                        </span>
                        {hayVencido && (
                          <span className="text-[10px] font-black bg-rose-500 text-white px-2 py-0.5 rounded-full animate-pulse">
                            ⚠ Pago Vencido
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-sm text-zinc-900 dark:text-white line-clamp-1">
                        {op.objeto}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">{op.organismo}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-zinc-400 uppercase font-bold">
                        Monto Contrato
                      </p>
                      <p className="font-black font-mono text-zinc-900 dark:text-white">
                        {fmtMillones(op.monto)}
                      </p>
                    </div>
                  </div>

                  {op.pagos && op.pagos.length > 0 ? (
                    <div className="flex gap-2 flex-wrap">
                      {op.pagos.map((p, i) => (
                        <span
                          key={i}
                          className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border ${
                            p.estado === "pagada"
                              ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/40"
                              : p.estado === "vencida"
                              ? "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/40"
                              : "bg-zinc-50 text-zinc-600 border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800"
                          }`}
                        >
                          Fact. {p.facturaNumero || `#${i + 1}`} —{" "}
                          {fmtMillones(p.monto)} —{" "}
                          {p.estado === "pagada"
                            ? "✓ Pagada"
                            : p.estado === "vencida"
                            ? "⚠ Vencida"
                            : "En plazo"}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400 italic">
                      Sin facturas registradas — Abre el Copiloto para registrar
                    </p>
                  )}
                </div>
              );
            })}

          {oportunidades.filter((o) => o.etapaLocal === "Adjudicadas")
            .length === 0 && (
            <div className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
              <CreditCard
                size={36}
                className="text-zinc-300 dark:text-zinc-700 mx-auto mb-4"
              />
              <p className="font-bold text-zinc-500">
                Sin contratos adjudicados aún
              </p>
              <p className="text-sm text-zinc-400 mt-1">
                Cuando adjudiques licitaciones, podrás hacer seguimiento del
                pago aquí
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── COPILOTO DRAWER ── */}
      <CopilotoDrawer
        isOpen={!!selectedOp}
        onClose={() => setSelectedOp(null)}
        oportunidad={selectedOp}
        onAdjudicar={handlePasarEjecucion}
      />
    </div>
  );
}
