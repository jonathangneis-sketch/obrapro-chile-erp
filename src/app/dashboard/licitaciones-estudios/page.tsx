"use client";
import { formatFechaConOpciones } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useState, useEffect, useMemo } from "react";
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
import { getAnalisisBases, getSeguimientos } from "@/app/actions/licitacionesSeguimiento";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radar,
  KanbanSquare,
  Search,
  TrendingUp,
  Target,
  Award,
  Clock,
  ShieldCheck,
  Zap,
  Map,
  FileText,
  Upload,
  AlertTriangle,
  ShieldAlert,
  CheckCircle,
  RefreshCw,
  FileSignature,
  CreditCard,
  Filter,
  BarChart2,
  TrendingDown,
  AlertOctagon,
  Building2,
  List,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import CopilotoDrawer from "@/components/licitaciones/CopilotoDrawer";
import { CountdownBadge } from "@/components/licitaciones/CountdownBadge";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EsqueletoPagina } from "@/components/ui/EsqueletoPagina";
import { formatCLPCompacto } from "@/lib/utils/formatoMoneda";
import { diasHastaFecha } from "@/lib/utils/fechaChile";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { tasaAdjudicacion } from "@/lib/domain/licitaciones/tasaAdjudicacion";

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
    color: "text-[var(--text-secondary)]",
    dot: "bg-[var(--border-strong)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)]",
  },
  "En Estudio Técnico": {
    color: "text-[var(--status-info)]",
    dot: "bg-[var(--status-info)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)]",
  },
  "Aprobadas / Costeadas": {
    color: "text-[var(--primary)]",
    dot: "bg-[var(--primary)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--primary)_30%,transparent)]",
  },
  "Cargadas / Enviadas": {
    color: "text-[var(--status-warning)]",
    dot: "bg-[var(--status-warning)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]",
  },
  Adjudicadas: {
    color: "text-[var(--status-success)]",
    dot: "bg-[var(--status-success)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)]",
  },
  Perdidas: {
    color: "text-[var(--status-error)]",
    dot: "bg-[color-mix(in_srgb,var(--status-error)_40%,transparent)]",
    bgDrop: "bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
  },
};

// ─── Utilities ────────────────────────────────────────────────────────────────
function diasHasta(fechaISO: string): number {
  // 999 = "sin fecha válida" (nunca urgente, nunca vencida).
  return diasHastaFecha(fechaISO) ?? 999;
}


// Compacto con formato chileno (coma decimal): "$1,2 M"; bajo 1 millón, pesos completos.
const fmtMillones = (n: number) => formatCLPCompacto(n);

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
      className="group relative flex flex-col justify-between overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 hover:border-[color-mix(in_srgb,var(--primary)_30%,transparent)] transition-colors duration-300 shadow-sm hover:shadow-md cursor-default"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] truncate">
          {title}
        </h3>
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-transform duration-300 group-hover:scale-110 ${colorClass}`}
        >
          <Icon size={14} strokeWidth={2} />
        </div>
      </div>
      <div className="relative z-10 flex flex-col min-w-0">
        <div className="text-2xl @2xl:text-3xl font-black text-[var(--text-primary)] font-mono tracking-tight truncate">
          {value}
        </div>
        {sub && (
          <p className="text-[11px] font-medium text-[var(--text-muted)] mt-1.5 truncate">
            {sub}
          </p>
        )}
        {trend && (
          <div
            className={`flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full w-fit ${
              trend.value >= 0
                ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]"
                : "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]"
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
  const totalTareas = op.tareas?.length || 0;
  const tareasOk = op.tareas?.filter((t) => t.completada).length || 0;
  const progreso =
    totalTareas > 0 ? Math.round((tareasOk / totalTareas) * 100) : 0;
  const garantiasActivas =
    op.garantias?.filter((g) => ["emitida", "presentada"].includes(g.estado))
      .length || 0;
  const hayPagoVencido = op.pagos?.some((p) => p.estado === "vencida");

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden bg-[var(--bg-surface)] border rounded-xl p-4 shadow-sm hover:shadow-md transition-transform cursor-pointer select-none ${
        isDragging
          ? "opacity-90 scale-[1.02] border-[var(--primary)] shadow-2xl ring-4 ring-[color-mix(in_srgb,var(--primary)_15%,transparent)] z-50"
          : "border-[var(--border-subtle)] hover:border-[color-mix(in_srgb,var(--primary)_30%,transparent)]"
      }`}
    >
      {/* Indicadores de borde (Strip) */}
      {op.matchScore >= 90 && (
        <div className="absolute top-0 left-0 w-1 h-full bg-[var(--status-success)] rounded-l-xl opacity-80" />
      )}
      {hayPagoVencido && (
        <div className="absolute top-0 right-0 w-1 h-full bg-[var(--status-error)] rounded-r-xl opacity-80" />
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-3 gap-2">
        <span
          title={op.id}
          className="min-w-0 text-[10px] font-black px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] font-mono truncate max-w-[120px]"
        >
          {op.id}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9.5px] uppercase tracking-widest font-black px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-muted)]">
            {op.tipo}
          </span>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 border ${
              op.matchScore >= 90
                ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                : "bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
            }`}
          >
            {op.matchScore >= 90 && <Zap size={10} />}
            {op.matchScore}%
          </span>
        </div>
      </div>

      {/* Título */}
      <h4 className="font-bold text-[13px] text-[var(--text-primary)] leading-snug mb-1 line-clamp-2 group-hover:text-[var(--primary)] transition-colors">
        {op.objeto}
      </h4>
      <p className="text-[11px] font-medium text-[var(--text-muted)] line-clamp-1 flex items-center gap-1 mb-3">
        <Building2 size={10} className="text-[var(--text-muted)] shrink-0" />
        {op.organismo}
      </p>

      {/* Progress bar de tareas */}
      {totalTareas > 0 && (
        <div className="mb-3">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[9.5px] text-[var(--text-muted)] font-bold uppercase tracking-[0.05em]">
              Tareas {tareasOk}/{totalTareas}
            </span>
            <span className="text-[9.5px] font-black text-[var(--text-muted)]">
              {progreso}%
            </span>
          </div>
          <div className="h-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] ${
                progreso >= 80
                  ? "bg-[var(--status-success)]"
                  : progreso >= 40
                    ? "bg-[var(--primary)]"
                    : "bg-[var(--text-secondary)]"
              }`}
              style={{ width: `${progreso}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex flex-wrap items-end justify-between pt-3 border-t border-[var(--border-subtle)] gap-2 mt-auto">
        <div className="min-w-0">
          <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold tracking-[0.15em] mb-0.5">
            Presupuesto
          </p>
          <p className="text-[13px] font-black text-[var(--text-primary)] font-mono tracking-tight truncate">
            {fmtMillones(op.monto)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {garantiasActivas > 0 && (
            <div className="flex items-center gap-1 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] text-[var(--status-warning)] px-1.5 py-0.5 rounded-md">
              <ShieldCheck size={10} />
              <span className="text-[9.5px] font-bold">{garantiasActivas}</span>
            </div>
          )}
          {hayPagoVencido && (
            <div className="flex items-center gap-1 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] px-1.5 py-0.5 rounded-md">
              <AlertTriangle size={10} />
              <span className="text-[9.5px] font-bold">Cobro</span>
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
      className="group hover:bg-[color-mix(in_srgb,var(--primary)_4%,transparent)] cursor-pointer transition-colors border-b border-[var(--border-subtle)] last:border-0"
    >
      <td className="px-5 py-4 align-top">
        <span className="font-mono text-[11px] font-black text-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] px-2 py-1 rounded border border-[color-mix(in_srgb,var(--primary)_20%,transparent)]">
          {op.id}
        </span>
      </td>
      <td className="px-5 py-4 align-top">
        <p className="font-bold text-sm text-[var(--text-primary)] max-w-[320px] line-clamp-2 group-hover:text-[var(--primary)] transition-colors leading-snug">
          {op.objeto}
        </p>
        <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-medium text-[var(--text-muted)] truncate max-w-[320px]">
          <Map size={11} className="text-[var(--text-muted)] shrink-0" />
          {op.organismo}
        </div>
      </td>
      <td className="px-5 py-4 align-top">
        <span className="text-[10px] font-black px-2 py-1 rounded-md bg-[var(--bg-base)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
          {op.tipo}
        </span>
      </td>
      <td className="px-5 py-4 align-top font-black font-mono text-[var(--text-primary)] text-sm tracking-tight whitespace-nowrap">
        {fmtMillones(op.monto)}
      </td>
      <td className="px-5 py-4 align-top">
        <div className="flex items-center gap-2 mb-1">
          <Clock size={12} className="text-[var(--text-muted)] shrink-0" />
          <span
            className={`font-mono text-xs font-bold ${
              dias <= 1
                ? "text-[var(--status-error)]"
                : dias <= 3
                  ? "text-[var(--status-warning)]"
                  : "text-[var(--text-secondary)]"
            }`}
          >
            {dias < 0 ? "Cerrada" : `${dias}d`}
          </span>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] font-mono">
          {formatFechaConOpciones(new Date(op.fechaCierre), {
            day: "2-digit",
            month: "short",
          })}
        </p>
      </td>
      <td className="px-5 py-4 align-top">
        <div className="w-24">
          <div className="h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden mb-1.5">
            <div
              className={`h-full rounded-full transition-[width] ${
                op.matchScore >= 90
                  ? "bg-[var(--status-success)]"
                  : "bg-[var(--primary)]"
              }`}
              style={{ width: `${op.matchScore}%` }}
            />
          </div>
          <span
            className={`text-[10px] font-black ${
              op.matchScore >= 90
                ? "text-[var(--status-success)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {op.matchScore}% Match
          </span>
        </div>
      </td>
      <td className="px-5 py-4 align-top text-right">
        <span className="px-2.5 py-1 rounded-md bg-[var(--bg-base)] text-[var(--text-secondary)] font-bold text-[10px] uppercase tracking-widest border border-[var(--border-subtle)]">
          {op.etapaLocal}
        </span>
      </td>
    </tr>
  );
}

// ─── PAGE PRINCIPAL ───────────────────────────────────────────────────────────
export default function LicitacionesEstudiosPage() {
  const { user, sesion, isAnonymous } = useAuth();
  const { oportunidades, setOportunidades, filtros, setFiltros, updateEtapa, updateOportunidad } =
    useLicitacionesStore();

  type ViewMode = "kanban" | "radar" | "documentos" | "cobranza";
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  type LayoutMode = "kanban" | "lista";
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("lista");
  const [etapasColapsadas, setEtapasColapsadas] = useState<
    Set<EtapaLicitacion>
  >(new Set(["Perdidas"]));
  const [selectedOp, setSelectedOp] = useState<Oportunidad | null>(null);
  const [documentosEmpresa, setDocumentosEmpresa] = useState<
    Array<{
      id: string;
      nombre: string;
      req: boolean;
      vigencia?: string;
      estado: "rojo" | "amarillo" | "verde";
      desc: string;
    }>
  >([]);
  const router = useRouter();
  const [adjudicando, setAdjudicando] = useState(false);
  const [confirmarAdjudicar, setConfirmarAdjudicar] = useState(false);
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
      try {
        const idToken = await user.getIdToken();
        const res = await getLicitaciones(idToken);
        const resPrivado = await getSeguimientos(idToken);
        const resAnalisis = await getAnalisisBases(idToken);

        if (!res.success) {
          toast.error(
            "No se pudieron cargar las licitaciones. Intenta nuevamente.",
          );
        } else if (res.data.length > 0) {
          let merged = res.data;
          if (resPrivado.success && resPrivado.data) {
            merged = res.data.map((op) => ({
              ...op,
              // Análisis de bases con IA de ESTA organización (SEC-04).
              ...(resAnalisis.data[op.id] as Partial<Oportunidad> | undefined),
              ...resPrivado.data[op.id], // Sobrescribe con datos privados (etapaLocal, tareas, etc.)
            }));
          } else if (resAnalisis.success) {
            merged = res.data.map((op) => ({
              ...op,
              ...(resAnalisis.data[op.id] as Partial<Oportunidad> | undefined),
            }));
          }
          setOportunidades(merged);
        }
      } catch (e) {
        console.error("Error cargando licitaciones", e);
        toast.error(
          "No se pudieron cargar las licitaciones. Revisa tu conexión.",
        );
        setIsLoading(false);
        return;
      }

      if (sesion?.organizationId && !isAnonymous) {
        try {
          const docs = await organizacionRepository.listDocumentos(
            sesion.organizationId,
          );
          const mappedDocs = docs.map((raw) => {
            const d = raw as Record<string, unknown>;
            const fechaVencimiento =
              typeof d.fechaVencimiento === "string"
                ? d.fechaVencimiento
                : undefined;
            const dias = diasHasta(fechaVencimiento ?? "");
            const estado: "rojo" | "amarillo" | "verde" =
              dias < 0 ? "rojo" : dias <= 30 ? "amarillo" : "verde";
            const desc =
              dias < 0
                ? "Vencido"
                : dias <= 30
                  ? `Vence en ${dias} días`
                  : "Al día";
            return {
              id: String(d.id ?? ""),
              nombre: String(d.nombre ?? ""),
              req: true,
              vigencia: fechaVencimiento,
              estado,
              desc,
            };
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
    try {
      // La organización se resuelve del token verificado en el servidor, no de
      // un parámetro del cliente (auditoría 2026-09-16).
      const idToken = await user.getIdToken();
      const res = await sincronizarMercadoPublico(idToken);
      if (res.success) {
        const current = await getLicitaciones(idToken);
        const currentPrivado = await getSeguimientos(idToken);
        const currentAnalisis = await getAnalisisBases(idToken);
        if (current.success) {
          let merged = current.data;
          if (currentPrivado.success && currentPrivado.data) {
            merged = current.data.map((op) => ({
              ...op,
              ...(currentAnalisis.data[op.id] as Partial<Oportunidad> | undefined),
              ...currentPrivado.data[op.id],
            }));
          } else if (currentAnalisis.success) {
            merged = current.data.map((op) => ({
              ...op,
              ...(currentAnalisis.data[op.id] as Partial<Oportunidad> | undefined),
            }));
          }
          setOportunidades(merged);
        }
        toast.success(
          `Sincronización lista: ${res.nuevas ?? 0} nueva(s), ${res.actualizadas ?? 0} actualizada(s).`,
        );
      } else {
        console.error("Error de sincronización:", res.error);
        toast.error(res.error || "No se pudo sincronizar con Mercado Público.");
      }
    } catch (e) {
      console.error("Error de sincronización:", e);
      toast.error(
        "No se pudo sincronizar con Mercado Público. Revisa tu conexión.",
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // ── Adjudicar E2E ──
  // Crea (o recupera) el proyecto de la licitación ganada, enlazado al cliente del CRM.
  // Es idempotente: si la licitación ya tenía proyecto, el servidor devuelve ese mismo.
  const handlePasarEjecucion = async () => {
    if (!selectedOp || !user) return;
    setAdjudicando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await pasarAEjecucionE2E({
        idToken,
        licitacionId: selectedOp.id,
        objeto: selectedOp.objeto,
        monto: selectedOp.monto,
        mandante: selectedOp.organismo,
      });
      if (res.success) {
        updateEtapa(selectedOp.id, "Adjudicadas");
        updateOportunidad(selectedOp.id, { proyectoRefId: res.proyectoId });
        setConfirmarAdjudicar(false);
        setSelectedOp(null);
        toast.success(
          res.yaExistia
            ? "Esta licitación ya tenía su proyecto."
            : "Licitación adjudicada: se creó el proyecto enlazado a su cliente del CRM.",
          {
            description: res.avisos.length > 0 ? res.avisos.join(" ") : undefined,
            action: {
              label: "Ver proyecto",
              onClick: () => {
                router.push(`/dashboard/proyectos/${res.proyectoId}/resumen`);
              },
            },
          },
        );
      } else {
        toast.error(
          res.error || "No se pudo crear el proyecto de la licitación.",
          res.upgrade
            ? { action: { label: "Ver planes", onClick: () => { router.push("/dashboard/billing"); } } }
            : undefined,
        );
      }
    } catch (e) {
      console.error("Error al pasar a ejecución:", e);
      toast.error(
        mensajeErrorUsuario(e, "No se pudo crear el proyecto de la licitación. Inténtalo nuevamente."),
      );
    } finally {
      setAdjudicando(false);
    }
  };

  // ── Filtrado ──
  const opsFiltradas = useMemo(() => {
    const q = filtros.buscar.toLowerCase();
    return oportunidades.filter((op) => {
      const matchQ =
        !q ||
        contieneTexto(op.objeto, q) ||
        contieneTexto(op.organismo, q) ||
        contieneTexto(op.id, q);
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
    [
      "En Estudio Técnico",
      "Aprobadas / Costeadas",
      "Cargadas / Enviadas",
    ].includes(o.etapaLocal),
  ).length;
  const montoEnPipeline = oportunidades
    .filter((o) =>
      [
        "En Estudio Técnico",
        "Aprobadas / Costeadas",
        "Cargadas / Enviadas",
      ].includes(o.etapaLocal),
    )
    .reduce((s, o) => s + o.monto, 0);
  const adjudicadas = oportunidades.filter(
    (o) => o.etapaLocal === "Adjudicadas",
  ).length;
  const perdidas = oportunidades.filter(
    (o) => o.etapaLocal === "Perdidas",
  ).length;
  // Solo cuentan las postulaciones con resultado (ganadas y perdidas): ver
  // `tasaAdjudicacion`. Las "Enviadas" siguen pendientes y no entran.
  const tasaAdj = tasaAdjudicacion(adjudicadas, perdidas);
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
    (d) => d.req && (d.estado === "rojo" || d.estado === "amarillo"),
  );

  const urgentes = oportunidades.filter(
    (o) =>
      diasHasta(o.fechaCierre) <= 3 &&
      diasHasta(o.fechaCierre) >= 0 &&
      !["Adjudicadas", "Perdidas"].includes(o.etapaLocal),
  ).length;

  // ── View tabs config ──
  const viewTabs: {
    id: ViewMode;
    icon: React.ElementType;
    label: string;
    badge?: string | number;
  }[] = [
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

  if (isLoading) return <EsqueletoPagina mensaje="Cargando licitaciones…" />;

  return (
    <div className="flex flex-col gap-6 p-4 @xl:p-6 @3xl:p-8 min-h-full bg-[var(--bg-base)]">
      {/* ── HEADER ── */}
      <EncabezadoPagina
        seccion="Inteligencia y mercado"
        icono={Radar}
        titulo="Estudios y licitaciones"
        className="!mb-0"
        acciones={
          <B2BButton
            variant="outline"
            icon={RefreshCw}
            onClick={handleSyncAPI}
            cargando={isSyncing}
          >
            {isSyncing ? "Sincronizando..." : "Radar MercadoPúblico"}
          </B2BButton>
        }
      >
        {urgentes > 0 && (
          <div className="flex items-center gap-2 mt-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] px-3 py-1.5 rounded-lg w-fit max-w-full">
            <AlertOctagon size={13} className="shrink-0 animate-pulse" />
            <span className="text-xs font-bold tracking-tight">
              {urgentes} licitación{urgentes > 1 ? "es" : ""} crítica
              {urgentes > 1 ? "s" : ""} (cierre ≤ 3 días)
            </span>
          </div>
        )}
      </EncabezadoPagina>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 @3xl:grid-cols-3 @min-[1500px]:grid-cols-6 gap-4">
        <KpiCard
          title="En Estudio"
          value={enEstudio}
          sub="Requieren atención técnica"
          icon={Target}
          colorClass="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]"
        />
        <KpiCard
          title="Monto Pipeline"
          value={fmtMillones(montoEnPipeline)}
          sub="Proyección bruta estimada"
          icon={TrendingUp}
          colorClass="bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] text-[var(--primary)] border-[color-mix(in_srgb,var(--primary)_30%,transparent)]"
        />
        <KpiCard
          title="Garantías Activas"
          value={fmtMillones(garantiasComprometidas)}
          sub="Capital inmovilizado (Seriedad)"
          icon={ShieldCheck}
          colorClass="bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]"
        />
        <KpiCard
          title="Adjudicaciones"
          value={adjudicadas}
          sub="Transaccionados a ejecución"
          icon={Award}
          colorClass="bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]"
        />
        <KpiCard
          title="Tasa de Éxito"
          value={tasaAdj === null ? "—" : `${tasaAdj}%`}
          sub={`${adjudicadas} ganadas / ${adjudicadas + perdidas} con resultado`}
          icon={BarChart2}
          colorClass="bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] text-[var(--primary)] border-[color-mix(in_srgb,var(--primary)_30%,transparent)]"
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
              ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]"
              : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
          }
        />
      </div>

      {/* ── BARRA DE NAVEGACIÓN Y BÚSQUEDA ── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-2.5 flex flex-col @5xl:flex-row items-center justify-between gap-3 shadow-sm">
        {/* View tabs */}
        <div className="flex gap-1 w-full min-w-0 @5xl:w-auto overflow-x-auto custom-scrollbar">
          {viewTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 shrink-0 whitespace-nowrap relative ${
                viewMode === tab.id
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-md"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
              {tab.badge && (
                <span
                  className={`text-[9.5px] font-black px-1.5 py-0.5 rounded ml-1 uppercase tracking-widest ${
                    tab.badge === "Pro"
                      ? "bg-[color-mix(in_srgb,var(--primary)_20%,transparent)] text-[var(--primary)]"
                      : tab.badge === "!"
                        ? "bg-[var(--status-error)] text-[var(--bg-surface)] animate-pulse"
                        : "bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search + filtros */}
        <div className="flex items-center gap-2 w-full @5xl:w-auto shrink-0">
          <div className="relative flex-1 min-w-0 @5xl:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              size={15}
            />
            <input aria-label="Buscar ID, organismo, objeto..."
              type="text"
              placeholder="Buscar ID, organismo, objeto..."
              value={filtros.buscar}
              onChange={(e) => setFiltros({ buscar: e.target.value })}
              className="w-full pl-9 pr-4 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl text-sm focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] font-medium transition-colors"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex shrink-0 items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-bold transition-colors ${
              showFilters
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-[var(--primary)]"
                : "bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Filter size={14} />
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
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-5 gap-3">
              <div>
                <label htmlFor="licitaciones-estudios-tipo" className="text-[10px] font-black text-[var(--text-muted)] uppercase mb-1.5 block">
                  Tipo
                </label>
                <select id="licitaciones-estudios-tipo"
                  value={filtros.tipo}
                  onChange={(e) => setFiltros({ tipo: e.target.value })}
                  className="w-full px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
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
                <label htmlFor="licitaciones-estudios-region" className="text-[10px] font-black text-[var(--text-muted)] uppercase mb-1.5 block">
                  Región
                </label>
                <select id="licitaciones-estudios-region"
                  value={filtros.region}
                  onChange={(e) => setFiltros({ region: e.target.value })}
                  className="w-full px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg text-xs font-bold focus:outline-none"
                >
                  <option value="todas">Todas</option>
                  <option value="Metropolitana">RM</option>
                  <option value="Valparaíso">Valparaíso</option>
                  <option value="Biobío">Biobío</option>
                  <option value="Araucanía">Araucanía</option>
                  <option value="O'Higgins">{"O'Higgins"}</option>
                  <option value="Maule">Maule</option>
                </select>
              </div>
              <div>
                <label htmlFor="licitaciones-estudios-score-minimo" className="text-[10px] font-black text-[var(--text-muted)] uppercase mb-1.5 flex justify-between">
                  <span>Score Mínimo</span>
                  <span className="text-[var(--primary)]">
                    {filtros.scoreMin}%
                  </span>
                </label>
                <input id="licitaciones-estudios-score-minimo"
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={filtros.scoreMin}
                  onChange={(e) =>
                    setFiltros({ scoreMin: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--primary)] cursor-pointer mt-2"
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
                    className="w-4 h-4 rounded border-[var(--border-default)] text-[var(--primary)] focus:ring-[var(--primary)]"
                  />
                  <span className="text-sm font-bold text-[var(--text-secondary)]">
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
                  className="w-full py-2 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-xl transition-colors"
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
          <div className="flex items-center gap-1 self-end bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-1 shadow-sm">
            <button
              onClick={() => setLayoutMode("lista")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                layoutMode === "lista"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              }`}
            >
              <List size={13} /> Lista
            </button>
            <button
              onClick={() => setLayoutMode("kanban")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                layoutMode === "kanban"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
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
                    if (next.has(etapa)) {
                      next.delete(etapa);
                    } else {
                      next.add(etapa);
                    }
                    return next;
                  });

                return (
                  <div
                    key={etapa}
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm"
                  >
                    {/* Header grupo */}
                    <button
                      onClick={toggleColapso}
                      className="w-full flex items-center justify-between gap-3 px-4 @md:px-5 py-3.5 hover:bg-[var(--bg-elevated)] transition-colors group"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                        <div
                          className={`w-2.5 h-2.5 shrink-0 rounded-full ${config.dot}`}
                        />
                        <span
                          className={`font-black text-[11px] uppercase tracking-[0.15em] ${config.color}`}
                        >
                          {etapa}
                        </span>
                        <span className="text-[10px] font-black bg-[var(--bg-base)] text-[var(--text-secondary)] px-2 py-0.5 rounded-full">
                          {ops.length}
                        </span>
                        {montoEtapa > 0 && (
                          <span className="text-[10px] font-mono text-[var(--text-muted)] hidden @2xl:block">
                            {fmtMillones(montoEtapa)} en pipeline
                          </span>
                        )}
                      </div>
                      <ChevronRight
                        size={15}
                        className={`shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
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
                            <div className="flex items-center gap-3 px-5 py-4 border-t border-[var(--border-subtle)]">
                              <div className="w-7 h-7 rounded-lg bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                                <Target
                                  size={13}
                                  className="text-[var(--text-muted)]"
                                />
                              </div>
                              <p className="text-xs text-[var(--text-muted)] font-medium">
                                Sin oportunidades en esta etapa — arrastra desde
                                otra columna o sincroniza el Radar
                              </p>
                            </div>
                          ) : (
                            <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                              {ops.map((op) => {
                                const totalTareas = op.tareas?.length || 0;
                                const tareasOk =
                                  op.tareas?.filter((t) => t.completada)
                                    .length || 0;
                                const progreso =
                                  totalTareas > 0
                                    ? Math.round((tareasOk / totalTareas) * 100)
                                    : -1;
                                const garantiasActivas =
                                  op.garantias?.filter((g) =>
                                    ["emitida", "presentada"].includes(
                                      g.estado,
                                    ),
                                  ).length || 0;
                                const hayPagoVencido = op.pagos?.some(
                                  (p) => p.estado === "vencida",
                                );

                                return (
                                  <div
                                    key={op.id}
                                    className="flex items-start gap-3 @md:gap-4 px-4 @md:px-5 py-4 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer group"
                                    onClick={() => setSelectedOp(op)}
                                  >
                                    {/* Score pill */}
                                    <div className="shrink-0 flex flex-col items-center gap-1 pt-0.5">
                                      <div
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-[11px] font-black border ${
                                          op.matchScore >= 90
                                            ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] "
                                            : op.matchScore >= 75
                                              ? "bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] "
                                              : "bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)] "
                                        }`}
                                      >
                                        {op.matchScore}%
                                      </div>
                                    </div>

                                    {/* Info principal */}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start gap-2 flex-wrap mb-1">
                                        <span className="font-mono text-[10px] font-black text-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] px-1.5 py-0.5 rounded border border-[color-mix(in_srgb,var(--primary)_30%,transparent)] max-w-full break-all">
                                          {op.id}
                                        </span>
                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
                                          {op.tipo}
                                        </span>
                                        {hayPagoVencido && (
                                          <span className="text-[9.5px] font-black bg-[var(--status-error)] text-[var(--bg-surface)] px-1.5 py-0.5 rounded-full shrink-0">
                                            ⚠ Cobro
                                          </span>
                                        )}
                                        {op.redFlags &&
                                          op.redFlags.length > 0 && (
                                            <span className="text-[9.5px] font-black bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] px-1.5 py-0.5 rounded-full shrink-0">
                                              {op.redFlags.length} alerta
                                              {op.redFlags.length > 1
                                                ? "s"
                                                : ""}
                                            </span>
                                          )}
                                      </div>

                                      <h4 className="break-words font-bold text-sm text-[var(--text-primary)] leading-snug mb-1 group-hover:text-[var(--primary)] transition-colors">
                                        {op.objeto}
                                      </h4>

                                      <div className="flex items-center gap-1 min-w-0 text-[11px] text-[var(--text-muted)] mb-2">
                                        <Building2
                                          size={11}
                                          className="text-[var(--text-muted)] shrink-0"
                                        />
                                        <span className="truncate">
                                          {op.organismo}
                                        </span>
                                        {op.region && (
                                          <>
                                            <span className="text-[var(--text-muted)]">
                                              ·
                                            </span>
                                            <Map
                                              size={10}
                                              className="text-[var(--text-muted)] shrink-0"
                                            />
                                            <span className="shrink-0">
                                              {op.region}
                                            </span>
                                          </>
                                        )}
                                      </div>

                                      {/* Barra de progreso tareas */}
                                      {progreso >= 0 && (
                                        <div className="flex items-center gap-2">
                                          <div className="h-1 flex-1 max-w-[120px] bg-[var(--border-subtle)] rounded-full overflow-hidden">
                                            <div
                                              className={`h-full rounded-full ${
                                                progreso >= 80
                                                  ? "bg-[var(--status-success)]"
                                                  : progreso >= 40
                                                    ? "bg-[var(--status-info)]"
                                                    : "bg-[var(--status-warning)]"
                                              }`}
                                              style={{ width: `${progreso}%` }}
                                            />
                                          </div>
                                          <span className="text-[10px] text-[var(--text-muted)] font-mono">
                                            {tareasOk}/{totalTareas} tareas
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Col: Monto */}
                                    <div className="shrink-0 text-right hidden @md:block">
                                      <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold mb-0.5">
                                        Presupuesto
                                      </p>
                                      <p className="font-black font-mono text-sm text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                                        {fmtMillones(op.monto)}
                                      </p>
                                    </div>

                                    {/* Col: Cierre */}
                                    <div className="shrink-0 text-right hidden @xl:block">
                                      <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold mb-0.5">
                                        Cierre
                                      </p>
                                      <CountdownBadge
                                        fechaCierre={new Date(op.fechaCierre)}
                                      />
                                      <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                                        {formatFechaConOpciones(
                                          new Date(op.fechaCierre),
                                          {
                                            day: "2-digit",
                                            month: "short",
                                          },
                                        )}
                                      </p>
                                    </div>

                                    {/* Col: Garantías */}
                                    {garantiasActivas > 0 && (
                                      <div className="shrink-0 hidden @3xl:flex flex-col items-center gap-1">
                                        <div className="flex items-center gap-1 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] text-[var(--status-warning)] px-2 py-1 rounded-lg">
                                          <ShieldCheck size={11} />
                                          <span className="text-[10px] font-bold">
                                            {garantiasActivas} gar.
                                          </span>
                                        </div>
                                      </div>
                                    )}

                                    {/* Col: Cambiar etapa */}
                                    <div
                                      className="shrink-0 hidden @5xl:block"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <select
                                        value={op.etapaLocal}
                                        onChange={(e) =>
                                          updateEtapa(
                                            op.id,
                                            e.target.value as EtapaLicitacion,
                                          )
                                        }
                                        className="text-[10px] font-bold bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_40%,transparent)] cursor-pointer hover:border-[color-mix(in_srgb,var(--primary)_50%,transparent)] transition-colors"
                                      >
                                        {ETAPAS.map((e) => (
                                          <option key={e} value={e}>
                                            {e}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {/* Flecha abrir copiloto */}
                                    <div className="shrink-0 flex items-center">
                                      <ArrowRight
                                        size={15}
                                        className="text-[var(--text-muted)] group-hover:text-[var(--primary)] transition-colors"
                                      />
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
            <div className="overflow-x-auto snap-x pb-6 custom-scrollbar">
              <DragDropContext
                onDragEnd={(res) =>
                  res.destination &&
                  updateEtapa(
                    res.draggableId,
                    res.destination.droppableId as EtapaLicitacion,
                  )
                }
              >
                <div className="flex gap-4 min-h-[620px] items-start px-1 pt-1">
                  {ETAPAS.map((etapa) => {
                    const ops = opsFiltradas.filter(
                      (o) => o.etapaLocal === etapa,
                    );
                    const config = ETAPA_CONFIG[etapa];
                    const montoEtapa = ops.reduce((s, o) => s + o.monto, 0);

                    return (
                      <div
                        key={etapa}
                        className="w-[85%] @md:w-72 @5xl:w-80 shrink-0 snap-start bg-[color-mix(in_srgb,var(--bg-surface)_40%,transparent)] backdrop-blur-xl border border-[color-mix(in_srgb,var(--border-subtle)_80%,transparent)] rounded-none flex flex-col max-h-[76dvh] shadow-sm"
                      >
                        {/* Header columna */}
                        <div className="p-4 flex flex-col border-b border-[color-mix(in_srgb,var(--border-subtle)_50%,transparent)]">
                          <div className="flex justify-between items-center gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={`w-2 h-2 shrink-0 rounded-full ${config.dot}`}
                              />
                              <h3
                                className={`font-black text-[11px] uppercase tracking-widest ${config.color}`}
                              >
                                {etapa}
                              </h3>
                            </div>
                            <span className="shrink-0 text-[10px] font-black bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-0.5 rounded-full">
                              {ops.length}
                            </span>
                          </div>
                          {montoEtapa > 0 && (
                            <p className="text-[10px] text-[var(--text-muted)] font-mono mt-1 ml-4">
                              {fmtMillones(montoEtapa)} en esta etapa
                            </p>
                          )}
                        </div>

                        <Droppable droppableId={etapa}>
                          {(provided, snap) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className={`flex-1 p-3 overflow-y-auto space-y-3 custom-scrollbar transition-colors rounded-b-none ${
                                snap.isDraggingOver
                                  ? config.bgDrop +
                                    " ring-1 ring-inset ring-[color-mix(in_srgb,var(--primary)_30%,transparent)]"
                                  : ""
                              }`}
                            >
                              {ops.length === 0 && !snap.isDraggingOver && (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                  <div className="w-10 h-10 rounded-xl bg-[var(--bg-base)] flex items-center justify-center mb-3">
                                    <Target
                                      size={18}
                                      className="text-[var(--text-muted)]"
                                    />
                                  </div>
                                  <p className="text-xs font-bold text-[var(--text-muted)]">
                                    Sin oportunidades
                                  </p>
                                  <p className="text-[10px] text-[var(--text-muted)] mt-1">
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
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
          {/* Toolbar radar */}
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--bg-elevated)_30%,transparent)]">
            <div className="flex min-w-0 gap-2 overflow-x-auto custom-scrollbar">
              {[
                "MOP",
                "MINVU",
                "SERVIU",
                "Municipalidades",
                "> 100M",
                "> 500M",
              ].map((tag) => (
                <button
                  key={tag}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-base)] hover:text-[var(--text-primary)] shrink-0 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono font-black uppercase tracking-wider shrink-0 bg-[var(--bg-base)] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)]">
              {opsFiltradas.length} resultados
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm whitespace-nowrap">
              <thead className="bg-[var(--bg-surface)] border-b border-[var(--border-strong)]">
                <tr>
                  {[
                    "ID Licitación",
                    "Proyecto y Organismo",
                    "Tipo",
                    "Presupuesto",
                    "Días / Cierre",
                    "Match IA",
                    "Status",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-5 py-4 font-black text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] bg-[var(--bg-base)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {opsFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-20 text-center">
                      <p className="text-sm font-medium text-[var(--text-muted)]">
                        Sin resultados. Ajusta los filtros o sincroniza con
                        Mercado Público.
                      </p>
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
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-6 @3xl:p-8 max-w-4xl">
          <div className="mb-6 @xl:mb-8 flex flex-col @xl:flex-row @xl:items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-black text-[var(--text-primary)] flex items-center gap-2 mb-1">
                <FileSignature
                  className="shrink-0 text-[var(--primary)]"
                  size={20}
                />
                Carpeta Administrativa Legal
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Documentación de empresa obligatoria para no quedar fuera de
                bases.
              </p>
            </div>
            <button className="shrink-0 self-start @xl:self-auto bg-[var(--text-primary)] hover:brightness-110 text-[var(--bg-surface)] font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-colors">
              <Upload size={15} /> Subir Documento
            </button>
          </div>

          <div className="space-y-3">
            {documentosEmpresa.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-[var(--border-subtle)] rounded-2xl text-center">
                <FileText
                  size={32}
                  className="text-[var(--text-muted)] mx-auto mb-3"
                />
                <p className="text-sm font-bold text-[var(--text-muted)]">
                  Sin documentos registrados
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Sube tus documentos legales para habilitar el módulo de
                  admisibilidad
                </p>
              </div>
            ) : (
              documentosEmpresa.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-3 p-4 border border-[var(--border-subtle)] rounded-xl hover:border-[color-mix(in_srgb,var(--primary)_50%,transparent)] transition-colors bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)]"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`shrink-0 p-2 rounded-lg ${
                        doc.estado === "verde"
                          ? "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]"
                          : doc.estado === "amarillo"
                            ? "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)]"
                            : "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)]"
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
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-[var(--text-primary)] flex flex-wrap items-center gap-2 break-words">
                        {doc.nombre}
                        {doc.req && (
                          <span className="text-[9.5px] bg-[var(--border-subtle)] px-1.5 py-0.5 rounded uppercase tracking-wider text-[var(--text-secondary)]">
                            Requisito Base
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-[var(--text-muted)] mt-1 font-mono">
                        Vence: {doc.vigencia} •{" "}
                        <span
                          className={`font-bold ${
                            doc.estado === "amarillo"
                              ? "text-[var(--status-warning)]"
                              : ""
                          }`}
                        >
                          {doc.desc}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button className="text-xs font-bold text-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] px-3 py-1.5 rounded-lg border border-[color-mix(in_srgb,var(--primary)_50%,transparent)] transition-colors">
                      Ver Archivo
                    </button>
                    {doc.estado !== "verde" && (
                      <button className="text-xs font-bold text-[var(--bg-surface)] bg-[var(--status-error)] hover:brightness-110 px-3 py-1.5 rounded-lg shadow-sm transition-colors">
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
          <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-5 flex items-start gap-4">
            <CreditCard
              size={20}
              className="text-[var(--status-info)] shrink-0 mt-0.5"
            />
            <div>
              <p className="font-black text-[var(--status-info)]">
                Ley 21.634 — Tracker de Pago a 30 Días Corridos
              </p>
              <p className="text-sm text-[var(--status-info)] mt-1">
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
              const hayVencido = (op.pagos || []).some(
                (p) => p.estado === "vencida",
              );

              return (
                <div
                  key={op.id}
                  onClick={() => setSelectedOp(op)}
                  className={`bg-[var(--bg-surface)] border rounded-2xl p-5 cursor-pointer hover:shadow-xl transition-colors ${
                    hayVencido
                      ? "border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "
                      : "border-[var(--border-subtle)] "
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-black text-[var(--primary)]">
                          {op.id}
                        </span>
                        {hayVencido && (
                          <span className="text-[10px] font-black bg-[var(--status-error)] text-[var(--bg-surface)] px-2 py-0.5 rounded-full animate-pulse">
                            ⚠ Pago Vencido
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-sm text-[var(--text-primary)] line-clamp-1">
                        {op.objeto}
                      </p>
                      <p className="break-words text-xs text-[var(--text-muted)] mt-0.5">
                        {op.organismo}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[10px] text-[var(--text-muted)] uppercase font-bold">
                        Monto Contrato
                      </p>
                      <p className="font-black font-mono text-[var(--text-primary)]">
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
                              ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] "
                              : p.estado === "vencida"
                                ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "
                                : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] "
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
                    <p className="text-xs text-[var(--text-muted)] italic">
                      Sin facturas registradas — Abre el Copiloto para registrar
                    </p>
                  )}
                </div>
              );
            })}

          {oportunidades.filter((o) => o.etapaLocal === "Adjudicadas")
            .length === 0 && (
            <div className="border-2 border-dashed border-[var(--border-subtle)] rounded-2xl p-6 @xl:p-12 text-center">
              <CreditCard
                size={36}
                className="text-[var(--text-muted)] mx-auto mb-4"
              />
              <p className="font-bold text-[var(--text-muted)]">
                Sin contratos adjudicados aún
              </p>
              <p className="text-sm text-[var(--text-muted)] mt-1">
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
        onAdjudicar={() => setConfirmarAdjudicar(true)}
        onVerProyecto={(proyectoId) => {
          router.push(`/dashboard/proyectos/${proyectoId}/resumen`);
        }}
      />

      <B2BConfirmModal
        abierto={confirmarAdjudicar && !!selectedOp}
        onCerrar={() => setConfirmarAdjudicar(false)}
        onConfirmar={handlePasarEjecucion}
        cargando={adjudicando}
        variante="primary"
        titulo="Crear proyecto de la licitación"
        mensaje={
          selectedOp
            ? `Se creará el proyecto "${selectedOp.objeto.slice(0, 120)}" con el monto adjudicado de ${fmtMillones(selectedOp.monto)}, enlazado al cliente "${selectedOp.organismo}" del CRM (si no existe, se crea). Moneda por confirmar: el monto se guarda en pesos (CLP) porque la licitación no informa su moneda. Si esta licitación ya tiene proyecto, se abrirá el mismo y no se creará otro.`
            : ""
        }
        textoConfirmar="Crear proyecto"
      />
    </div>
  );
}
