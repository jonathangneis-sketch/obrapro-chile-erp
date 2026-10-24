"use client";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Map,
  Clock,
  Users,
  UploadCloud,
  Copy,
  ArrowRight,
  Banknote,
  Zap,
  ShieldAlert,
  BookOpen,
  CheckCircle,
  CheckSquare,
  ShieldCheck,
  Calculator,
  AlertTriangle,
  ClipboardList,
  CreditCard,
  MessageSquare,
  BarChart2,
  TrendingUp,
  FileText,
  Target,
  Info,
  Plus,
  ChevronRight,
  AlertOctagon,
  Star,
  Loader2,
  XCircle,
  RefreshCw,
} from "lucide-react";
import {
  Oportunidad,
  EtapaLicitacion,
  useLicitacionesStore,
} from "@/lib/stores/useLicitacionesStore";
import { useAuth } from "@/contexts/AuthContext";
import SimuladorPrecio from "./SimuladorPrecio";
import GarantiasPanel from "./GarantiasPanel";
import TareasPanel from "./TareasPanel";
import TrackerPago from "./TrackerPago";

interface CopilotoDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  oportunidad: Oportunidad | null;
  onAdjudicar: () => void;
}

type TabId =
  | "auditor"
  | "criterios"
  | "checklist"
  | "garantias"
  | "tareas"
  | "estudio"
  | "pago";

const ETAPAS_DROPDOWN: EtapaLicitacion[] = [
  "Prospectos",
  "En Estudio Técnico",
  "Aprobadas / Costeadas",
  "Cargadas / Enviadas",
  "Adjudicadas",
  "Perdidas",
];

const fmtM = (n: number) => formatCLPCanonical(n);

function diasHasta(fechaISO: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaISO);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

// ─── TAB: AUDITOR IA ─────────────────────────────────────────────────────────
/**
 * ⚠ CORREGIDO 2026-09-16 — auditoría del módulo de licitaciones vs.
 * LicitaLab/LicitaBien: esta pestaña mostraba un `resumen`/`redFlags`
 * PLANTILLA cuando `op.resumenIA`/`op.redFlags` venían vacíos, y el
 * checklist de "Habilitantes" era una lista estática que jamás leía la
 * licitación real — es decir, se mostraba como "Análisis LIA" un contenido
 * que no analizaba nada. Ahora: si la licitación no tiene análisis IA real
 * (`op.analisisIA`), se muestra un estado vacío honesto con el flujo para
 * subir el PDF de bases y generarlo de verdad (ver
 * /api/licitaciones/analizar-bases + licitacionBasesAiService.ts). La API
 * pública de Mercado Público no expone los archivos de una licitación, por
 * eso el PDF lo sube el usuario (lo descarga de mercadopublico.cl).
 */
function TabAuditor({ op }: { op: Oportunidad }) {
  const { user } = useAuth();
  const { updateOportunidad } = useLicitacionesStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tieneAnalisis = !!op.analisisIA;

  const handleFile = async (file: File | null | undefined, forzar = false) => {
    if (!file) return;
    if (!user) {
      setError("Debes iniciar sesión para analizar bases.");
      return;
    }
    if (file.type !== "application/pdf") {
      setError("Solo se aceptan archivos PDF.");
      return;
    }
    setError(null);
    setAnalizando(true);
    try {
      const idToken = await user.getIdToken();
      const formData = new FormData();
      formData.append("licitacionId", op.id);
      formData.append("file", file);
      if (forzar) formData.append("forzar", "true");

      const res = await fetch("/api/licitaciones/analizar-bases", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo analizar el PDF.");
      }
      updateOportunidad(op.id, {
        resumenIA: data.analisis.resumenIA,
        redFlags: data.analisis.redFlags,
        habilitantes: data.analisis.habilitantes,
        ...(data.analisis.criteriosEvaluacion?.length > 0
          ? { criteriosEvaluacion: data.analisis.criteriosEvaluacion }
          : {}),
        ...(data.analisisIA ? { analisisIA: data.analisisIA } : {}),
        basesExtraidas: true,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al analizar el PDF.",
      );
    } finally {
      setAnalizando(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {/* Resumen IA */}
      <div className="bg-gradient-to-br from-[var(--text-primary)] to-[var(--text-primary)] border border-[color-mix(in_srgb,var(--primary)_30%,transparent)] p-4 sm:p-6 rounded-2xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] rounded-full blur-3xl" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-full blur-3xl" />

        <div className="flex flex-wrap items-center gap-3 mb-5 relative z-10">
          <div className="shrink-0 p-2 bg-[color-mix(in_srgb,var(--primary)_20%,transparent)] rounded-xl border border-[color-mix(in_srgb,var(--primary)_30%,transparent)] text-[var(--primary)]">
            <Zap size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[var(--bg-surface)] font-black text-base">
              Análisis IA de Bases
            </h3>
            <p className="text-[color-mix(in_srgb,var(--primary)_60%,transparent)] text-[11px] font-mono">
              {tieneAnalisis
                ? `Generado ${new Date(op.analisisIA!.generadoEn).toLocaleString("es-CL", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`
                : "Aún no se han analizado las bases de esta licitación"}
            </p>
          </div>
          <div className="ml-auto shrink-0 flex items-center gap-2 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] px-3 py-1.5 rounded-full border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">
            <span className="w-2 h-2 rounded-full bg-[var(--status-success)] animate-pulse" />
            <span className="text-[var(--status-success)] text-[10px] font-black uppercase tracking-widest">
              Match {op.matchScore}%
            </span>
          </div>
        </div>

        {/* Subir / re-analizar bases */}
        <div className="relative z-10 mb-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0], tieneAnalisis)}
          />
          <button
            type="button"
            disabled={analizando}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 border border-dashed border-[color-mix(in_srgb,var(--primary)_40%,transparent)] hover:border-[color-mix(in_srgb,var(--primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--primary)_5%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] rounded-xl py-3 px-3 text-center text-xs font-bold text-[var(--primary)] transition-colors disabled:opacity-60"
          >
            {analizando ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Analizando bases
                con IA…
              </>
            ) : tieneAnalisis ? (
              <>
                <RefreshCw size={14} /> Volver a analizar (subir otro PDF)
              </>
            ) : (
              <>
                <UploadCloud size={14} /> Subir PDF de bases (descargado de
                mercadopublico.cl)
              </>
            )}
          </button>
          {error && (
            <p className="text-[11px] text-[var(--status-error)] mt-2 flex items-center gap-1.5">
              <XCircle size={12} className="shrink-0" /> {error}
            </p>
          )}
        </div>

        <div className="space-y-4 relative z-10">
          {/* Resumen ejecutivo */}
          <div className="bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-xl p-4">
            <h4 className="text-[10px] font-bold text-[var(--primary)] uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
              <BookOpen size={11} /> Resumen Ejecutivo
            </h4>
            {op.resumenIA ? (
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                {op.resumenIA}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)] italic">
                Sube el PDF de bases para generar un resumen real de esta
                licitación.
              </p>
            )}
          </div>

          {/* Grid habilitantes vs alertas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0 bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-[var(--status-success)] uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                <CheckCircle size={11} /> Habilitantes
              </h4>
              {op.habilitantes && op.habilitantes.length > 0 ? (
                <ul className="text-xs text-[var(--text-muted)] space-y-2">
                  {op.habilitantes.map((h, i) => (
                    <li key={i} className="flex gap-2">
                      <span
                        className={`mt-0.5 shrink-0 ${
                          h.cumple === true
                            ? "text-[var(--status-success)]"
                            : h.cumple === false
                              ? "text-[var(--status-error)]"
                              : "text-[var(--status-warning)]"
                        }`}
                      >
                        {h.cumple === true
                          ? "●"
                          : h.cumple === false
                            ? "✕"
                            : "?"}
                      </span>
                      <span>
                        {h.item}
                        {h.nota && (
                          <span className="text-[var(--text-muted)]">
                            {" "}
                            — {h.nota}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--text-muted)] italic">
                  Sin bases analizadas aún.
                </p>
              )}
            </div>
            <div className="min-w-0 bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-[var(--status-error)] uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                <ShieldAlert size={11} /> Red Flags
              </h4>
              {op.redFlags && op.redFlags.length > 0 ? (
                <ul className="text-xs text-[var(--text-muted)] space-y-2">
                  {op.redFlags.map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-[var(--status-error)] mt-0.5 shrink-0">
                        ⚠
                      </span>{" "}
                      {f}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--text-muted)] italic">
                  Sin bases analizadas aún.
                </p>
              )}
            </div>
          </div>

          {/* Ponderaciones */}
          {op.criteriosEvaluacion && op.criteriosEvaluacion.length > 0 ? (
            <div className="bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3">
                Criterios de Evaluación
              </h4>
              <div className="space-y-2">
                {op.criteriosEvaluacion.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="min-w-0 break-words text-xs text-[var(--text-muted)]">
                      {c.nombre}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="w-20 h-1.5 bg-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--primary)] rounded-full"
                          style={{ width: `${c.ponderacion}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-black text-[var(--primary)] w-8 text-right">
                        {c.ponderacion}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-0.5">
                  Ponderación Típica
                </p>
                <p className="text-sm text-[var(--bg-surface)] font-bold">
                  Precio 50% | Experiencia 30% | Plazo 20%
                </p>
              </div>
              <span className="text-[10px] text-[var(--text-muted)] bg-[var(--text-primary)] px-2 py-1 rounded-md font-bold">
                Estándar LP/LR
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Base tipo */}
      {op.baseTipoObligatoria && (
        <div className="flex items-start gap-3 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] rounded-xl p-4">
          <Info
            size={16}
            className="text-[var(--status-warning)] shrink-0 mt-0.5"
          />
          <div>
            <p className="text-xs font-black text-[var(--status-warning)]">
              Base Tipo Obligatoria (Dictamen CGR E370752)
            </p>
            <p className="text-[11px] text-[var(--status-warning)] mt-1">
              Este rubro tiene Base Tipo de ChileCompra. La estructura de tu
              propuesta técnica debe espejear exactamente el formato oficial.
            </p>
          </div>
        </div>
      )}

      {/* Tipo de licitación y plazos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            label: "Tipo",
            value: op.tipo,
            badge:
              op.tipo === "LP"
                ? "≥20d hábiles"
                : op.tipo === "LR"
                  ? "≥30d hábiles"
                  : op.tipo === "LE"
                    ? "≥10 días"
                    : "≥5 días corridos",
          },
          {
            label: "Plazo Mín. Legal",
            value:
              op.tipo === "LP"
                ? "20 días hábiles"
                : op.tipo === "LR"
                  ? "30 días hábiles"
                  : op.tipo === "LE"
                    ? "10 días"
                    : "5 días corridos",
            badge: "DS 250",
          },
          {
            label: "Días Restantes",
            value:
              diasHasta(op.fechaCierre) < 0
                ? "Cerrada"
                : `${diasHasta(op.fechaCierre)} días`,
            badge:
              diasHasta(op.fechaCierre) <= 1
                ? "🔴 Urgente"
                : diasHasta(op.fechaCierre) <= 3
                  ? "🟡 Pronto"
                  : "🟢 OK",
          },
        ].map((f) => (
          <div
            key={f.label}
            className="min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-3 text-center"
          >
            <p className="text-[9.5px] font-black text-[var(--text-muted)] uppercase mb-1">
              {f.label}
            </p>
            <p className="break-words text-base font-black text-[var(--text-primary)]">
              {f.value}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] mt-1">
              {f.badge}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── TAB: CHECKLIST ──────────────────────────────────────────────────────────
function TabChecklist({ op }: { op: Oportunidad }) {
  const secciones = [
    {
      titulo: "Carpeta Administrativa",
      color: "emerald",
      items: [
        "Certificado de Vigencia de la Sociedad",
        "Poder Notarial del Representante Legal vigente",
        "Cédula de Identidad del Representante Legal",
        "Certificado F30 y F30-1 (Dirección del Trabajo)",
        "Patente Municipal al día",
        "Declaración Jurada (Inhabilidades art. 4° Ley 19.886)",
      ],
    },
    {
      titulo: "Carpeta Tributaria y Previsional",
      color: "blue",
      items: [
        "Certificado de Cumplimiento Tributario (SII)",
        "Certificado de Cotizaciones Previsionales (AFC)",
        "Inicio de Actividades activo (SII)",
      ],
    },
    {
      titulo: "Carpeta Técnica",
      color: "violet",
      items: [
        "Carta Gantt de Ejecución (cronograma)",
        "CV del Profesional Residente (título + exp.)",
        "CV del Prevencionista de Riesgos",
        "Certificados de Obras Ejecutadas (actas, OC previas)",
        "Propuesta Técnica punto por punto (espejo a bases)",
        "Metodología de Trabajo",
      ],
    },
    {
      titulo: "Carpeta Económica",
      color: "amber",
      items: [
        "Anexo Económico en formato exacto de las bases",
        "Desglose de Gastos Generales",
        "Estados Financieros (si exige las bases)",
        "Boleta de Seriedad (glosa exacta)",
      ],
    },
  ];

  const [checked, setChecked] = useState<Set<string>>(new Set());
  const total = secciones.reduce((s, sec) => s + sec.items.length, 0);
  const pct = Math.round((checked.size / total) * 100);

  const toggle = (item: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(item) ? next.delete(item) : next.add(item);
      return next;
    });
  };

  const colorMap: Record<string, string> = {
    emerald: "text-[var(--status-success)]",
    blue: "text-[var(--status-info)]",
    violet: "text-[var(--primary)]",
    amber: "text-[var(--status-warning)]",
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {/* Progreso total */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4">
        <div className="flex justify-between items-center mb-2">
          <p className="text-xs font-black text-[var(--text-muted)] uppercase">
            Completitud Documental
          </p>
          <p
            className={`text-sm font-black ${pct >= 80 ? "text-[var(--status-success)]" : pct >= 50 ? "text-[var(--status-warning)]" : "text-[var(--status-error)]"}`}
          >
            {pct}%
          </p>
        </div>
        <div className="h-2.5 bg-[var(--bg-base)] rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${pct >= 80 ? "bg-[var(--status-success)]" : pct >= 50 ? "bg-[var(--status-warning)]" : "bg-[var(--status-error)]"}`}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <p className="text-[10px] text-[var(--text-muted)] mt-1">
          {checked.size} de {total} documentos confirmados
        </p>
        <p className="text-[10px] text-[var(--text-muted)] mt-2 italic">
          Checklist genérico de referencia (no específico de estas bases). Para
          el checklist real generado desde el PDF de bases, sube el documento en
          la pestaña &quot;Auditor IA&quot;.
        </p>
      </div>

      {secciones.map((sec) => (
        <div key={sec.titulo}>
          <h3
            className={`text-[10px] font-black uppercase tracking-widest mb-2 px-1 ${colorMap[sec.color]}`}
          >
            {sec.titulo}
          </h3>
          <div className="space-y-2">
            {sec.items.map((item) => {
              const isChecked = checked.has(item);
              return (
                <label
                  key={item}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                    isChecked
                      ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] opacity-70"
                      : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[color-mix(in_srgb,var(--primary)_50%,transparent)] "
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggle(item)}
                    className="w-4.5 h-4.5 rounded border-[var(--border-default)] text-[var(--primary)] focus:ring-[var(--primary)]"
                  />
                  <span
                    className={`text-sm font-medium ${
                      isChecked
                        ? "line-through text-[var(--text-muted)]"
                        : "text-[var(--text-secondary)] "
                    }`}
                  >
                    {item}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────
export default function CopilotoDrawer({
  isOpen,
  onClose,
  oportunidad,
  onAdjudicar,
}: CopilotoDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabId>("auditor");
  const { updateEtapa } = useLicitacionesStore();

  if (!oportunidad) return null;

  const diasAlCierre = diasHasta(oportunidad.fechaCierre);

  const handleCopiaGlosa = () => {
    navigator.clipboard.writeText(
      `Para garantizar la seriedad de la oferta de la Licitación Pública N° ${oportunidad.id}`,
    );
  };

  const handleChangeEtapa = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateEtapa(oportunidad.id, e.target.value as EtapaLicitacion);
  };

  const TABS: {
    id: TabId;
    icon: React.ElementType;
    label: string;
    badge?: string;
  }[] = [
    { id: "auditor", icon: Zap, label: "Auditor IA" },
    { id: "criterios", icon: BarChart2, label: "Criterios" },
    { id: "checklist", icon: CheckSquare, label: "Admisibilidad" },
    { id: "garantias", icon: ShieldCheck, label: "Garantías" },
    { id: "tareas", icon: ClipboardList, label: "Tareas" },
    { id: "estudio", icon: Calculator, label: "Simulador" },
    ...(oportunidad.etapaLocal === "Adjudicadas"
      ? [
          {
            id: "pago" as TabId,
            icon: CreditCard,
            label: "Pago 30d",
            badge: "LEY",
          },
        ]
      : []),
  ];

  const defaultCriterios = oportunidad.criteriosEvaluacion || [
    {
      id: "precio",
      nombre: "Precio",
      ponderacion: 50,
      formula: "precio_minimo" as const,
    },
    {
      id: "experiencia",
      nombre: "Experiencia",
      ponderacion: 30,
      formula: "mayor_es_mejor" as const,
    },
    {
      id: "plazo",
      nombre: "Plazo",
      ponderacion: 20,
      formula: "menor_es_mejor" as const,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm z-40"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 220 }}
            className="fixed top-0 right-0 h-full w-full xl:w-[1150px] bg-[var(--bg-elevated)] shadow-2xl z-50 flex flex-col border-l border-[var(--border-subtle)]"
          >
            {/* ── HEADER ── */}
            <div className="flex-none max-h-[45dvh] overflow-y-auto lg:max-h-none lg:overflow-visible p-4 sm:p-5 lg:p-6 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] shadow-sm relative">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex-1 min-w-0 pr-12">
                  {/* Badges de estado */}
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="max-w-full break-all font-mono text-[11px] font-black px-2.5 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] rounded-lg">
                      {oportunidad.id}
                    </span>
                    <span className="min-w-0 break-words text-[11px] font-bold text-[var(--text-muted)] flex items-center gap-1">
                      <Map
                        size={12}
                        className="shrink-0 text-[var(--primary)]"
                      />{" "}
                      {oportunidad.organismo}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {oportunidad.tipo}
                    </span>
                    {oportunidad.baseTipoObligatoria && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)] text-[var(--status-warning)]">
                        Base Tipo
                      </span>
                    )}
                    {diasAlCierre <= 3 && diasAlCierre >= 0 && (
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[var(--status-error)] text-[var(--bg-surface)] animate-pulse">
                        🔴 Cierra en {diasAlCierre}d
                      </span>
                    )}
                  </div>

                  <h2 className="break-words text-lg lg:text-xl font-black text-[var(--text-primary)] leading-tight">
                    {oportunidad.objeto}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
                    <div>
                      <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold mb-0.5">
                        Presupuesto Oficial
                      </p>
                      <p className="font-black font-mono text-[var(--text-primary)]">
                        {fmtM(oportunidad.monto)}
                      </p>
                    </div>
                    <div className="w-px h-8 bg-[var(--border-subtle)]" />
                    <div>
                      <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold mb-0.5">
                        Match Score
                      </p>
                      <div className="flex items-center gap-1.5">
                        <div className="w-16 h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${oportunidad.matchScore >= 90 ? "bg-[var(--status-success)]" : "bg-[var(--primary)]"}`}
                            style={{ width: `${oportunidad.matchScore}%` }}
                          />
                        </div>
                        <span
                          className={`text-sm font-black ${oportunidad.matchScore >= 90 ? "text-[var(--status-success)]" : "text-[var(--primary)]"}`}
                        >
                          {oportunidad.matchScore}%
                        </span>
                      </div>
                    </div>
                    <div className="w-px h-8 bg-[var(--border-subtle)]" />
                    <div>
                      <p className="text-[9.5px] text-[var(--text-muted)] uppercase font-bold mb-0.5">
                        Cierre
                      </p>
                      <p className="text-sm font-black font-mono text-[var(--text-primary)]">
                        {formatFechaConOpciones(
                          new Date(oportunidad.fechaCierre),
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Estado + adjudicar */}
                <div className="flex flex-wrap items-center lg:flex-col lg:items-end gap-3 shrink-0">
                  <select
                    value={oportunidad.etapaLocal}
                    onChange={handleChangeEtapa}
                    className="bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-sm font-bold rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    {ETAPAS_DROPDOWN.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>

                  {oportunidad.etapaLocal === "Adjudicadas" && (
                    <button
                      onClick={onAdjudicar}
                      className="flex items-center gap-2 bg-[var(--status-success)] hover:brightness-110 text-[var(--bg-surface)] font-black text-sm px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-[color:color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                    >
                      <ArrowRight size={16} /> Crear Proyecto E2E
                    </button>
                  )}
                </div>
              </div>

              {/* Barra de progreso de tareas */}
              {oportunidad.tareas &&
                oportunidad.tareas.length > 0 &&
                (() => {
                  const total = oportunidad.tareas!.length;
                  const done = oportunidad.tareas!.filter(
                    (t) => t.completada,
                  ).length;
                  const pct = Math.round((done / total) * 100);
                  return (
                    <div className="mt-4 flex items-center gap-3">
                      <p className="text-[10px] font-black text-[var(--text-muted)] uppercase shrink-0">
                        Tareas {done}/{total}
                      </p>
                      <div className="flex-1 h-1.5 bg-[var(--bg-base)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            pct >= 80
                              ? "bg-[var(--status-success)]"
                              : pct >= 50
                                ? "bg-[var(--status-info)]"
                                : "bg-[var(--status-warning)]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[10px] font-black text-[var(--text-muted)] shrink-0">
                        {pct}%
                      </p>
                    </div>
                  );
                })()}

              {/* Botón cerrar */}
              <button
                onClick={onClose}
                className="p-2 bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] rounded-full transition-colors absolute top-4 right-4 sm:top-5 sm:right-5"
              >
                <X size={20} />
              </button>
            </div>

            {/* ── SPLIT LAYOUT ── */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
              {/* COLUMNA IZQUIERDA — ÁREA DE TRABAJO */}
              <div className="lg:flex-1 min-w-0 lg:min-h-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col lg:overflow-hidden">
                {/* Tabs */}
                <div className="flex-none px-4 sm:px-6 border-b border-[var(--border-subtle)] flex gap-1 overflow-x-auto custom-scrollbar bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)]">
                  {TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center gap-1.5 py-4 px-2 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap relative ${
                        activeTab === tab.id
                          ? "border-[var(--primary)] text-[var(--primary)] "
                          : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] "
                      }`}
                    >
                      <tab.icon size={14} /> {tab.label}
                      {tab.badge && (
                        <span className="ml-1 text-[9.5px] font-black bg-[var(--primary)] text-[var(--bg-surface)] px-1.5 py-0.5 rounded-full">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Contenido tabs */}
                <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
                  {activeTab === "auditor" && <TabAuditor op={oportunidad} />}

                  {activeTab === "criterios" && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] rounded-xl border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
                          <BarChart2
                            size={18}
                            className="text-[var(--status-info)]"
                          />
                        </div>
                        <div>
                          <h3 className="font-black text-[var(--text-primary)]">
                            Criterios de Evaluación
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            La suma debe ser 100% — DS 250 art. 38
                          </p>
                        </div>
                      </div>

                      {defaultCriterios.map((c) => (
                        <div
                          key={c.id}
                          className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-2xl p-5"
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="min-w-0">
                              <p className="break-words font-black text-[var(--text-primary)]">
                                {c.nombre}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                {c.formula === "precio_minimo"
                                  ? "Puntaje = (Precio mínimo / Tu precio) × 100"
                                  : c.formula === "mayor_es_mejor"
                                    ? "Mayor valor → Mayor puntaje"
                                    : "Menor valor → Mayor puntaje"}
                              </p>
                            </div>
                            <span className="shrink-0 text-2xl font-black text-[var(--text-primary)] font-mono">
                              {c.ponderacion}%
                            </span>
                          </div>
                          <div className="h-2 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                c.formula === "precio_minimo"
                                  ? "bg-[var(--status-warning)]"
                                  : c.formula === "mayor_es_mejor"
                                    ? "bg-[var(--status-success)]"
                                    : "bg-[var(--status-info)]"
                              }`}
                              style={{ width: `${c.ponderacion}%` }}
                            />
                          </div>
                        </div>
                      ))}

                      <div className="bg-[var(--text-primary)] rounded-2xl p-5 text-[var(--bg-surface)] border border-[var(--border-strong)]">
                        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase mb-3">
                          Fórmula Económica (Estándar ChileCompra)
                        </p>
                        <code className="break-words text-sm font-mono text-[var(--primary)] leading-relaxed block">
                          Puntaje_Econ_i = (Precio_más_bajo / Tu_precio_i) × 100
                          {"\n"}
                          Puntaje_Total = Σ (Puntaje_i × Ponderación_i / 100)
                        </code>
                        <p className="text-[10px] text-[var(--text-muted)] mt-3">
                          Ref: Ley 19.886 art. 6° + DS 250 art. 38 y 39
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === "checklist" && (
                    <TabChecklist op={oportunidad} />
                  )}

                  {activeTab === "garantias" && (
                    <div className="animate-in fade-in slide-in-from-bottom-4">
                      <GarantiasPanel
                        oportunidadId={oportunidad.id}
                        monto={oportunidad.monto}
                        etapa={oportunidad.etapaLocal}
                      />
                    </div>
                  )}

                  {activeTab === "tareas" && (
                    <div className="animate-in fade-in slide-in-from-bottom-4">
                      <TareasPanel
                        oportunidadId={oportunidad.id}
                        etapa={oportunidad.etapaLocal}
                        fechaCierre={oportunidad.fechaCierre}
                      />
                    </div>
                  )}

                  {activeTab === "estudio" && (
                    <div className="animate-in fade-in slide-in-from-bottom-4">
                      <SimuladorPrecio
                        presupuestoOficial={oportunidad.monto}
                        criterios={defaultCriterios}
                        rangoHistoricoMin={
                          oportunidad.historicoOrganismo?.[0]?.montoAdjudicado
                        }
                        rangoHistoricoMax={
                          oportunidad.historicoOrganismo?.[0]?.montoAdjudicado
                            ? oportunidad.historicoOrganismo[0]
                                .montoAdjudicado * 1.12
                            : undefined
                        }
                      />
                    </div>
                  )}

                  {activeTab === "pago" && (
                    <div className="animate-in fade-in slide-in-from-bottom-4">
                      <TrackerPago
                        oportunidadId={oportunidad.id}
                        montoContrato={oportunidad.monto}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* COLUMNA DERECHA — PANEL DE CONTROL */}
              <div className="w-full lg:w-[340px] shrink-0 bg-[var(--bg-elevated)] p-4 sm:p-6 lg:overflow-y-auto custom-scrollbar flex flex-col gap-6">
                {/* Timeline de fechas */}
                <div>
                  <h3 className="font-black text-[var(--text-primary)] text-sm uppercase tracking-wider mb-5 flex items-center gap-2">
                    <Clock size={15} className="text-[var(--status-info)]" />{" "}
                    Fechas Críticas
                  </h3>
                  <div className="space-y-3 relative before:absolute before:inset-0 before:ml-2 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-[var(--border-default)] before:to-transparent">
                    {[
                      {
                        label: "Publicación",
                        date: oportunidad.fechaPublicacion,
                        color: "bg-[var(--border-strong)]",
                        done: true,
                      },
                      {
                        label: "Fin Foro de Preguntas",
                        date: oportunidad.fechaPublicacion
                          ? new Date(
                              new Date(oportunidad.fechaPublicacion).getTime() +
                                6 * 24 * 60 * 60 * 1000,
                            ).toISOString()
                          : undefined,
                        color: "bg-[var(--status-info)]",
                        done: false,
                      },
                      {
                        label: "Cierre Recepción Ofertas",
                        date: oportunidad.fechaCierre,
                        color:
                          diasAlCierre <= 1
                            ? "bg-[var(--status-error)] animate-pulse"
                            : diasAlCierre <= 3
                              ? "bg-[var(--status-warning)]"
                              : "bg-[color-mix(in_srgb,var(--status-error)_40%,transparent)]",
                        done: diasAlCierre < 0,
                        urgent: diasAlCierre >= 0 && diasAlCierre <= 3,
                      },
                      {
                        label: "Apertura Técnica",
                        date: oportunidad.fechaApertura,
                        color: "bg-[var(--primary)]",
                        done: false,
                      },
                      {
                        label: "Adjudicación",
                        date: oportunidad.fechaAdjudicacion,
                        color: "bg-[var(--status-success)]",
                        done: !!oportunidad.fechaAdjudicacion,
                      },
                    ]
                      .filter((h) => h.date)
                      .map((hito, i) => (
                        <div
                          key={i}
                          className="relative flex items-start gap-4 pb-4 pl-7"
                        >
                          <div
                            className={`absolute left-0 top-1 w-4 h-4 rounded-full border-2 border-[var(--bg-surface)] shadow ${hito.color} z-10 shrink-0`}
                          />
                          <div
                            className={`w-full p-3 rounded-xl border shadow-sm ${
                              hito.urgent
                                ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "
                                : "bg-[var(--bg-surface)] border-[var(--border-subtle)] "
                            }`}
                          >
                            <p
                              className={`text-xs font-bold ${hito.urgent ? "text-[var(--status-error)] " : "text-[var(--text-secondary)] "}`}
                            >
                              {hito.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                              {hito.date
                                ? new Date(hito.date).toLocaleString("es-CL", {
                                    day: "2-digit",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "—"}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Equipo */}
                <div>
                  <h3 className="font-black text-[var(--text-primary)] text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Users size={15} className="text-[var(--primary)]" /> Equipo
                    Asignado
                  </h3>
                  <div className="space-y-3">
                    {[
                      {
                        initials: "JE",
                        nombre: oportunidad.responsableTecnico || "Sin asignar",
                        rol: "Jefe de Estudio / Técnico",
                        color:
                          "bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)]",
                      },
                      {
                        initials: "EC",
                        nombre:
                          oportunidad.responsableEconomico || "Sin asignar",
                        rol: "Estudio Económico (APU)",
                        color:
                          "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)]",
                      },
                      {
                        initials: "LA",
                        nombre: oportunidad.responsableLegal || "Sin asignar",
                        rol: "Legal / Administrativo",
                        color:
                          "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)]",
                      },
                    ].map((m) => (
                      <div key={m.rol} className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${m.color}`}
                        >
                          {m.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="break-words text-xs font-bold text-[var(--text-primary)]">
                            {m.nombre}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {m.rol}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upload zona */}
                <div>
                  <h3 className="font-black text-[var(--text-primary)] text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                    <UploadCloud
                      size={15}
                      className="text-[var(--text-muted)]"
                    />{" "}
                    Adjuntos Privados
                  </h3>
                  <div className="border-2 border-dashed border-[var(--border-default)] rounded-xl p-6 flex flex-col items-center text-center hover:bg-[color-mix(in_srgb,var(--bg-base)_50%,transparent)] transition-colors cursor-pointer">
                    <UploadCloud
                      size={22}
                      className="text-[var(--text-muted)] mb-2"
                    />
                    <p className="text-xs font-bold text-[var(--text-secondary)]">
                      Arrastra Planos o AutoCAD
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">
                      Solo visible para tu equipo
                    </p>
                  </div>
                </div>

                {/* Notas internas */}
                <div>
                  <h3 className="font-black text-[var(--text-primary)] text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                    <FileText size={15} className="text-[var(--text-muted)]" />{" "}
                    Notas Internas
                  </h3>
                  <textarea
                    placeholder="Observaciones del equipo de estudios..."
                    defaultValue={oportunidad.notasInternas}
                    rows={4}
                    className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl text-xs font-medium resize-none focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_50%,transparent)] text-[var(--text-secondary)]"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
