"use client";

/**
 * INSTALACIÓN SANITARIA — NCh 2485:2006 + RIDDA DS N°50
 * Motor: hunterQmp (curva Hunter UEH) · calcVelocidad (Hazen-Williams área)
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass con presión de entrada inline
 * — Tabla artefactos: thead #0F172A, filas h-9 compactas, spreadsheet inputs
 * — Flash-on-change (#16A34A, 420ms) en uehTotal + qmpDisplay al cambiar cantidad
 * — Advertencia prominente si inodoro fluxor (UEH=6 vs cisterna UEH=3)
 * — RESUMEN DE DEMANDA bottom-line autoritario oscuro
 */

import React, { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Droplets, Plus, Trash2, Download, Eye, Info,
  CheckCircle2, AlertTriangle, FileText, ChevronLeft,
  TrendingUp, Activity, Gauge, Shield,
} from "lucide-react";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import { useMemoExport } from "@/hooks/useMemoExport";

// ── NCh 2485 — Agua Potable Interior, RIDDA ──────────────────────────────────
// PRESERVADO INTACTO: hunterQmp y calcVelocidad son el motor normativo.

const ARTEFACTOS_DEF = [
  { tipo: "Lavamanos",          ueh: 1.0, qiL: 0.10 },
  { tipo: "Ducha",              ueh: 2.0, qiL: 0.15 },
  { tipo: "Tina",               ueh: 3.0, qiL: 0.20 },
  { tipo: "Inodoro cisterna",   ueh: 3.0, qiL: 0.10 },
  { tipo: "Inodoro fluxor",     ueh: 6.0, qiL: 1.00 },
  { tipo: "Lavaplatos simple",  ueh: 2.0, qiL: 0.15 },
  { tipo: "Lavaplatos doble",   ueh: 3.0, qiL: 0.20 },
  { tipo: "Lavadora",           ueh: 3.0, qiL: 0.20 },
  { tipo: "Lavarropa",          ueh: 2.0, qiL: 0.15 },
  { tipo: "Urinario",           ueh: 2.0, qiL: 0.15 },
];

const DIAMETROS = [13, 19, 25, 32, 40, 50, 63, 75, 100]; // mm — NCh 2485
const VEL_MAX  = 2.0;  // m/s — NCh 2485 Art. 5.1.1
const PRES_MIN = 7.0;  // mca — RIDDA Art. 3.3

/** Curva de Hunter simplificada — NCh 2485 Tabla 4 */
function hunterQmp(ueh: number): number {
  if (ueh <= 0)   return 0;
  if (ueh <= 1)   return 0.06;
  if (ueh <= 2)   return 0.10;
  if (ueh <= 4)   return 0.15;
  if (ueh <= 6)   return 0.20;
  if (ueh <= 10)  return 0.25;
  if (ueh <= 15)  return 0.32;
  if (ueh <= 20)  return 0.38;
  if (ueh <= 30)  return 0.48;
  if (ueh <= 40)  return 0.56;
  if (ueh <= 60)  return 0.70;
  if (ueh <= 80)  return 0.82;
  if (ueh <= 100) return 0.95;
  return 0.95 + (ueh - 100) * 0.005;
}

/** Velocidad por sección circular — Hazen-Williams (simplificado área) */
function calcVelocidad(qLs: number, dMm: number): number {
  const dM  = dMm / 1000;
  const area = Math.PI * dM * dM / 4;
  return (qLs / 1000) / area; // m/s
}

interface Artefacto {
  id: string;
  tipo: string;
  ueh: number;
  qiL: number;
  cantidad: number;
}

let nextId = 1;
const gid = () => `s${nextId++}`;

// ── Estilos compartidos ──────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "var(--text-primary)",
  width: "100%",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
};

/** Celda calculada con flash verde */
function FlashCell({
  value, flash, color = "#22D3EE", suffix = "",
}: {
  value: string; flash: boolean; color?: string; suffix?: string;
}) {
  return (
    <span style={{
      fontFamily: MONO, fontSize: "11px", fontWeight: 700,
      color: flash ? "#16A34A" : color,
      transition: "color 350ms ease",
      display: "block", textAlign: "right", letterSpacing: "0.01em",
    }}>
      {value}{suffix}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

interface SanitarioEstado { artefactos: Artefacto[]; presionEntrada: number; }
const ESTADO_INICIAL_SANITARIO: SanitarioEstado = {
  artefactos: [
    { id: gid(), tipo: "Lavamanos",         ueh: 1.0, qiL: 0.10, cantidad: 3 },
    { id: gid(), tipo: "Ducha",             ueh: 2.0, qiL: 0.15, cantidad: 2 },
    { id: gid(), tipo: "Inodoro cisterna",  ueh: 3.0, qiL: 0.10, cantidad: 2 },
    { id: gid(), tipo: "Lavaplatos simple", ueh: 2.0, qiL: 0.15, cantidad: 1 },
    { id: gid(), tipo: "Lavadora",          ueh: 3.0, qiL: 0.20, cantidad: 1 },
  ],
  presionEntrada: 20,
};

export default function SanitarioPage() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [flashIds,    setFlashIds]    = useState<Set<string>>(new Set());
  const { requirePro } = useProGate();
  const { exportPdf: exportarPDF, exporting: exportingPDF } = useMemoExport("sanitario");

  // ── Persistencia — Firestore via estadoHerramientaService ─────────────────
  const { proyectoId } = useProyectoActivo();
  const { estado, setEstado } =
    useEstadoHerramienta<SanitarioEstado>(proyectoId, "sanitario", ESTADO_INICIAL_SANITARIO);
  const { artefactos, presionEntrada } = estado;

  const setArtefactos = useCallback(
    (fn: Artefacto[] | ((p: Artefacto[]) => Artefacto[])) =>
      setEstado(prev => ({ ...prev, artefactos: typeof fn === "function" ? fn(prev.artefactos) : fn })),
    [setEstado]
  );
  const setPresionEntrada = useCallback(
    (n: number) => setEstado(prev => ({ ...prev, presionEntrada: n })),
    [setEstado]
  );

  // ── Totales (INTACTO) ─────────────────────────────────────────────────────
  const totales = useMemo(() => {
    const totalUEH = artefactos.reduce((s, a) => s + a.ueh * a.cantidad, 0);
    const totalQi  = artefactos.reduce((s, a) => s + a.qiL * a.cantidad, 0);
    const qmp      = hunterQmp(totalUEH);
    return { totalUEH, totalQi, qmp };
  }, [artefactos]);

  // ── Selección de diámetro de arranque (INTACTO) ───────────────────────────
  const dArranque  = DIAMETROS.find(d => calcVelocidad(totales.qmp, d) <= VEL_MAX) ?? 25;
  const velArranque = calcVelocidad(totales.qmp, dArranque);
  const cumplePresion = presionEntrada >= PRES_MIN;

  // ── Advertencia fluxor (UEH=6 vs cisterna UEH=3 — error crítico frecuente)
  const tieneFluxor = artefactos.some(a => a.tipo === "Inodoro fluxor");

  // ── Acciones ─────────────────────────────────────────────────────────────
  const addArtefacto = (tipo: string) => {
    const def = ARTEFACTOS_DEF.find(a => a.tipo === tipo) ?? ARTEFACTOS_DEF[0];
    setArtefactos(prev => [...prev, { id: gid(), ...def, cantidad: 1 }]);
  };

  /** updateCantidad: actualiza + dispara flash */
  const updateCantidad = (id: string, cantidad: number) => {
    setArtefactos(prev => prev.map(a => a.id === id ? { ...a, cantidad } : a));
    setFlashIds(prev => new Set(prev).add(id));
    setTimeout(() => {
      setFlashIds(prev => { const n = new Set(prev); n.delete(id); return n; });
    }, 420);
  };

  const removeArtefacto = (id: string) =>
    setArtefactos(prev => prev.filter(a => a.id !== id));

  // ── Exportar Word (INTACTO) ───────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre: "Proyecto", ubicacion: "Sin especificar",
          propietario: "Propietario", proyectista: "Profesional Responsable",
          fecha, revision: "0", destinoEdificacion: "Edificación",
        },
        especialidad: "sanitario",
        normativaAplicable: ["NCh 2485:2006", "RIDDA — DS N°50"],
        descripcionProyecto:
          `Cálculo hidráulico de instalación de agua potable interior por Método Hunter (UEH). ` +
          `Total artefactos: ${artefactos.length}. UEH totales: ${totales.totalUEH.toFixed(1)}. ` +
          `Caudal simultáneo Hunter: ${totales.qmp.toFixed(3)} l/s. Diámetro arranque: DN ${dArranque} mm.`,
        parametrosDiseno: {
          "Método de cálculo":   "Hunter (NCh 2485 Tabla 4)",
          "Velocidad máxima":    `${VEL_MAX} m/s`,
          "Presión mínima RIDDA":`${PRES_MIN} mca`,
          "Presión de entrada":  `${presionEntrada} mca`,
        },
        resultadosCalculo: [
          { descripcion: "UEH Totales",                    valor: totales.totalUEH.toFixed(1), unidad: "UEH",  limiteNormativo: "—",              normativa: "NCh 2485 Tabla 4",    cumple: true },
          { descripcion: "Caudal Simultáneo Hunter (Qmp)", valor: totales.qmp.toFixed(3),      unidad: "l/s",  limiteNormativo: "—",              normativa: "NCh 2485 Art. 4.2",   cumple: true },
          { descripcion: `DN arranque — DN ${dArranque}`,  valor: velArranque.toFixed(3),      unidad: "m/s",  limiteNormativo: `≤ ${VEL_MAX} m/s`, normativa: "NCh 2485 Art. 5.1.1", cumple: velArranque <= VEL_MAX },
          { descripcion: "Presión residual en red",         valor: String(presionEntrada),      unidad: "mca",  limiteNormativo: `≥ ${PRES_MIN} mca`, normativa: "RIDDA Art. 3.3",       cumple: cumplePresion },
          ...artefactos.map(a => ({
            descripcion: `${a.tipo} × ${a.cantidad}`, valor: (a.ueh * a.cantidad).toFixed(1),
            unidad: "UEH", limiteNormativo: "—", normativa: "NCh 2485 Tabla 4", cumple: true,
          })),
        ],
        conclusiones: cumplePresion
          ? `La instalación cumple los requisitos normativos. Caudal de diseño: ${totales.qmp.toFixed(3)} l/s. DN arranque: DN ${dArranque} mm · V = ${velArranque.toFixed(2)} m/s. Presión entrada: ${presionEntrada} mca ≥ ${PRES_MIN} mca RIDDA.`
          : `OBSERVACIÓN: Presión de entrada ${presionEntrada} mca insuficiente (mín. ${PRES_MIN} mca RIDDA). Verificar red pública o instalar grupo de presión.`,
      },
      `MemoriaCalculo_Sanitario_${fecha.replace(/\//g, "-")}`
    );
  }, [artefactos, totales, dArranque, velArranque, presionEntrada, cumplePresion]);

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen pb-32" style={{ background: "#F4F6F9", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ══ TOPBAR — sticky Blueprint Glass ═══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{
          height: "52px",
          background: "var(--bg-surface)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ color: "var(--text-muted)" }}>
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "#CBD5E1" }}>/</span>
          <div className="flex items-center gap-2 min-w-0">
            <Droplets size={12} style={{ color: "#0891B2", flexShrink: 0 }} />
            <span className="text-[11px] font-black truncate" style={{ color: "var(--text-primary)" }}>
              Sanitario Agua Potable
            </span>
            <span className="hidden sm:inline text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
              style={{ background: "rgba(8,145,178,0.10)", color: "#0E7490" }}>
              NCh 2485 · RIDDA
            </span>
          </div>
        </div>

        {/* Presión entrada — control prominente en topbar */}
        <div className="hidden md:flex items-center gap-2 flex-shrink-0">
          <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            Presión entrada:
          </span>
          <input
            type="number" value={presionEntrada} min={0} max={80}
            onChange={e => setPresionEntrada(+e.target.value)}
            className="text-right focus:outline-none"
            style={{
              width: "52px", background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)", borderRadius: "6px",
              padding: "3px 6px", fontFamily: MONO, fontSize: "11px", color: "var(--text-primary)",
              transition: "border-color 150ms",
            }}
            onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
            onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
          <span className="text-[9px] font-black" style={{ color: cumplePresion ? "#16A34A" : "#DC2626" }}>
            mca {cumplePresion ? "✓" : "✗"}
          </span>
        </div>

        {/* Stats inline */}
        <div className="hidden lg:flex items-center gap-4 text-[10px]" style={{ color: "var(--text-muted)" }}>
          <span><b style={{ color: "var(--text-primary)", fontFamily: MONO }}>{artefactos.length}</b> artefactos</span>
          <span><b style={{ color: "#0891B2", fontFamily: MONO }}>{totales.totalUEH.toFixed(1)}</b> UEH</span>
          <span><b style={{ color: "#16A34A", fontFamily: MONO }}>{totales.qmp.toFixed(3)}</b> l/s</span>
          <span style={{ color: "#E2E8F0" }}>|</span>
          <span className="font-black" style={{ color: "#0891B2", fontFamily: MONO }}>
            DN {dArranque} mm
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>
            <Eye size={11} /> Preview
          </button>
          <button onClick={() => requirePro(exportarWord, "pdfExport")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}>
            <FileText size={11} /> Exportar Word
          </button>
          <button
            onClick={() => {
              const fecha = new Date().toLocaleDateString("es-CL");
              exportarPDF(
                {
                  projectName: "Proyecto",
                  clientName: "Sin especificar",
                  location: { lat: "0", lng: "0", address: "Sin especificar" },
                  date: fecha,
                  bomData: [],
                  // El generador renderiza lo que puede con los campos opcionales ausentes
                },
                `MemoriaCalculo_Sanitario_${fecha.replace(/\//g, "-")}.pdf`
              );
            }}
            disabled={exportingPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "#1E3A5F", color: "#fff" }}>
            <Download size={11} /> {exportingPDF ? "Generando…" : "PDF"}
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { label: "Total UEH",             value: totales.totalUEH.toFixed(1),         sub: `${artefactos.reduce((s,a)=>s+a.cantidad,0)} artefactos instalados`, icon: Activity, accent: "#0891B2", ok: true  },
            { label: "Q Simultáneo Hunter",   value: `${totales.qmp.toFixed(3)} l/s`,     sub: `Qi máx: ${totales.totalQi.toFixed(2)} l/s · NCh 2485 Tabla 4`,     icon: Droplets, accent: "#16A34A", ok: true  },
            { label: "DN Arranque",           value: `DN ${dArranque} mm`,                sub: `V = ${velArranque.toFixed(2)} m/s ≤ ${VEL_MAX} m/s ✓`,            icon: Gauge,    accent: "#2D6BE4", ok: velArranque <= VEL_MAX },
            { label: "Presión Entrada",       value: `${presionEntrada} mca`,             sub: cumplePresion ? `Cumple RIDDA ≥${PRES_MIN} mca` : `Insuf. mín. ${PRES_MIN} mca`, icon: Shield, accent: cumplePresion ? "#16A34A" : "#DC2626", ok: cumplePresion },
          ].map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                  style={{
                    background: k.ok ? "rgba(22,163,74,0.10)" : "rgba(220,38,38,0.10)",
                    color: k.ok ? "#16A34A" : "#DC2626",
                  }}>
                  {k.ok ? "OK" : "REV"}
                </span>
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ WARNINGS ════════════════════════════════════════════════════════ */}
        {!cumplePresion && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-3">
            <AlertTriangle size={13} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[9px] font-black text-red-700 uppercase tracking-wider mb-0.5">
                Presión insuficiente — RIDDA Art. 3.3
              </p>
              <p className="text-[10px] text-red-600">
                Presión de entrada {presionEntrada} mca &lt; mínimo {PRES_MIN} mca. Verificar red pública o instalar grupo de presión (equipo de bombeo).
              </p>
            </div>
          </div>
        )}

        {tieneFluxor && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
            <AlertTriangle size={13} className="text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[9px] font-black text-amber-700 uppercase tracking-wider mb-0.5">
                Inodoro Fluxor detectado — UEH=6 (vs cisterna UEH=3)
              </p>
              <p className="text-[10px] text-amber-600">
                El fluxor requiere presión mínima de 15 mca en el artefacto y duplica las UEH vs cisterna. Confirmar presión disponible en punto de instalación.
              </p>
            </div>
          </div>
        )}

        {/* ══ TABLA ARTEFACTOS ════════════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
            <div>
              <p className="text-[11px] font-black" style={{ color: "var(--text-primary)" }}>Artefactos Sanitarios</p>
              <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>
                {artefactos.length} tipo{artefactos.length !== 1 ? "s" : ""} · {artefactos.reduce((s,a)=>s+a.cantidad,0)} unidades · {totales.totalUEH.toFixed(1)} UEH total
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                onChange={e => { if (e.target.value) { addArtefacto(e.target.value); e.target.value = ""; } }}
                defaultValue=""
                className="focus:outline-none text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg cursor-pointer"
                style={{ background: "rgba(8,145,178,0.08)", border: "1px solid rgba(8,145,178,0.25)", color: "#0E7490" }}>
                <option value="" disabled>+ Agregar artefacto</option>
                {ARTEFACTOS_DEF.map(a => (
                  <option key={a.tipo} value={a.tipo}>
                    {a.tipo} (UEH={a.ueh})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tabla */}
          <div style={{ overflowX: "auto" }}>
            <table className="w-full border-collapse" style={{ minWidth: "560px" }}>

              {/* Thead oscuro */}
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    { h: "#",             w: "32px",  a: "center" },
                    { h: "Artefacto",     w: "auto",  a: "left"   },
                    { h: "UEH unit.",     w: "72px",  a: "right"  },
                    { h: "qi (l/s)",      w: "72px",  a: "right"  },
                    { h: "Cantidad",      w: "72px",  a: "right"  },
                    { h: "UEH total",     w: "80px",  a: "right"  },
                    { h: "qi tot. (l/s)", w: "84px",  a: "right"  },
                    { h: "",              w: "40px",  a: "center" },
                  ].map(({ h, w, a }) => (
                    <th key={h} style={{
                      width: w === "auto" ? undefined : w,
                      minWidth: w === "auto" ? "160px" : w,
                      padding: "5px 8px",
                      textAlign: a as React.CSSProperties["textAlign"],
                      fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em",
                      textTransform: "uppercase", color: "var(--text-secondary)", whiteSpace: "nowrap",
                      borderRight: "1px solid rgba(255,255,255,0.04)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>

              {/* Tbody */}
              <tbody>
                <AnimatePresence>
                  {artefactos.map((a, i) => {
                    const isFlash = flashIds.has(a.id);
                    const isEven  = i % 2 === 0;
                    const esFluxor = a.tipo === "Inodoro fluxor";
                    const rowBase = esFluxor ? "#FFFBEB" : isEven ? "#FAFBFC" : "#FFFFFF";

                    return (
                      <motion.tr key={a.id}
                        initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
                        transition={{ duration: 0.12 }}
                        style={{ borderBottom: "1px solid var(--border-subtle)", background: rowBase, height: "36px" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                        onMouseLeave={e => (e.currentTarget.style.background = rowBase)}>

                        {/* # */}
                        <td style={{ padding: "3px 8px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                          <span style={{ fontSize: "9px", color: "#CBD5E1", fontFamily: MONO }}>
                            {String(i + 1).padStart(2, "0")}
                          </span>
                        </td>

                        {/* Tipo artefacto */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9", minWidth: "160px" }}>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold" style={{ color: "var(--text-primary)" }}>
                              {a.tipo}
                            </span>
                            {esFluxor && (
                              <span className="text-[7px] font-black px-1.5 py-0.5 rounded-full"
                                style={{ background: "#FEF3C7", color: "#D97706" }}>
                                ⚠ FLUXOR
                              </span>
                            )}
                          </div>
                        </td>

                        {/* UEH unitaria (fija por norma) */}
                        <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid #F1F5F9" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: "#0891B2" }}>
                            {a.ueh.toFixed(1)}
                          </span>
                        </td>

                        {/* qi unitario (fijo por norma) */}
                        <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid #F1F5F9" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", color: "var(--text-muted)" }}>
                            {a.qiL.toFixed(2)}
                          </span>
                        </td>

                        {/* Cantidad — spreadsheet input */}
                        <td style={{ padding: "3px 6px", borderRight: "1px solid #F1F5F9" }}>
                          <input
                            type="number" min={1} value={a.cantidad}
                            onChange={e => updateCantidad(a.id, +e.target.value)}
                            style={{ ...cellInput, width: "52px" }}
                            onFocus={e  => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e   => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* UEH total — FLASH */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                          <FlashCell
                            value={(a.ueh * a.cantidad).toFixed(1)}
                            flash={isFlash}
                            color="#0891B2"
                            suffix=" UEH" />
                        </td>

                        {/* qi total — FLASH */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                          <FlashCell
                            value={(a.qiL * a.cantidad).toFixed(3)}
                            flash={isFlash}
                            color="#64748B"
                            suffix=" l/s" />
                        </td>

                        {/* Eliminar */}
                        <td style={{ padding: "3px 6px", textAlign: "center" }}>
                          <button onClick={() => removeArtefacto(a.id)}
                            style={{ color: "#CBD5E1", display: "flex", margin: "0 auto", padding: "2px" }}
                            onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                            onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                            <Trash2 size={10} />
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>

                {artefactos.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center">
                      <Droplets size={22} style={{ color: "#E2E8F0", margin: "0 auto 8px" }} />
                      <p className="text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                        Sin artefactos. Selecciona uno en el menú de arriba.
                      </p>
                    </td>
                  </tr>
                )}

                {/* Fila totales */}
                {artefactos.length > 0 && (
                  <tr style={{ background: "#0F172A", borderTop: "2px solid #0891B2" }}>
                    <td colSpan={4} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#0891B2" }}>
                      TOTALES — {artefactos.reduce((s,a)=>s+a.cantidad,0)} unidades
                    </td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>
                      <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#0891B2" }}>
                        {totales.totalUEH.toFixed(1)} UEH
                      </span>
                    </td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>
                      <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "var(--text-secondary)" }}>
                        {totales.totalQi.toFixed(3)} l/s
                      </span>
                    </td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ══ TABLA DIÁMETROS (VELOCIDAD) ══════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>

          <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
            <div>
              <p className="text-[11px] font-black" style={{ color: "var(--text-primary)" }}>
                Selección de Diámetro — Q = <span style={{ color: "#16A34A", fontFamily: MONO }}>{totales.qmp.toFixed(3)} l/s</span>
              </p>
              <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>
                DN mínimo: <span style={{ color: "var(--primary)", fontWeight: 900, fontFamily: MONO }}>DN {dArranque} mm</span> · V = {velArranque.toFixed(2)} m/s ≤ {VEL_MAX} m/s
              </p>
            </div>
            <span className="text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-lg"
              style={{ background: "var(--bg-elevated)", color: "var(--primary)" }}>
              V = Q / A · A = π·d²/4
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="w-full border-collapse">
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    { h: "DN (mm)",       a: "left"   },
                    { h: "Área (cm²)",    a: "right"  },
                    { h: "Velocidad m/s", a: "right"  },
                    { h: "≤ 2.0 m/s",    a: "center" },
                  ].map(({ h, a }) => (
                    <th key={h} style={{
                      padding: "5px 12px", textAlign: a as React.CSSProperties["textAlign"],
                      fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em",
                      textTransform: "uppercase", color: "var(--text-secondary)",
                      borderRight: "1px solid rgba(255,255,255,0.04)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DIAMETROS.map((d, i) => {
                  const vel  = calcVelocidad(totales.qmp, d);
                  const ok   = vel <= VEL_MAX;
                  const isSel = ok && d === dArranque;
                  const area  = Math.PI * (d / 10) * (d / 10) / 4;
                  const rowBase = isSel ? "#EFF6FF" : i % 2 === 0 ? "#FAFBFC" : "#FFFFFF";

                  return (
                    <tr key={d}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: rowBase,
                        outline: isSel ? "2px solid #2D6BE4" : "none",
                        outlineOffset: "-1px",
                      }}
                      onMouseEnter={e => !isSel && (e.currentTarget.style.background = "#EEF4FF")}
                      onMouseLeave={e => !isSel && (e.currentTarget.style.background = rowBase)}>

                      <td style={{ padding: "5px 12px" }}>
                        <span style={{
                          fontFamily: MONO, fontSize: "10px", fontWeight: 900,
                          padding: "2px 8px", borderRadius: "4px",
                          background: isSel ? "#DBEAFE" : ok ? "#DCFCE7" : "#F8FAFC",
                          color: isSel ? "#1D4ED8" : ok ? "#16A34A" : "#94A3B8",
                        }}>
                          DN {d}{isSel ? " ← MÍNIMO" : ""}
                        </span>
                      </td>
                      <td style={{ padding: "5px 12px", textAlign: "right" }}>
                        <span style={{ fontFamily: MONO, fontSize: "10px", color: "var(--text-secondary)" }}>
                          {area.toFixed(2)} cm²
                        </span>
                      </td>
                      <td style={{ padding: "5px 12px", textAlign: "right" }}>
                        <span style={{
                          fontFamily: MONO, fontSize: "11px", fontWeight: 700,
                          color: ok ? "#16A34A" : "#DC2626",
                        }}>
                          {vel.toFixed(3)}
                        </span>
                      </td>
                      <td style={{ padding: "5px 12px", textAlign: "center" }}>
                        {ok
                          ? <span className="flex items-center justify-center gap-1 text-[8px] font-black" style={{ color: "#16A34A" }}>
                              <CheckCircle2 size={10} /> Cumple
                            </span>
                          : <span className="flex items-center justify-center gap-1 text-[8px] font-black" style={{ color: "#DC2626" }}>
                              <AlertTriangle size={10} /> Excede
                            </span>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ══ INFO NORMATIVA ══════════════════════════════════════════════════ */}
        <div className="rounded-xl border px-5 py-4" style={{ background: "#F0FDFF", borderColor: "#A5F3FC" }}>
          <div className="flex items-start gap-3">
            <Info size={13} style={{ color: "#0891B2", flexShrink: 0, marginTop: 1 }} />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider mb-2" style={{ color: "#0E7490" }}>
                NCh 2485:2006 + RIDDA DS N°50 — Criterios normativos aplicados
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                {[
                  "Método Hunter: Q simultáneo por UEH — NCh 2485 Tabla 4",
                  "Velocidad máxima en red interior: 2.0 m/s — NCh 2485 Art. 5.1.1",
                  "Presión residual mínima en artefacto: 7.0 mca — RIDDA Art. 3.3",
                  "Tubería cobre tipo L recomendada para agua potable interior",
                  "UEH inodoro cisterna=3 · fluxor=6 (factor 2× — crítico para diseño)",
                  "Qi máx. = Σ (qi × cant.) · Qmp = Hunter(UEH_total)",
                ].map(txt => (
                  <p key={txt} className="text-[9px] font-medium flex items-start gap-1.5" style={{ color: "#164E63" }}>
                    <span className="flex-shrink-0 mt-0.5">•</span>{txt}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ══ RESUMEN DE DEMANDA — bottom-line autoritario ════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#1E3A5F" }}>

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3" style={{ background: "#0F172A" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "#0891B2" }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                Resumen de Demanda · NCh 2485 / RIDDA
              </span>
            </div>
            <span className="text-[9px] font-bold" style={{ color: "var(--text-secondary)" }}>
              Método Hunter · V.máx {VEL_MAX} m/s · P.mín {PRES_MIN} mca
            </span>
          </div>

          {/* Tabla oscura de cierre */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {[
                { label: "Total UEH (artefactos)",            val: `${totales.totalUEH.toFixed(1)} UEH`,      sub: `${artefactos.reduce((s,a)=>s+a.cantidad,0)} unidades · ${artefactos.length} tipos`,   color: "#E2E8F0" },
                { label: "Qi máximo instalado",               val: `${totales.totalQi.toFixed(3)} l/s`,        sub: "Caudal instantáneo máximo sin simultaneidad",                                           color: "var(--text-muted)" },
                { label: "Q Simultáneo Hunter (Qmp)",         val: `${totales.qmp.toFixed(3)} l/s`,            sub: "Caudal de diseño — NCh 2485 Tabla 4",                                                   color: "#0891B2" },
                { label: "DN Arranque seleccionado",          val: `DN ${dArranque} mm`,                       sub: `V = ${velArranque.toFixed(3)} m/s ≤ ${VEL_MAX} m/s`,                                   color: "var(--primary)" },
                { label: "Presión de entrada",                val: `${presionEntrada} mca`,                    sub: `RIDDA mínimo ${PRES_MIN} mca`,                                                          color: cumplePresion ? "#94A3B8" : "#FCA5A5" },
                { label: "Inodoro fluxor",                    val: tieneFluxor ? "Presente" : "No",           sub: tieneFluxor ? "Requiere presión ≥15 mca en artefacto" : "Solo cisternas — OK",           color: tieneFluxor ? "#FCD34D" : "#94A3B8" },
              ].map(({ label, val, sub, color }) => (
                <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                  <td style={{ padding: "6px 20px", fontSize: "10px", color: "var(--text-muted)", fontWeight: 400 }}>{label}</td>
                  <td style={{ padding: "6px 20px", textAlign: "right", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color }}>{val}</td>
                  <td style={{ padding: "6px 16px", fontSize: "9px", color: "var(--text-secondary)" }}>{sub}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom-line: Q Hunter + DN + Velocidad */}
          <div
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-5"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>

            {/* Izquierda */}
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-secondary)" }}>
                CAUDAL DE DISEÑO — HUNTER
              </p>
              <p className="text-[9px] font-semibold" style={{ color: "#374151" }}>
                NCh 2485 Tabla 4 · Agua Potable Interior
              </p>
            </div>

            {/* Centro: DN + velocidad */}
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-secondary)" }}>
                  DN Arranque
                </p>
                <p className="font-black leading-none"
                  style={{
                    fontFamily: MONO, fontSize: "clamp(16px, 2vw, 22px)",
                    color: "var(--primary)",
                    textShadow: "0 0 16px rgba(45,107,228,0.25)",
                  }}>
                  DN {dArranque} mm
                </p>
              </div>
              <div style={{ width: "1px", height: "36px", background: "#2D3A5A" }} />
              <div className="text-center">
                <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-secondary)" }}>
                  Velocidad
                </p>
                <p className="font-black leading-none"
                  style={{
                    fontFamily: MONO, fontSize: "clamp(16px, 2vw, 22px)",
                    color: velArranque <= VEL_MAX ? "#EAB308" : "#DC2626",
                    textShadow: `0 0 16px ${velArranque <= VEL_MAX ? "rgba(234,179,8,0.25)" : "rgba(220,38,38,0.25)"}`,
                  }}>
                  {velArranque.toFixed(2)} m/s
                </p>
              </div>
            </div>

            {/* Derecha: Qmp grande */}
            <div className="text-right">
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-secondary)" }}>
                Qmp HUNTER
              </p>
              <p className="font-black leading-none"
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(20px, 2.5vw, 28px)",
                  color: "#16A34A",
                  letterSpacing: "-0.01em",
                  textShadow: "0 0 20px rgba(22,163,74,0.3)",
                }}>
                {totales.qmp.toFixed(3)} l/s
              </p>
              <p className="text-[9px] mt-1" style={{ color: "var(--text-secondary)", fontFamily: MONO }}>
                UEH: {totales.totalUEH.toFixed(1)} · P: {presionEntrada} mca {cumplePresion ? "✓" : "✗"}
              </p>
            </div>
          </div>
        </div>

      </div>{/* fin px-4 */}

      {/* ══ MEMORIA PREVIEW ════════════════════════════════════════════════════ */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Sanitaria"
        normativa="NCh 2485:2006 / RIDDA DS N°50"
        proyecto={{ nombre: "Proyecto", mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificación", superficie: 0 }}
        secciones={[
          { titulo: "1. Objetivo y Alcance",
            contenido: "Cálculo hidráulico de instalación de agua potable interior por Método Hunter. Dimensionamiento según NCh 2485:2006 y RIDDA DS N°50." },
          { titulo: "2. Normativa Aplicada",
            contenido: `NCh 2485:2006 — Instalaciones domiciliarias de agua potable. RIDDA Art. 3.3 — presión residual mínima ${PRES_MIN} mca. Velocidad máxima en red interior: ${VEL_MAX} m/s (NCh 2485 Art. 5.1.1).` },
          { titulo: "3. Artefactos Sanitarios",
            contenido: artefactos.map(a =>
              `${a.tipo} × ${a.cantidad} = ${(a.ueh * a.cantidad).toFixed(1)} UEH · qi = ${(a.qiL * a.cantidad).toFixed(3)} l/s`
            ).join("\n") + `\nTOTAL: ${totales.totalUEH.toFixed(1)} UEH · Qi.máx = ${totales.totalQi.toFixed(3)} l/s` },
          { titulo: "4. Caudal de Diseño Hunter",
            contenido: `UEH totales: ${totales.totalUEH.toFixed(1)} | Qmp Hunter: ${totales.qmp.toFixed(3)} l/s | DN arranque: DN ${dArranque} mm | V = ${velArranque.toFixed(3)} m/s ≤ ${VEL_MAX} m/s` },
          { titulo: "5. Verificación de Presión",
            contenido: `Presión de entrada: ${presionEntrada} mca | Mínimo RIDDA: ${PRES_MIN} mca | Estado: ${cumplePresion ? "CUMPLE" : "INSUFICIENTE — Requiere presión adicional"}` },
        ]}
      />
    </div>
  );
}
