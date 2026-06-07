"use client";

/**
 * MÓDULO PROGRAMACIÓN — Carta Gantt + CPM + Curva S
 * Motor: src/lib/engines/motor-gantt.ts
 * Estándar visual: Blueprint Glass UI (CSS variables)
 */

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Calendar, ChevronLeft, Plus, Trash2, Download, AlertTriangle,
  TrendingUp, CheckCircle2, Clock, Activity, BarChart3,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MotorGantt, type Tarea, type TareaCalculada, type PuntoCurvaS } from "@/lib/engines/motor-gantt";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── Utilidades ───────────────────────────────────────────────────────────────

let _ganttUidCtr = 0;
function uid(): string { return `task_${++_ganttUidCtr}`; }

function formatFecha(d: Date): string {
  return d.toISOString().split("T")[0];
}

function parseFecha(s: string): Date {
  const d = new Date(s + "T12:00:00");
  return isNaN(d.getTime()) ? new Date() : d;
}

// Necesario: JSON.stringify serializa Date → string. Hay que revertir al cargar.
function deserializarTareas(raw: unknown[]): Tarea[] {
  return (raw as Tarea[]).map(t => ({
    ...t,
    inicio: new Date(t.inicio as unknown as string),
  }));
}

// ── Datos de ejemplo iniciales ───────────────────────────────────────────────
const TAREAS_DEMO: Tarea[] = [
  { id: "t1", nombre: "Excavación y movimiento de tierras", inicio: new Date(2026, 5, 10), duracion: 14, dependencias: [],       responsable: "J. Pérez",   avance: 100 },
  { id: "t2", nombre: "Fundaciones y hormigón armado",      inicio: new Date(2026, 5, 24), duracion: 21, dependencias: ["t1"],   responsable: "M. Rojas",   avance: 60  },
  { id: "t3", nombre: "Estructura metálica",                 inicio: new Date(2026, 6, 15), duracion: 18, dependencias: ["t2"],   responsable: "A. Soto",    avance: 10  },
  { id: "t4", nombre: "Instalaciones eléctricas",            inicio: new Date(2026, 7, 2),  duracion: 25, dependencias: ["t3"],   responsable: "C. Lagos",   avance: 0   },
  { id: "t5", nombre: "Instalaciones sanitarias",            inicio: new Date(2026, 7, 2),  duracion: 20, dependencias: ["t3"],   responsable: "R. Vidal",   avance: 0   },
  { id: "t6", nombre: "Terminaciones y pintura",             inicio: new Date(2026, 7, 27), duracion: 15, dependencias: ["t4","t5"], responsable: "L. Torres", avance: 0 },
  { id: "t7", nombre: "Entrega y recepción final",           inicio: new Date(2026, 8, 11), duracion: 5,  dependencias: ["t6"],   responsable: "ITO",        avance: 0   },
];

// ── Color por estado ─────────────────────────────────────────────────────────
function colorBarra(tarea: TareaCalculada): string {
  if (tarea.esRutaCritica) return "#DC2626"; // rojo — ruta crítica
  if (tarea.avance === 100)  return "#16A34A"; // verde — completado
  if (tarea.avance > 0)      return "#D97706"; // naranja — en progreso
  return "var(--primary)";                      // azul — planificado
}

// ── Componente Gantt SVG ─────────────────────────────────────────────────────
function GanttSVG({
  tareas,
  inicio,
  fin,
}: {
  tareas: TareaCalculada[];
  inicio: Date;
  fin: Date;
}) {
  const FILA_H = 36;
  const LABEL_W = 0; // manejamos labels fuera del SVG
  const durTotal = Math.max(1, Math.round((fin.getTime() - inicio.getTime()) / 86_400_000));
  const svgH = tareas.length * FILA_H + 40;

  // Marcas de meses
  const meses: { x: number; label: string }[] = [];
  const cur = new Date(inicio.getFullYear(), inicio.getMonth(), 1);
  while (cur <= fin) {
    const x = Math.round(((cur.getTime() - inicio.getTime()) / 86_400_000 / durTotal) * 100);
    meses.push({
      x,
      label: cur.toLocaleDateString("es-CL", { month: "short", year: "2-digit" }),
    });
    cur.setMonth(cur.getMonth() + 1);
  }

  // Hoy
  const hoy = new Date();
  const hoyX = Math.max(0, Math.min(100, Math.round(((hoy.getTime() - inicio.getTime()) / 86_400_000 / durTotal) * 100)));

  return (
    <svg
      viewBox={`0 0 100 ${svgH}`}
      preserveAspectRatio="none"
      className="w-full"
      style={{ height: svgH, display: "block" }}
    >
      {/* Fondo filas alternas */}
      {tareas.map((_, i) => (
        <rect
          key={i}
          x="0" y={i * FILA_H + 30}
          width="100" height={FILA_H}
          fill={i % 2 === 0 ? "rgba(0,0,0,0.02)" : "transparent"}
        />
      ))}

      {/* Grid vertical meses */}
      {meses.map((m, i) => (
        <g key={i}>
          <line x1={m.x} y1="0" x2={m.x} y2={svgH} stroke="var(--border-subtle)" strokeWidth="0.3" />
          <text x={m.x + 0.5} y="20" fontSize="3.5" fill="var(--text-muted)" fontFamily="DM Sans, sans-serif">
            {m.label}
          </text>
        </g>
      ))}

      {/* Línea de hoy */}
      <line x1={hoyX} y1="0" x2={hoyX} y2={svgH} stroke="#D97706" strokeWidth="0.5" strokeDasharray="2 1" />
      <text x={hoyX + 0.3} y="12" fontSize="3" fill="#D97706" fontFamily="DM Sans, sans-serif">Hoy</text>

      {/* Barras */}
      {tareas.map((t, i) => {
        const xStart = Math.round(((t.inicioTemprano.getTime() - inicio.getTime()) / 86_400_000 / durTotal) * 100);
        const xWidth = Math.max(0.8, Math.round((t.duracion / durTotal) * 100));
        const y = i * FILA_H + 30 + 6;
        const barH = FILA_H - 12;
        const fill = colorBarra(t);

        // Progreso real
        const progW = Math.round((xWidth * t.avance) / 100);

        return (
          <g key={t.id}>
            {/* Barra fondo (gris) */}
            <rect x={xStart} y={y} width={xWidth} height={barH} rx="1" fill="rgba(0,0,0,0.12)" />
            {/* Barra planificada */}
            <rect x={xStart} y={y} width={xWidth} height={barH} rx="1" fill={fill} opacity="0.35" />
            {/* Barra progreso real */}
            {progW > 0 && (
              <rect x={xStart} y={y} width={progW} height={barH} rx="1" fill={fill} opacity="0.85" />
            )}
            {/* % avance text */}
            {xWidth > 6 && (
              <text x={xStart + xWidth / 2} y={y + barH / 2 + 1.2} fontSize="3"
                textAnchor="middle" fill="white" fontFamily="JetBrains Mono, monospace" fontWeight="bold">
                {t.avance}%
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Curva S ──────────────────────────────────────────────────────────────────
function CurvaS({ puntos, avanceReal }: { puntos: PuntoCurvaS[]; avanceReal: number }) {
  if (puntos.length < 2) return null;
  const W = 400; const H = 160;
  const pad = 30;
  const gW = W - pad * 2; const gH = H - pad * 2;

  const toX = (p: PuntoCurvaS, i: number) =>
    pad + (i / (puntos.length - 1)) * gW;
  const toY = (pct: number) =>
    pad + gH - (pct / 100) * gH;

  const pathPlan = puntos.map((p, i) =>
    `${i === 0 ? "M" : "L"}${toX(p, i).toFixed(1)},${toY(p.avancePct).toFixed(1)}`
  ).join(" ");

  // Línea real: avance lineal hasta hoy
  const hoy = new Date();
  const finProyecto = puntos[puntos.length - 1].fecha;
  const inicioProyecto = puntos[0].fecha;
  const fracHoy = Math.min(1, (hoy.getTime() - inicioProyecto.getTime()) / Math.max(1, finProyecto.getTime() - inicioProyecto.getTime()));
  const xHoy = pad + fracHoy * gW;
  const yReal = toY(avanceReal);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[500px]">
      {/* Grid */}
      {[0, 25, 50, 75, 100].map(pct => {
        const y = toY(pct);
        return (
          <g key={pct}>
            <line x1={pad} y1={y} x2={W - pad} y2={y} stroke="var(--border-subtle)" strokeWidth="0.5" />
            <text x={pad - 4} y={y + 2} fontSize="7" textAnchor="end" fill="var(--text-muted)">{pct}%</text>
          </g>
        );
      })}
      {/* Curva planificada */}
      <path d={pathPlan} fill="none" stroke="var(--primary)" strokeWidth="2" />
      {/* Línea real */}
      <line x1={pad} y1={toY(0)} x2={xHoy} y2={yReal} stroke="#16A34A" strokeWidth="2" strokeDasharray="5 3" />
      {/* Punto real actual */}
      <circle cx={xHoy} cy={yReal} r="4" fill="#16A34A" />
      {/* Leyenda */}
      <circle cx={pad + 10} cy={H - 10} r="4" fill="var(--primary)" />
      <text x={pad + 18} y={H - 6} fontSize="7" fill="var(--text-muted)">Planificado</text>
      <circle cx={pad + 90} cy={H - 10} r="4" fill="#16A34A" />
      <text x={pad + 98} y={H - 6} fontSize="7" fill="var(--text-muted)">Real</text>
    </svg>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────
type Tab = "gantt" | "ruta" | "curva";

export default function ProgramacionPage() {
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [cargando, setCargando] = useState(true);
  const [tab, setTab] = useState<Tab>("gantt");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Persistencia por proyecto activo ─────────────────────────────────────────
  const { meta, proyectoId } = useProyectoActivo();

  // Cargar tareas cuando el proyecto es identificado
  useEffect(() => {
    setCargando(true);
    if (!proyectoId) {
      setTareas([]);
      setCargando(false);
      return;
    }
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_gantt`);
      if (!raw) {
        setTareas([]);
      } else {
        const { tareas: saved } = JSON.parse(raw) as { tareas?: unknown[] };
        setTareas(Array.isArray(saved) && saved.length > 0 ? deserializarTareas(saved) : []);
      }
    } catch {
      setTareas([]);
    } finally {
      setCargando(false);
    }
  }, [proyectoId]);

  // Guardar en cada cambio (solo si hay proyecto activo)
  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(
        `proyecto_${proyectoId}_gantt`,
        JSON.stringify({ tareas, savedAt: Date.now() })
      );
    } catch { /* quota exceeded */ }
  }, [tareas, proyectoId]);

  // ── Cálculo CPM ─────────────────────────────────────────────────────────────
  const calculadas: TareaCalculada[] = useMemo(() => MotorGantt.calcularFechas(tareas), [tareas]);
  const rutaCritica = useMemo(() => MotorGantt.calcularRutaCritica(calculadas), [calculadas]);
  const curvaS: PuntoCurvaS[] = useMemo(() => MotorGantt.calcularCurvaS(calculadas, 7), [calculadas]);

  const inicioProyecto = useMemo(() => {
    if (!calculadas.length) return new Date();
    return calculadas.reduce((min, t) => t.inicioTemprano < min ? t.inicioTemprano : min, calculadas[0].inicioTemprano);
  }, [calculadas]);

  const finProyecto = useMemo(() => {
    if (!calculadas.length) return new Date();
    return calculadas.reduce((max, t) => t.finTemprano > max ? t.finTemprano : max, calculadas[0].finTemprano);
  }, [calculadas]);

  const avancePonderado = useMemo(() => {
    if (!calculadas.length) return 0;
    const pesoTotal = calculadas.reduce((s, t) => s + t.duracion, 0);
    const avanceTotal = calculadas.reduce((s, t) => s + t.avance * t.duracion, 0);
    return pesoTotal > 0 ? Math.round(avanceTotal / pesoTotal) : 0;
  }, [calculadas]);

  // ── CRUD ─────────────────────────────────────────────────────────────────────
  const agregarTarea = useCallback(() => {
    const nueva: Tarea = {
      id: uid(),
      nombre: "Nueva Actividad",
      inicio: finProyecto,
      duracion: 7,
      dependencias: [],
      responsable: "",
      avance: 0,
    };
    setTareas(prev => [...prev, nueva]);
  }, [finProyecto]);

  const eliminarTarea = useCallback((id: string) => {
    setTareas(prev => prev.filter(t => t.id !== id));
  }, []);

  const actualizarTarea = useCallback(<K extends keyof Tarea>(id: string, campo: K, valor: Tarea[K]) => {
    setTareas(prev => prev.map(t => t.id === id ? { ...t, [campo]: valor } : t));
  }, []);

  // ── Exportar PDF (impresión) ─────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    window.print();
  }, []);

  // ── KPIs ─────────────────────────────────────────────────────────────────────
  const diasRestantes = Math.max(0, Math.round((finProyecto.getTime() - Date.now()) / 86_400_000));
  const tareasCompletadas = tareas.filter(t => t.avance === 100).length;

  const kpis = [
    { label: "Avance Ponderado", valor: `${avancePonderado}%`, icon: TrendingUp, color: "#16A34A" },
    { label: "Ruta Crítica",     valor: `${rutaCritica.length} tareas`, icon: AlertTriangle, color: "#DC2626" },
    { label: "Días Restantes",   valor: diasRestantes.toString(), icon: Clock, color: "#D97706" },
    { label: "Completadas",      valor: `${tareasCompletadas}/${tareas.length}`, icon: CheckCircle2, color: "var(--primary)" },
  ];

  // ── Estilos base ─────────────────────────────────────────────────────────────
  const inputSt: React.CSSProperties = {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-primary)",
    borderRadius: 8,
    padding: "4px 8px",
    fontSize: 12,
    outline: "none",
    width: "100%",
  };

  const TABS: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
    { id: "gantt", label: "Carta Gantt",  icon: Calendar },
    { id: "ruta",  label: "Ruta Crítica", icon: AlertTriangle },
    { id: "curva", label: "Curva S",      icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen pb-24" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* ── HEADER ────────────────────────────────────────────────────────────── */}
      <div
        className="sticky top-0 z-30 flex items-center justify-between px-6 py-3 border-b"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)", backdropFilter: "blur(12px)" }}
      >
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:opacity-70"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
          >
            <ChevronLeft size={12} /> Dashboard
          </Link>
          <div className="h-3 w-px" style={{ background: "var(--border-default)" }} />
          <div className="flex items-center gap-2">
            <Calendar size={14} style={{ color: "var(--primary)" }} />
            <span className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-primary)" }}>
              Programación de Obra
            </span>
            <span
              className="px-2 py-0.5 rounded text-[9px] font-black uppercase"
              style={{ background: "rgba(45,107,228,0.15)", color: "var(--primary)" }}
            >
              CPM v1
            </span>
            {meta?.nombre && (
              <span className="text-[10px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                · {meta.nombre}
              </span>
            )}
            {!proyectoId && (
              <span
                className="px-2 py-0.5 rounded text-[9px] font-black uppercase"
                style={{ background: "rgba(217,119,6,0.15)", color: "#D97706" }}
              >
                Sin proyecto activo
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={agregarTarea}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <Plus size={12} /> Agregar Tarea
          </button>
          <button
            onClick={exportarPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
          >
            <Download size={12} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="px-6 py-6 space-y-6">

        {/* ── KPIs ──────────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {kpis.map((k, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="p-4 rounded-xl border"
              style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <k.icon size={14} style={{ color: k.color }} />
                <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                  {k.label}
                </span>
              </div>
              <p className="text-xl font-black" style={{ color: k.color, fontFamily: "JetBrains Mono, monospace" }}>
                {k.valor}
              </p>
            </motion.div>
          ))}
        </div>

        {/* ── TABS ──────────────────────────────────────────────────────────────── */}
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}
        >
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex-1 justify-center"
              style={
                tab === t.id
                  ? { background: "var(--primary)", color: "#fff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              <t.icon size={12} />
              {t.label}
            </button>
          ))}
        </div>

        {/* ── CONTENIDO TABS ──────────────────────────────────────────────────────── */}
        <AnimatePresence mode="wait">

          {/* ── TAB: GANTT ──────────────────────────────────────────────────────── */}
          {tab === "gantt" && (
            <motion.div key="gantt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div
                className="rounded-xl border overflow-hidden"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                {/* Encabezado tabla */}
                <div
                  className="grid text-[9px] font-black uppercase tracking-widest px-4 py-3 border-b"
                  style={{
                    gridTemplateColumns: "2fr 0.8fr 0.6fr 0.7fr 0.7fr 0.8fr 0.5fr",
                    background: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-muted)",
                  }}
                >
                  <span>Actividad</span>
                  <span>Inicio</span>
                  <span>Días</span>
                  <span>Responsable</span>
                  <span>Avance %</span>
                  <span>Dependencias</span>
                  <span></span>
                </div>

                {/* Filas de tareas */}
                {calculadas.map((t, i) => (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                    className="grid items-center px-4 py-2.5 border-b transition-all hover:bg-[rgba(45,107,228,0.04)]"
                    style={{
                      gridTemplateColumns: "2fr 0.8fr 0.6fr 0.7fr 0.7fr 0.8fr 0.5fr",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {/* Nombre */}
                    <div className="flex items-center gap-2">
                      {t.esRutaCritica && (
                        <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#DC2626" }} />
                      )}
                      <input
                        value={t.nombre}
                        onChange={e => actualizarTarea(t.id, "nombre", e.target.value)}
                        style={{ ...inputSt, fontWeight: 600 }}
                        placeholder="Nombre actividad..."
                      />
                    </div>

                    {/* Inicio */}
                    <input
                      type="date"
                      value={formatFecha(t.inicio)}
                      onChange={e => actualizarTarea(t.id, "inicio", parseFecha(e.target.value))}
                      style={inputSt}
                    />

                    {/* Duración */}
                    <input
                      type="number"
                      min="1"
                      value={t.duracion}
                      onChange={e => actualizarTarea(t.id, "duracion", Math.max(1, Number(e.target.value)))}
                      style={{ ...inputSt, textAlign: "center" }}
                    />

                    {/* Responsable */}
                    <input
                      value={t.responsable ?? ""}
                      onChange={e => actualizarTarea(t.id, "responsable", e.target.value)}
                      style={inputSt}
                      placeholder="Responsable..."
                    />

                    {/* Avance */}
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0" max="100" step="5"
                        value={t.avance}
                        onChange={e => actualizarTarea(t.id, "avance", Number(e.target.value))}
                        className="flex-1 accent-blue-500"
                        style={{ minWidth: 0 }}
                      />
                      <span
                        className="text-[10px] font-black w-8 text-right"
                        style={{ color: "var(--text-secondary)", fontFamily: "JetBrains Mono" }}
                      >
                        {t.avance}%
                      </span>
                    </div>

                    {/* Dependencias */}
                    <input
                      value={t.dependencias.join(",")}
                      onChange={e =>
                        actualizarTarea(t.id, "dependencias",
                          e.target.value.split(",").map(s => s.trim()).filter(Boolean))
                      }
                      style={{ ...inputSt, fontSize: 10 }}
                      placeholder="t1,t2..."
                    />

                    {/* Eliminar */}
                    <button
                      onClick={() => eliminarTarea(t.id)}
                      className="p-1.5 rounded-lg transition-all hover:bg-red-500/10 flex items-center justify-center"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </motion.div>
                ))}

                {!cargando && tareas.length === 0 && (
                  <div className="py-16 text-center space-y-3">
                    <Activity size={36} className="mx-auto opacity-20" style={{ color: "var(--text-muted)" }} />
                    {!proyectoId ? (
                      <>
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: "#D97706" }}>
                          Selecciona un proyecto activo
                        </p>
                        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          Ve a Proyectos y activa uno para comenzar la programación
                        </p>
                        <Link
                          href="/dashboard/proyectos"
                          className="inline-block mt-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
                          style={{ background: "var(--primary)", color: "#fff" }}
                        >
                          Ir a Proyectos →
                        </Link>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                          Programación en blanco
                        </p>
                        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          Agrega la primera actividad para que el motor CPM calcule la ruta crítica
                        </p>
                        <button
                          onClick={agregarTarea}
                          className="inline-flex items-center gap-2 mt-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
                          style={{ background: "var(--primary)", color: "#fff" }}
                        >
                          <Plus size={12} /> Agregar Primera Tarea
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* ── Diagrama Gantt SVG ─────────────────────────────────────────────── */}
              {calculadas.length > 0 && (
                <div
                  className="mt-6 rounded-xl border overflow-hidden"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                >
                  <div
                    className="px-4 py-3 border-b flex items-center justify-between"
                    style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                      Diagrama de Barras
                    </span>
                    <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-widest">
                      <div className="flex items-center gap-1.5">
                        <div className="w-3 h-2 rounded-sm" style={{ background: "#DC2626" }} />
                        <span style={{ color: "var(--text-muted)" }}>Ruta Crítica</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-3 h-2 rounded-sm" style={{ background: "#16A34A" }} />
                        <span style={{ color: "var(--text-muted)" }}>Completado</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-3 h-2 rounded-sm" style={{ background: "var(--primary)" }} />
                        <span style={{ color: "var(--text-muted)" }}>Planificado</span>
                      </div>
                    </div>
                  </div>

                  {/* Labels + Barras en paralelo */}
                  <div className="flex overflow-x-auto">
                    {/* Labels lado izquierdo */}
                    <div className="flex-shrink-0 w-48 border-r" style={{ borderColor: "var(--border-subtle)" }}>
                      <div className="h-[46px] px-4 flex items-end pb-2">
                        <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Actividad</span>
                      </div>
                      {calculadas.map(t => (
                        <div
                          key={t.id}
                          className="h-9 px-4 flex items-center border-t"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <span
                            className="text-[9px] font-bold truncate"
                            style={{
                              color: t.esRutaCritica ? "#DC2626" : "var(--text-primary)",
                              fontWeight: t.esRutaCritica ? 900 : 600,
                            }}
                          >
                            {t.nombre}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* SVG Gantt */}
                    <div className="flex-1 min-w-[500px] p-3">
                      <GanttSVG tareas={calculadas} inicio={inicioProyecto} fin={finProyecto} />
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ── TAB: RUTA CRÍTICA ────────────────────────────────────────────────── */}
          {tab === "ruta" && (
            <motion.div key="ruta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div
                className="rounded-xl border overflow-hidden"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                <div
                  className="px-5 py-4 border-b flex items-center gap-2"
                  style={{ background: "rgba(220,38,38,0.06)", borderColor: "var(--border-subtle)" }}
                >
                  <AlertTriangle size={15} style={{ color: "#DC2626" }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: "#DC2626" }}>
                    Ruta Crítica — {rutaCritica.length} tarea(s) sin holgura
                  </span>
                </div>

                {calculadas.filter(t => t.esRutaCritica).map((t, i) => (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
                    className="grid items-center gap-4 px-5 py-4 border-b"
                    style={{ gridTemplateColumns: "1fr auto auto auto auto auto", borderColor: "var(--border-subtle)" }}
                  >
                    <div>
                      <p className="text-sm font-black" style={{ color: "#DC2626" }}>{t.nombre}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                        Responsable: {t.responsable || "—"}
                      </p>
                    </div>
                    <Kpi label="ES" value={formatFecha(t.inicioTemprano)} />
                    <Kpi label="EF" value={formatFecha(t.finTemprano)} />
                    <Kpi label="LS" value={formatFecha(t.inicioTardio)} />
                    <Kpi label="LF" value={formatFecha(t.finTardio)} />
                    <Kpi label="Holgura" value={`${t.holgura}d`} highlight />
                  </motion.div>
                ))}

                {rutaCritica.length === 0 && (
                  <div className="py-12 text-center">
                    <CheckCircle2 size={32} className="mx-auto mb-3 opacity-40" style={{ color: "#16A34A" }} />
                    <p className="text-xs font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                      No hay ruta crítica detectada — agrega tareas con dependencias
                    </p>
                  </div>
                )}

                {/* Todas las tareas con holgura */}
                <div className="px-5 py-4 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                  <p className="text-[9px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
                    Resumen de Holguras
                  </p>
                  <div className="space-y-2">
                    {calculadas
                      .filter(t => !t.esRutaCritica)
                      .sort((a, b) => a.holgura - b.holgura)
                      .map(t => (
                        <div key={t.id} className="flex items-center gap-3">
                          <div
                            className="flex-1 h-1.5 rounded-full overflow-hidden"
                            style={{ background: "var(--bg-elevated)" }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, (t.holgura / 30) * 100)}%`,
                                background: t.holgura < 5 ? "#D97706" : "var(--primary)",
                              }}
                            />
                          </div>
                          <span className="text-[10px] w-40 truncate" style={{ color: "var(--text-secondary)" }}>{t.nombre}</span>
                          <span
                            className="text-[10px] font-black w-10 text-right"
                            style={{ color: t.holgura < 5 ? "#D97706" : "var(--text-muted)", fontFamily: "JetBrains Mono" }}
                          >
                            +{t.holgura}d
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── TAB: CURVA S ─────────────────────────────────────────────────────── */}
          {tab === "curva" && (
            <motion.div key="curva" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
              <div
                className="rounded-xl border p-6"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <TrendingUp size={15} style={{ color: "var(--primary)" }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-primary)" }}>
                    Curva S — Avance Planificado vs Real
                  </span>
                </div>

                <div className="flex justify-center">
                  <CurvaS puntos={curvaS} avanceReal={avancePonderado} />
                </div>

                {/* Tabla puntos clave */}
                <div className="mt-6 pt-6 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                  <p className="text-[9px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
                    Puntos Clave de la Curva
                  </p>
                  <div
                    className="grid text-[9px] font-black uppercase tracking-widest px-4 py-2 rounded-lg mb-2"
                    style={{ gridTemplateColumns: "1fr 1fr", background: "var(--bg-elevated)", color: "var(--text-muted)" }}
                  >
                    <span>Fecha</span>
                    <span>Avance Planificado</span>
                  </div>
                  <div className="space-y-1">
                    {curvaS
                      .filter((_, i, arr) => i === 0 || i === Math.floor(arr.length / 4) || i === Math.floor(arr.length / 2) || i === Math.floor(3 * arr.length / 4) || i === arr.length - 1)
                      .map((p, i) => (
                        <div
                          key={i}
                          className="grid px-4 py-2 rounded-lg text-[10px]"
                          style={{ gridTemplateColumns: "1fr 1fr", background: i % 2 === 0 ? "var(--bg-elevated)" : "transparent" }}
                        >
                          <span style={{ color: "var(--text-secondary)" }}>{formatFecha(p.fecha)}</span>
                          <span style={{ color: "var(--primary)", fontFamily: "JetBrains Mono", fontWeight: 700 }}>
                            {p.avancePct.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Mini componente KPI inline ───────────────────────────────────────────────
function Kpi({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="text-center min-w-[72px]">
      <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{label}</p>
      <p
        className="text-[11px] font-black mt-0.5"
        style={{
          color: highlight ? "#DC2626" : "var(--text-secondary)",
          fontFamily: "JetBrains Mono, monospace",
        }}
      >
        {value}
      </p>
    </div>
  );
}
