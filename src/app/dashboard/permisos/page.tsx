"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, ChevronLeft, Plus, Trash2, CheckCircle2,
  Clock, AlertTriangle, XCircle, FileText, Building2,
  Scale, MapPin, ChevronDown, ChevronUp,
} from "lucide-react";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── Tipos ────────────────────────────────────────────────────────────────────

type EstadoTramite = "pendiente" | "en_tramitacion" | "aprobado" | "rechazado";

interface Tramite {
  id: string;
  nombre: string;
  entidad: string;
  estado: EstadoTramite;
  fechaIngreso: string;
  fechaVencimiento: string;
  numero: string;
  notas: string;
}

let _uid = 0;
function uid() { return `tramite_${Date.now()}_${++_uid}`; }

// ── Configuración visual ─────────────────────────────────────────────────────

const ESTADOS: Record<EstadoTramite, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  pendiente:       { label: "Pendiente",        color: "#D97706", bg: "rgba(217,119,6,0.12)",    icon: Clock },
  en_tramitacion:  { label: "En Tramitación",   color: "#2D6BE4", bg: "rgba(45,107,228,0.12)",   icon: FileText },
  aprobado:        { label: "Aprobado",          color: "#16A34A", bg: "rgba(22,163,74,0.12)",    icon: CheckCircle2 },
  rechazado:       { label: "Rechazado",         color: "#DC2626", bg: "rgba(220,38,38,0.12)",    icon: XCircle },
};

const ENTIDADES = ["DOM", "SEC", "SEREMI MINVU", "SEREMI Salud", "SASIPA", "Dirección de Obras", "SII", "Otra"];

const TRAMITES_TIPO = [
  "Permiso de Edificación (F.15-1)",
  "Recepción Final de Obras (F.15)",
  "Certificado de Informaciones Previas (CIP)",
  "Permiso SEC — Instalaciones Eléctricas",
  "Permiso SEC — Gas",
  "Anteproyecto DOM",
  "Certificado de Número Municipal",
  "Informe Sanitario",
  "Otro trámite",
];

function nuevaTramite(): Tramite {
  return {
    id: uid(),
    nombre: "Permiso de Edificación (F.15-1)",
    entidad: "DOM",
    estado: "pendiente",
    fechaIngreso: new Date().toISOString().split("T")[0],
    fechaVencimiento: "",
    numero: "",
    notas: "",
  };
}

// ── Componente principal ─────────────────────────────────────────────────────

export default function PermisosPage() {
  const { meta, proyectoId } = useProyectoActivo();
  const [tramites, setTramites] = useState<Tramite[]>([]);
  const [cargando, setCargando] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);

  // Persistencia
  useEffect(() => {
    setCargando(true);
    if (!proyectoId) { setCargando(false); return; }
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_permisos`);
      setTramites(raw ? (JSON.parse(raw) as Tramite[]) : []);
    } catch { setTramites([]); }
    finally { setCargando(false); }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try { localStorage.setItem(`proyecto_${proyectoId}_permisos`, JSON.stringify(tramites)); }
    catch { /* quota */ }
  }, [tramites, proyectoId]);

  const agregar = useCallback(() => {
    const t = nuevaTramite();
    setTramites(prev => [...prev, t]);
    setExpandido(t.id);
  }, []);

  const actualizar = useCallback(<K extends keyof Tramite>(id: string, campo: K, valor: Tramite[K]) => {
    setTramites(prev => prev.map(t => t.id === id ? { ...t, [campo]: valor } : t));
  }, []);

  const eliminar = useCallback((id: string) => {
    setTramites(prev => prev.filter(t => t.id !== id));
    setExpandido(null);
  }, []);

  // KPIs
  const kpis = [
    { label: "Total Trámites",   valor: tramites.length,                                            color: "var(--primary)" },
    { label: "Aprobados",        valor: tramites.filter(t => t.estado === "aprobado").length,        color: "#16A34A"        },
    { label: "En Tramitación",   valor: tramites.filter(t => t.estado === "en_tramitacion").length,  color: "#2D6BE4"        },
    { label: "Pendientes",       valor: tramites.filter(t => t.estado === "pendiente").length,       color: "#D97706"        },
  ];

  return (
    <div className="min-h-screen p-4 md:p-8 pb-24" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* Header */}
      <div className="flex items-center gap-3 mb-8 flex-wrap">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
        >
          <ChevronLeft size={14} /> Dashboard
        </Link>
        <div className="h-4 w-px" style={{ background: "var(--border-default)" }} />
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} style={{ color: "#16A34A" }} />
          <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            Permisos y Normativa
          </span>
          {meta?.nombre && (
            <span className="text-[10px] font-semibold" style={{ color: "var(--text-secondary)" }}>
              · {meta.nombre}
            </span>
          )}
        </div>
      </div>

      {/* Título + acción */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
            Tracker de Trámites
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            DOM · SEC · SEREMI · Recepción Final — estado en tiempo real por proyecto
          </p>
        </div>
        <button
          onClick={agregar}
          disabled={!proyectoId}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--primary)", color: "#fff" }}
        >
          <Plus size={13} /> Nuevo Trámite
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="p-4 rounded-xl border"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>{k.label}</p>
            <p className="text-2xl font-black" style={{ color: k.color, fontFamily: "JetBrains Mono, monospace" }}>{k.valor}</p>
          </motion.div>
        ))}
      </div>

      {/* Sin proyecto activo */}
      {!cargando && !proyectoId && (
        <div className="py-16 text-center rounded-xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <AlertTriangle size={36} className="mx-auto mb-4 opacity-30" style={{ color: "#D97706" }} />
          <p className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "#D97706" }}>Sin proyecto activo</p>
          <p className="text-[11px] mb-4" style={{ color: "var(--text-muted)" }}>Activa un proyecto para gestionar sus trámites</p>
          <Link
            href="/dashboard/proyectos"
            className="inline-block px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            Ir a Proyectos →
          </Link>
        </div>
      )}

      {/* Lista vacía con proyecto */}
      {!cargando && proyectoId && tramites.length === 0 && (
        <div className="py-16 text-center rounded-xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <ShieldCheck size={36} className="mx-auto mb-4 opacity-20" style={{ color: "var(--text-muted)" }} />
          <p className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>Sin trámites registrados</p>
          <p className="text-[11px] mb-4" style={{ color: "var(--text-muted)" }}>Agrega el primer trámite — DOM, SEC o Recepción Final</p>
          <button
            onClick={agregar}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <Plus size={12} /> Agregar Primer Trámite
          </button>
        </div>
      )}

      {/* Lista de trámites */}
      <div className="space-y-2">
        <AnimatePresence>
          {tramites.map((t, i) => {
            const est = ESTADOS[t.estado];
            const EIcon = est.icon;
            const isOpen = expandido === t.id;

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ delay: i * 0.03 }}
                className="rounded-xl border overflow-hidden"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                {/* Fila resumen (siempre visible) */}
                <div
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[rgba(45,107,228,0.03)] transition-colors"
                  onClick={() => setExpandido(isOpen ? null : t.id)}
                >
                  {/* Estado badge */}
                  <div
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg flex-shrink-0"
                    style={{ background: est.bg }}
                  >
                    <EIcon size={11} style={{ color: est.color }} />
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: est.color }}>
                      {est.label}
                    </span>
                  </div>

                  {/* Nombre + entidad */}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--text-primary)" }}>{t.nombre}</p>
                    <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{t.entidad}{t.numero ? ` · N° ${t.numero}` : ""}</p>
                  </div>

                  {/* Fecha */}
                  {t.fechaIngreso && (
                    <span className="text-[9px] flex-shrink-0" style={{ color: "var(--text-muted)", fontFamily: "JetBrains Mono" }}>
                      {t.fechaIngreso}
                    </span>
                  )}

                  {isOpen ? <ChevronUp size={14} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />}
                </div>

                {/* Formulario expandido */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-1 border-t grid grid-cols-2 md:grid-cols-3 gap-3" style={{ borderColor: "var(--border-subtle)" }}>

                        {/* Nombre */}
                        <div className="col-span-2 md:col-span-2 flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Trámite</label>
                          <select
                            value={t.nombre}
                            onChange={e => actualizar(t.id, "nombre", e.target.value)}
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          >
                            {TRAMITES_TIPO.map(n => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>

                        {/* Estado */}
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Estado</label>
                          <select
                            value={t.estado}
                            onChange={e => actualizar(t.id, "estado", e.target.value as EstadoTramite)}
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: ESTADOS[t.estado].color }}
                          >
                            {(Object.entries(ESTADOS) as [EstadoTramite, typeof ESTADOS[EstadoTramite]][]).map(([k, v]) => (
                              <option key={k} value={k}>{v.label}</option>
                            ))}
                          </select>
                        </div>

                        {/* Entidad */}
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Entidad</label>
                          <select
                            value={t.entidad}
                            onChange={e => actualizar(t.id, "entidad", e.target.value)}
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          >
                            {ENTIDADES.map(e => <option key={e} value={e}>{e}</option>)}
                          </select>
                        </div>

                        {/* N° Resolución */}
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>N° Resolución / Expediente</label>
                          <input
                            value={t.numero}
                            onChange={e => actualizar(t.id, "numero", e.target.value)}
                            placeholder="Ej: 2024-000123"
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          />
                        </div>

                        {/* Fecha ingreso */}
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Fecha Ingreso</label>
                          <input
                            type="date"
                            value={t.fechaIngreso}
                            onChange={e => actualizar(t.id, "fechaIngreso", e.target.value)}
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          />
                        </div>

                        {/* Fecha vencimiento */}
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Fecha Vencimiento / Plazo</label>
                          <input
                            type="date"
                            value={t.fechaVencimiento}
                            onChange={e => actualizar(t.id, "fechaVencimiento", e.target.value)}
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          />
                        </div>

                        {/* Notas */}
                        <div className="col-span-2 md:col-span-3 flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Notas</label>
                          <textarea
                            value={t.notas}
                            onChange={e => actualizar(t.id, "notas", e.target.value)}
                            rows={2}
                            placeholder="Observaciones, contacto, documentos pendientes..."
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none resize-none"
                            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
                          />
                        </div>

                        {/* Eliminar */}
                        <div className="col-span-2 md:col-span-3 flex justify-end">
                          <button
                            onClick={() => eliminar(t.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all hover:bg-red-500/10"
                            style={{ color: "#DC2626" }}
                          >
                            <Trash2 size={11} /> Eliminar Trámite
                          </button>
                        </div>

                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Referencia normativa */}
      {tramites.length > 0 && (
        <div className="mt-6 p-4 rounded-xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <div className="flex flex-wrap gap-4">
            {[
              { icon: FileText, label: "OGUC 2026",        href: "/dashboard/normativas" },
              { icon: Scale,    label: "NCh 353",          href: "/dashboard/normativas" },
              { icon: Building2,label: "DOM / SEC",        href: "/dashboard/normativas" },
              { icon: MapPin,   label: "Normas Chilenas",  href: "/dashboard/normativas" },
            ].map(({ icon: Icon, label, href }) => (
              <Link
                key={label}
                href={href}
                className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest transition-all hover:opacity-70"
                style={{ color: "var(--primary)" }}
              >
                <Icon size={11} /> {label} →
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
