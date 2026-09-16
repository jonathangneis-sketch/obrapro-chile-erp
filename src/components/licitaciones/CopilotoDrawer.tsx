"use client";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Map, Clock, Users, UploadCloud, Copy, ArrowRight,
  Banknote, Zap, ShieldAlert, BookOpen, CheckCircle,
  CheckSquare, ShieldCheck, Calculator, AlertTriangle,
  ClipboardList, CreditCard, MessageSquare, BarChart2,
  TrendingUp, FileText, Target, Info, Plus, ChevronRight,
  AlertOctagon, Star, Loader2, XCircle, RefreshCw,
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

const fmtM = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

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
      setError(err instanceof Error ? err.message : "Error al analizar el PDF.");
    } finally {
      setAnalizando(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {/* Resumen IA */}
      <div className="bg-gradient-to-br from-[#0F0F13] to-[#0A0A0F] border border-violet-900/30 p-6 rounded-2xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-emerald-600/10 rounded-full blur-3xl" />

        <div className="flex items-center gap-3 mb-5 relative z-10">
          <div className="p-2 bg-violet-500/20 rounded-xl border border-violet-500/30 text-violet-400">
            <Zap size={20} />
          </div>
          <div>
            <h3 className="text-white font-black text-base">Análisis IA de Bases</h3>
            <p className="text-violet-200/60 text-[11px] font-mono">
              {tieneAnalisis
                ? `Generado ${new Date(op.analisisIA!.generadoEn).toLocaleString("es-CL", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`
                : "Aún no se han analizado las bases de esta licitación"}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-emerald-400 text-[10px] font-black uppercase tracking-widest">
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
            className="w-full flex items-center justify-center gap-2 border border-dashed border-violet-500/40 hover:border-violet-400 bg-violet-500/5 hover:bg-violet-500/10 rounded-xl py-3 text-xs font-bold text-violet-300 transition-colors disabled:opacity-60"
          >
            {analizando ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Analizando bases con IA…
              </>
            ) : tieneAnalisis ? (
              <>
                <RefreshCw size={14} /> Volver a analizar (subir otro PDF)
              </>
            ) : (
              <>
                <UploadCloud size={14} /> Subir PDF de bases (descargado de mercadopublico.cl)
              </>
            )}
          </button>
          {error && (
            <p className="text-[11px] text-rose-400 mt-2 flex items-center gap-1.5">
              <XCircle size={12} className="shrink-0" /> {error}
            </p>
          )}
        </div>

        <div className="space-y-4 relative z-10">
          {/* Resumen ejecutivo */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <h4 className="text-[10px] font-bold text-violet-300 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
              <BookOpen size={11} /> Resumen Ejecutivo
            </h4>
            {op.resumenIA ? (
              <p className="text-sm text-zinc-300 leading-relaxed">{op.resumenIA}</p>
            ) : (
              <p className="text-xs text-zinc-500 italic">
                Sube el PDF de bases para generar un resumen real de esta licitación.
              </p>
            )}
          </div>

          {/* Grid habilitantes vs alertas */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                <CheckCircle size={11} /> Habilitantes
              </h4>
              {op.habilitantes && op.habilitantes.length > 0 ? (
                <ul className="text-xs text-zinc-300 space-y-2">
                  {op.habilitantes.map((h, i) => (
                    <li key={i} className="flex gap-2">
                      <span
                        className={`mt-0.5 shrink-0 ${
                          h.cumple === true
                            ? "text-emerald-500"
                            : h.cumple === false
                            ? "text-rose-400"
                            : "text-amber-400"
                        }`}
                      >
                        {h.cumple === true ? "●" : h.cumple === false ? "✕" : "?"}
                      </span>
                      <span>
                        {h.item}
                        {h.nota && <span className="text-zinc-500"> — {h.nota}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500 italic">Sin bases analizadas aún.</p>
              )}
            </div>
            <div className="bg-rose-950/20 border border-rose-900/30 rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-rose-400 uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                <ShieldAlert size={11} /> Red Flags
              </h4>
              {op.redFlags && op.redFlags.length > 0 ? (
                <ul className="text-xs text-zinc-300 space-y-2">
                  {op.redFlags.map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-rose-400 mt-0.5 shrink-0">⚠</span> {f}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500 italic">Sin bases analizadas aún.</p>
              )}
            </div>
          </div>

          {/* Ponderaciones */}
          {op.criteriosEvaluacion && op.criteriosEvaluacion.length > 0 ? (
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em] mb-3">
                Criterios de Evaluación
              </h4>
              <div className="space-y-2">
                {op.criteriosEvaluacion.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-300">{c.nombre}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-violet-500 rounded-full"
                          style={{ width: `${c.ponderacion}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-black text-violet-300 w-8 text-right">
                        {c.ponderacion}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase mb-0.5">
                  Ponderación Típica
                </p>
                <p className="text-sm text-white font-bold">
                  Precio 50% | Experiencia 30% | Plazo 20%
                </p>
              </div>
              <span className="text-[10px] text-zinc-500 bg-zinc-800 px-2 py-1 rounded-md font-bold">
                Estándar LP/LR
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Base tipo */}
      {op.baseTipoObligatoria && (
        <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl p-4">
          <Info size={16} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-black text-amber-700 dark:text-amber-400">
              Base Tipo Obligatoria (Dictamen CGR E370752)
            </p>
            <p className="text-[11px] text-amber-600 dark:text-amber-500 mt-1">
              Este rubro tiene Base Tipo de ChileCompra. La estructura de tu propuesta
              técnica debe espejear exactamente el formato oficial.
            </p>
          </div>
        </div>
      )}

      {/* Tipo de licitación y plazos */}
      <div className="grid grid-cols-3 gap-3">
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
            value: diasHasta(op.fechaCierre) < 0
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
            className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-center"
          >
            <p className="text-[9px] font-black text-zinc-400 uppercase mb-1">{f.label}</p>
            <p className="text-base font-black text-zinc-900 dark:text-white">{f.value}</p>
            <p className="text-[10px] text-zinc-500 mt-1">{f.badge}</p>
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
    emerald: "text-emerald-600 dark:text-emerald-400",
    blue: "text-blue-600 dark:text-blue-400",
    violet: "text-violet-600 dark:text-violet-400",
    amber: "text-amber-600 dark:text-amber-400",
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {/* Progreso total */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
        <div className="flex justify-between items-center mb-2">
          <p className="text-xs font-black text-zinc-500 uppercase">
            Completitud Documental
          </p>
          <p className={`text-sm font-black ${pct >= 80 ? "text-emerald-500" : pct >= 50 ? "text-amber-500" : "text-rose-500"}`}>
            {pct}%
          </p>
        </div>
        <div className="h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500"}`}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <p className="text-[10px] text-zinc-400 mt-1">
          {checked.size} de {total} documentos confirmados
        </p>
        <p className="text-[10px] text-zinc-400 mt-2 italic">
          Checklist genérico de referencia (no específico de estas bases). Para el checklist
          real generado desde el PDF de bases, sube el documento en la pestaña &quot;Auditor IA&quot;.
        </p>
      </div>

      {secciones.map((sec) => (
        <div key={sec.titulo}>
          <h3 className={`text-[10px] font-black uppercase tracking-widest mb-2 px-1 ${colorMap[sec.color]}`}>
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
                      ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40 opacity-70"
                      : "bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 hover:border-violet-300 dark:hover:border-violet-800"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggle(item)}
                    className="w-4.5 h-4.5 rounded border-zinc-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span
                    className={`text-sm font-medium ${
                      isChecked
                        ? "line-through text-zinc-400"
                        : "text-zinc-700 dark:text-zinc-200"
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
      `Para garantizar la seriedad de la oferta de la Licitación Pública N° ${oportunidad.id}`
    );
  };

  const handleChangeEtapa = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateEtapa(oportunidad.id, e.target.value as EtapaLicitacion);
  };

  const TABS: { id: TabId; icon: React.ElementType; label: string; badge?: string }[] = [
    { id: "auditor", icon: Zap, label: "Auditor IA" },
    { id: "criterios", icon: BarChart2, label: "Criterios" },
    { id: "checklist", icon: CheckSquare, label: "Admisibilidad" },
    { id: "garantias", icon: ShieldCheck, label: "Garantías" },
    { id: "tareas", icon: ClipboardList, label: "Tareas" },
    { id: "estudio", icon: Calculator, label: "Simulador" },
    ...(oportunidad.etapaLocal === "Adjudicadas"
      ? [{ id: "pago" as TabId, icon: CreditCard, label: "Pago 30d", badge: "LEY" }]
      : []),
  ];

  const defaultCriterios = oportunidad.criteriosEvaluacion || [
    { id: "precio", nombre: "Precio", ponderacion: 50, formula: "precio_minimo" as const },
    { id: "experiencia", nombre: "Experiencia", ponderacion: 30, formula: "mayor_es_mejor" as const },
    { id: "plazo", nombre: "Plazo", ponderacion: 20, formula: "menor_es_mejor" as const },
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
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 220 }}
            className="fixed top-0 right-0 h-full w-full xl:w-[1150px] bg-zinc-50 dark:bg-[#050505] shadow-2xl z-50 flex flex-col border-l border-zinc-200 dark:border-zinc-800"
          >
            {/* ── HEADER ── */}
            <div className="flex-none p-5 lg:p-6 bg-white dark:bg-[#0A0A0A] border-b border-zinc-200 dark:border-zinc-800 shadow-sm relative">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex-1 pr-12">
                  {/* Badges de estado */}
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-mono text-[11px] font-black px-2.5 py-1 bg-zinc-900 text-white dark:bg-white dark:text-black rounded-lg">
                      {oportunidad.id}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                      <Map size={12} className="text-violet-500" /> {oportunidad.organismo}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {oportunidad.tipo}
                    </span>
                    {oportunidad.baseTipoObligatoria && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/50 text-amber-600 dark:text-amber-400">
                        Base Tipo
                      </span>
                    )}
                    {diasAlCierre <= 3 && diasAlCierre >= 0 && (
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-rose-500 text-white animate-pulse">
                        🔴 Cierra en {diasAlCierre}d
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg lg:text-xl font-black text-zinc-900 dark:text-white leading-tight">
                    {oportunidad.objeto}
                  </h2>

                  <div className="flex items-center gap-4 mt-3">
                    <div>
                      <p className="text-[9px] text-zinc-400 uppercase font-bold mb-0.5">
                        Presupuesto Oficial
                      </p>
                      <p className="font-black font-mono text-zinc-900 dark:text-white">
                        {fmtM(oportunidad.monto)}
                      </p>
                    </div>
                    <div className="w-px h-8 bg-zinc-200 dark:bg-zinc-800" />
                    <div>
                      <p className="text-[9px] text-zinc-400 uppercase font-bold mb-0.5">
                        Match Score
                      </p>
                      <div className="flex items-center gap-1.5">
                        <div className="w-16 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${oportunidad.matchScore >= 90 ? "bg-emerald-500" : "bg-violet-500"}`}
                            style={{ width: `${oportunidad.matchScore}%` }}
                          />
                        </div>
                        <span className={`text-sm font-black ${oportunidad.matchScore >= 90 ? "text-emerald-500" : "text-violet-600"}`}>
                          {oportunidad.matchScore}%
                        </span>
                      </div>
                    </div>
                    <div className="w-px h-8 bg-zinc-200 dark:bg-zinc-800" />
                    <div>
                      <p className="text-[9px] text-zinc-400 uppercase font-bold mb-0.5">
                        Cierre
                      </p>
                      <p className="text-sm font-black font-mono text-zinc-900 dark:text-white">
                        {new Date(oportunidad.fechaCierre).toLocaleDateString("es-CL")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Estado + adjudicar */}
                <div className="flex flex-col items-end gap-3 shrink-0">
                  <select
                    value={oportunidad.etapaLocal}
                    onChange={handleChangeEtapa}
                    className="bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-sm font-bold rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-violet-500"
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
                      className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-500/20"
                    >
                      <ArrowRight size={16} /> Crear Proyecto E2E
                    </button>
                  )}
                </div>
              </div>

              {/* Barra de progreso de tareas */}
              {oportunidad.tareas && oportunidad.tareas.length > 0 && (() => {
                const total = oportunidad.tareas!.length;
                const done = oportunidad.tareas!.filter((t) => t.completada).length;
                const pct = Math.round((done / total) * 100);
                return (
                  <div className="mt-4 flex items-center gap-3">
                    <p className="text-[10px] font-black text-zinc-400 uppercase shrink-0">
                      Tareas {done}/{total}
                    </p>
                    <div className="flex-1 h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-500" : "bg-amber-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-black text-zinc-400 shrink-0">{pct}%</p>
                  </div>
                );
              })()}

              {/* Botón cerrar */}
              <button
                onClick={onClose}
                className="p-2 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-full transition-colors absolute top-5 right-5"
              >
                <X size={20} />
              </button>
            </div>

            {/* ── SPLIT LAYOUT ── */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              {/* COLUMNA IZQUIERDA — ÁREA DE TRABAJO */}
              <div className="flex-1 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] flex flex-col overflow-hidden">
                {/* Tabs */}
                <div className="flex-none px-6 border-b border-zinc-200 dark:border-zinc-800 flex gap-1 overflow-x-auto custom-scrollbar bg-zinc-50/50 dark:bg-zinc-900/30">
                  {TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-1.5 py-4 px-2 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap relative ${
                        activeTab === tab.id
                          ? "border-violet-600 text-violet-600 dark:text-violet-400"
                          : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      <tab.icon size={14} /> {tab.label}
                      {tab.badge && (
                        <span className="ml-1 text-[9px] font-black bg-violet-600 text-white px-1.5 py-0.5 rounded-full">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Contenido tabs */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                  {activeTab === "auditor" && <TabAuditor op={oportunidad} />}

                  {activeTab === "criterios" && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl border border-blue-200 dark:border-blue-800">
                          <BarChart2 size={18} className="text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <h3 className="font-black text-zinc-900 dark:text-white">Criterios de Evaluación</h3>
                          <p className="text-xs text-zinc-500">
                            La suma debe ser 100% — DS 250 art. 38
                          </p>
                        </div>
                      </div>

                      {defaultCriterios.map((c) => (
                        <div
                          key={c.id}
                          className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <p className="font-black text-zinc-900 dark:text-white">{c.nombre}</p>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                {c.formula === "precio_minimo"
                                  ? "Puntaje = (Precio mínimo / Tu precio) × 100"
                                  : c.formula === "mayor_es_mejor"
                                  ? "Mayor valor → Mayor puntaje"
                                  : "Menor valor → Mayor puntaje"}
                              </p>
                            </div>
                            <span className="text-2xl font-black text-zinc-900 dark:text-white font-mono">
                              {c.ponderacion}%
                            </span>
                          </div>
                          <div className="h-2 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                c.formula === "precio_minimo"
                                  ? "bg-amber-500"
                                  : c.formula === "mayor_es_mejor"
                                  ? "bg-emerald-500"
                                  : "bg-blue-500"
                              }`}
                              style={{ width: `${c.ponderacion}%` }}
                            />
                          </div>
                        </div>
                      ))}

                      <div className="bg-zinc-900 dark:bg-zinc-950 rounded-2xl p-5 text-white border border-zinc-800">
                        <p className="text-[10px] font-black text-zinc-400 uppercase mb-3">
                          Fórmula Económica (Estándar ChileCompra)
                        </p>
                        <code className="text-sm font-mono text-violet-300 leading-relaxed block">
                          Puntaje_Econ_i = (Precio_más_bajo / Tu_precio_i) × 100
                          {"\n"}
                          Puntaje_Total = Σ (Puntaje_i × Ponderación_i / 100)
                        </code>
                        <p className="text-[10px] text-zinc-500 mt-3">
                          Ref: Ley 19.886 art. 6° + DS 250 art. 38 y 39
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === "checklist" && <TabChecklist op={oportunidad} />}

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
                            ? oportunidad.historicoOrganismo[0].montoAdjudicado * 1.12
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
              <div className="w-full lg:w-[340px] shrink-0 bg-zinc-50 dark:bg-[#050505] p-6 overflow-y-auto custom-scrollbar flex flex-col gap-6">

                {/* Timeline de fechas */}
                <div>
                  <h3 className="font-black text-zinc-900 dark:text-white text-sm uppercase tracking-wider mb-5 flex items-center gap-2">
                    <Clock size={15} className="text-blue-500" /> Fechas Críticas
                  </h3>
                  <div className="space-y-3 relative before:absolute before:inset-0 before:ml-2 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-zinc-300 dark:before:via-zinc-700 before:to-transparent">
                    {[
                      {
                        label: "Publicación",
                        date: oportunidad.fechaPublicacion,
                        color: "bg-zinc-400",
                        done: true,
                      },
                      {
                        label: "Fin Foro de Preguntas",
                        date: oportunidad.fechaPublicacion
                          ? new Date(
                              new Date(oportunidad.fechaPublicacion).getTime() +
                                6 * 24 * 60 * 60 * 1000
                            ).toISOString()
                          : undefined,
                        color: "bg-blue-500",
                        done: false,
                      },
                      {
                        label: "Cierre Recepción Ofertas",
                        date: oportunidad.fechaCierre,
                        color:
                          diasAlCierre <= 1
                            ? "bg-rose-500 animate-pulse"
                            : diasAlCierre <= 3
                            ? "bg-amber-500"
                            : "bg-rose-400",
                        done: diasAlCierre < 0,
                        urgent: diasAlCierre >= 0 && diasAlCierre <= 3,
                      },
                      {
                        label: "Apertura Técnica",
                        date: oportunidad.fechaApertura,
                        color: "bg-violet-500",
                        done: false,
                      },
                      {
                        label: "Adjudicación",
                        date: oportunidad.fechaAdjudicacion,
                        color: "bg-emerald-500",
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
                            className={`absolute left-0 top-1 w-4 h-4 rounded-full border-2 border-white dark:border-[#050505] shadow ${hito.color} z-10 shrink-0`}
                          />
                          <div
                            className={`w-full p-3 rounded-xl border shadow-sm ${
                              hito.urgent
                                ? "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40"
                                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800"
                            }`}
                          >
                            <p className={`text-xs font-bold ${hito.urgent ? "text-rose-600 dark:text-rose-400" : "text-zinc-700 dark:text-zinc-300"}`}>
                              {hito.label}
                            </p>
                            <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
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
                  <h3 className="font-black text-zinc-900 dark:text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Users size={15} className="text-violet-500" /> Equipo Asignado
                  </h3>
                  <div className="space-y-3">
                    {[
                      { initials: "JE", nombre: oportunidad.responsableTecnico || "Sin asignar", rol: "Jefe de Estudio / Técnico", color: "bg-violet-100 text-violet-700" },
                      { initials: "EC", nombre: oportunidad.responsableEconomico || "Sin asignar", rol: "Estudio Económico (APU)", color: "bg-blue-100 text-blue-700" },
                      { initials: "LA", nombre: oportunidad.responsableLegal || "Sin asignar", rol: "Legal / Administrativo", color: "bg-amber-100 text-amber-700" },
                    ].map((m) => (
                      <div key={m.rol} className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${m.color}`}
                        >
                          {m.initials}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-zinc-900 dark:text-white">
                            {m.nombre}
                          </p>
                          <p className="text-[10px] text-zinc-500">{m.rol}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upload zona */}
                <div>
                  <h3 className="font-black text-zinc-900 dark:text-white text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                    <UploadCloud size={15} className="text-zinc-400" /> Adjuntos Privados
                  </h3>
                  <div className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-6 flex flex-col items-center text-center hover:bg-zinc-100/50 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer">
                    <UploadCloud size={22} className="text-zinc-400 mb-2" />
                    <p className="text-xs font-bold text-zinc-600 dark:text-zinc-400">
                      Arrastra Planos o AutoCAD
                    </p>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      Solo visible para tu equipo
                    </p>
                  </div>
                </div>

                {/* Notas internas */}
                <div>
                  <h3 className="font-black text-zinc-900 dark:text-white text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                    <FileText size={15} className="text-zinc-400" /> Notas Internas
                  </h3>
                  <textarea
                    placeholder="Observaciones del equipo de estudios..."
                    defaultValue={oportunidad.notasInternas}
                    rows={4}
                    className="w-full px-3 py-2.5 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-medium resize-none focus:outline-none focus:ring-2 focus:ring-violet-500/50 text-zinc-700 dark:text-zinc-300"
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
