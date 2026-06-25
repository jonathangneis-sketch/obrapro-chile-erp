"use client";

/**
 * MECÁNICA DE SUELOS — Pre-dimensionamiento Geotécnico
 * Motor: soilMechanics.ts — NCh 1508 / NCh 2369 / DS N°61
 *
 * UI: Terminal de Ingeniería de Alta Densidad — mismo lenguaje visual que
 * Estructural/Eléctrico/Sanitario/Gas/Alcantarillado (variables CSS, JetBrains Mono,
 * tabs con accent por módulo, KPI cards). Persistencia real por proyecto vía
 * useEstadoHerramienta — antes esta herramienta no guardaba nada.
 */

import React, { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, FileDown, AlertTriangle, ChevronDown, ChevronUp, Activity,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  SoilMechanicsEngine, type USCSInput, type TerzaghiInput,
} from "@/lib/engines/soilMechanics";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const ACCENT = "#A855F7"; // Mecánica de Suelos — purple

type ModuloActivo = "uscs" | "terzaghi" | "spt" | "asentamiento" | "percolacion";

interface SPTInput {
  N: number;
  tipo: "arena" | "arcilla";
  profM: number;
  gamma: number;
}

interface AsentamientoInput {
  q: number;
  B: number;
  nu: number;
  E: number;
}

interface PercolacionInput {
  tiempo: number;
}

interface MecanicaSuelosEstado {
  moduloActivo: ModuloActivo;
  uscs: USCSInput;
  terzaghi: TerzaghiInput & { hasNF: boolean; nfDepth?: number };
  spt: SPTInput;
  asentamiento: AsentamientoInput;
  percolacion: PercolacionInput;
}

const INICIAL: MecanicaSuelosEstado = {
  moduloActivo: "uscs",
  uscs: { liquidLimit: 35, plasticLimit: 18, finePct: 42, d10Mm: 0.2, d30Mm: 0.6, d60Mm: 2.0 },
  terzaghi: { c: 15, phi: 25, gamma: 18, Df: 1.2, B: 1.5, tipo: "cuadrada", hasNF: false, nfDepth: 1.5 },
  spt: { N: 15, tipo: "arena", profM: 3.0, gamma: 18 },
  asentamiento: { q: 100, B: 1.5, nu: 0.3, E: 20 },
  percolacion: { tiempo: 10 },
};

function clampPos(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ── Estilos compartidos ──────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  borderRadius: "8px",
  padding: "7px 12px",
  fontSize: "13px",
  fontFamily: MONO,
  color: "var(--text-primary)",
  outline: "none",
  width: "100%",
  textAlign: "right",
};

const labelStyle: React.CSSProperties = {
  fontSize: "9px",
  fontWeight: 900,
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: "var(--text-muted)",
  display: "block",
  marginBottom: "4px",
};

function KpiCard({ label, value, sub, accent, ok }: {
  label: string; value: string; sub: string; accent: string; ok?: boolean;
}) {
  const color = ok === false ? "#DC2626" : accent;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border p-3"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", borderTop: `2px solid ${color}` }}
    >
      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{label}</p>
      <p style={{ fontSize: "15px", fontWeight: 900, color, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{value}</p>
      <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{sub}</p>
    </motion.div>
  );
}

function Observaciones({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div
      className="rounded-xl border p-3 space-y-1.5"
      style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}
    >
      {items.map((o, i) => (
        <p key={i} className="flex items-start gap-2" style={{ fontSize: "9.5px", color: "var(--text-secondary)" }}>
          <AlertTriangle size={11} style={{ color: ACCENT, flexShrink: 0, marginTop: "1px" }} />
          {o}
        </p>
      ))}
    </div>
  );
}

function ConfigPanel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex flex-wrap items-end gap-4 rounded-xl border p-4"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}
    >
      {children}
    </div>
  );
}

export default function MecanicaSuelosPage() {
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const { estado, setEstado } = useEstadoHerramienta<MecanicaSuelosEstado>(
    proyectoId, "mecanica-suelos", INICIAL
  );
  
  const { moduloActivo, uscs, terzaghi, spt, asentamiento, percolacion } = estado;
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  const setModulo = useCallback(
    (m: ModuloActivo) => setEstado(p => ({ ...p, moduloActivo: m })),
    [setEstado]
  );
  const setUscs = useCallback(
    (patch: Partial<USCSInput>) => setEstado(p => ({ ...p, uscs: { ...p.uscs, ...patch } })),
    [setEstado]
  );
  const setTerzaghi = useCallback(
    (patch: Partial<TerzaghiInput & { hasNF: boolean; nfDepth?: number }>) => setEstado(p => ({ ...p, terzaghi: { ...p.terzaghi, ...patch } })),
    [setEstado]
  );
  const setSpt = useCallback(
    (patch: Partial<SPTInput>) => setEstado(p => ({ ...p, spt: { ...p.spt, ...patch } })),
    [setEstado]
  );
  const setAsentamiento = useCallback(
    (patch: Partial<AsentamientoInput>) => setEstado(p => ({ ...p, asentamiento: { ...p.asentamiento, ...patch } })),
    [setEstado]
  );
  const setPercolacion = useCallback(
    (patch: Partial<PercolacionInput>) => setEstado(p => ({ ...p, percolacion: { ...p.percolacion, ...patch } })),
    [setEstado]
  );

  const resultUSCS = useMemo(() => SoilMechanicsEngine.clasificarUSCS(uscs), [uscs]);
  const resultTerz = useMemo(() => SoilMechanicsEngine.calcTerzaghi({ ...terzaghi, nivelFreatico: terzaghi.hasNF ? terzaghi.nfDepth : undefined }), [terzaghi]);
  const resultSPT = useMemo(() => SoilMechanicsEngine.calcSPT(spt.N, spt.tipo, spt.profM, spt.gamma), [spt]);
  const resultAsent = useMemo(() => SoilMechanicsEngine.calcAsentamiento(asentamiento.q, asentamiento.B, asentamiento.nu, asentamiento.E), [asentamiento]);
  const resultPerc = useMemo(() => SoilMechanicsEngine.calcPercolacion(percolacion.tiempo), [percolacion]);

  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(168, 85, 247); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("MECÁNICA DE SUELOS — INFORME DE REFERENCIA", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 1508 · NCh 2369 · DS N°61", 105, 36, { align: "center" });
    doc.setFontSize(7); doc.setTextColor(251, 113, 133);
    doc.text("AVISO — REFERENCIA TÉCNICA. No reemplaza EMS certificado para proyecto", 105, 43, { align: "center" });

    const rows: string[][] = [
      ["USCS", `IP = ${resultUSCS.PI}`, `${resultUSCS.symbol} — ${resultUSCS.description}`, resultUSCS.observations.length > 0 ? "Obs." : "OK"],
      ["Terzaghi", `q_ult = ${resultTerz.qUltKNm2} kN/m²`, `q_adm = ${resultTerz.qAdmKNm2} kN/m²`, resultTerz.qAdmKNm2 >= 50 ? "Apto" : "Pobre"],
      ["SPT", `N1(60) = ${resultSPT.N_corregido}`, `q_adm ≈ ${resultSPT.capacidadPortante_kNm2} kN/m² | ${resultSPT.clasificacion}`, "NCh 1508"],
      ["Asentamiento", `δ_máx = ${resultAsent.deltaMaxPermMm} mm`, `δ_calculado = ${resultAsent.deltasMm} mm`, resultAsent.cumple ? "Cumple" : "No Cumple"],
      ["Percolación", `t = ${percolacion.tiempo} min`, `A_dren = ${resultPerc.areaDrenM2} m² | Coef = ${resultPerc.coefAbsorcion} L/m²/día`, percolacion.tiempo <= 60 ? "Apto" : "No Apto"],
    ];

    autoTable(doc, {
      startY: 52,
      head: [["Módulo", "Datos", "Resultado", "Estado"]],
      body: rows,
      styles: { fontSize: 7.5, textColor: [30, 30, 40] },
      headStyles: { fillColor: [60, 20, 100], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [250, 245, 252] },
    });

    doc.save("Predimensionamiento_Suelos.pdf");
  }, [uscs, terzaghi, spt, asentamiento, percolacion, resultUSCS, resultTerz, resultSPT, resultAsent, resultPerc]);

  const MODULOS: { id: ModuloActivo; label: string; sub: string }[] = [
    { id: "uscs",         label: "Clasificación USCS", sub: "NCh 1508" },
    { id: "terzaghi",     label: "Capacidad Portante", sub: "NCh 2369" },
    { id: "spt",          label: "Correlaciones SPT",  sub: "NCh 1508" },
    { id: "asentamiento", label: "Asentamiento",       sub: "Simplificado" },
    { id: "percolacion",  label: "Percolación",        sub: "DS MOP N°70" },
  ];

  return (
    <div className="min-h-screen pb-32" style={{ background: "var(--bg-base)" }}>

      {/* ══ TOPBAR sticky ═══════════════════════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-3"
        style={{
          height: "52px",
          background: "var(--bg-surface)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/herramientas"
            className="flex items-center gap-1.5 transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--text-muted)" }}
          >
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "var(--border-default)" }}>/</span>
          <div className="flex items-center gap-2">
            <Activity size={12} style={{ color: ACCENT, flexShrink: 0 }} />
            <span style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>
              Mecánica de Suelos
            </span>
            <span
              className="hidden sm:inline"
              style={{
                fontSize: "8px", fontWeight: 900, textTransform: "uppercase",
                letterSpacing: "0.1em", padding: "2px 8px", borderRadius: "999px",
                background: "rgba(168,85,247,0.10)", color: ACCENT,
              }}
            >
              NCh 1508 · Referencia
            </span>
          </div>
        </div>

        <button
          style={{
            display: "flex", alignItems: "center", gap: "6px",
            padding: "6px 14px", borderRadius: "8px",
            fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em",
            background: ACCENT, color: "#FFFFFF",
            border: "none", cursor: "pointer", flexShrink: 0,
          }}
          onClick={() => requirePro(exportarPDF, "pdfExport")}
        >
          <FileDown size={11} /> Exportar PDF
        </button>
      </div>

      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════ */}
      <div className="px-5 pt-4 space-y-4">

        {/* Aviso legal */}
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{ background: "rgba(220,38,38,0.06)", borderColor: "rgba(220,38,38,0.25)" }}
        >
          <AlertTriangle size={16} style={{ color: "#DC2626", flexShrink: 0, marginTop: "1px" }} />
          <div>
            <p style={{ fontSize: "9.5px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em", color: "#DC2626" }}>
              Aviso legal — uso limitado a referencia técnica
            </p>
            <p style={{ fontSize: "9.5px", color: "var(--text-secondary)", marginTop: "4px", lineHeight: 1.5 }}>
              Resultados de referencia orientativa. El Estudio de Mecánica de Suelos (EMS) certificado es obligatorio para proyectos de edificación
              (NCh 1508 · NCh 2369 · DS N°61). Requiere ensayos in-situ y laboratorio certificados.
            </p>
          </div>
        </div>

        {/* Tabs módulos */}
        <div className="flex flex-wrap gap-2">
          {MODULOS.map(m => (
            <button
              key={m.id}
              onClick={() => setModulo(m.id)}
              style={{
                padding: "8px 16px",
                borderRadius: "12px",
                border: `1px solid ${moduloActivo === m.id ? ACCENT : "var(--border-default)"}`,
                background: moduloActivo === m.id ? "rgba(168,85,247,0.10)" : "var(--bg-surface)",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 0.15s",
              }}
            >
              <p style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: moduloActivo === m.id ? ACCENT : "var(--text-primary)", margin: 0 }}>
                {m.label}
              </p>
              <p style={{ fontSize: "9px", color: "var(--text-muted)", margin: 0 }}>{m.sub}</p>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">

          {/* ══════════════ USCS ═══════════════════════════════════════════ */}
          {moduloActivo === "uscs" && (
            <motion.div key="uscs" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>LL (%)</label>
                  <input type="number" step="0.1" value={uscs.liquidLimit} onChange={e => setUscs({ liquidLimit: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>LP (%)</label>
                  <input type="number" step="0.1" value={uscs.plasticLimit} onChange={e => setUscs({ plasticLimit: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>% Finos</label>
                  <input type="number" step="0.1" value={uscs.finePct} onChange={e => setUscs({ finePct: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>D10 (mm)</label>
                  <input type="number" step="0.1" value={uscs.d10Mm} onChange={e => setUscs({ d10Mm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>D30 (mm)</label>
                  <input type="number" step="0.1" value={uscs.d30Mm} onChange={e => setUscs({ d30Mm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>D60 (mm)</label>
                  <input type="number" step="0.1" value={uscs.d60Mm} onChange={e => setUscs({ d60Mm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="Clasificación" value={resultUSCS.symbol} sub={resultUSCS.description} accent={ACCENT} />
                <KpiCard label="Índice Plasticidad" value={String(resultUSCS.PI)} sub="IP = LL − LP" accent="#2D6BE4" />
                <KpiCard label="Cu" value={resultUSCS.Cu?.toFixed(1) ?? "—"} sub="Uniformidad" accent="#16A34A" />
                <KpiCard label="Cc" value={resultUSCS.Cc?.toFixed(2) ?? "—"} sub="Curvatura" accent="#7C3AED" />
              </div>
              <Observaciones items={resultUSCS.observations} />
            </motion.div>
          )}

          {/* ══════════════ TERZAGHI ═══════════════════════════════════════════ */}
          {moduloActivo === "terzaghi" && (
            <motion.div key="terzaghi" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>Cohesión (kPa)</label>
                  <input type="number" value={terzaghi.c} onChange={e => setTerzaghi({ c: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>Fricción (°)</label>
                  <input type="number" value={terzaghi.phi} onChange={e => setTerzaghi({ phi: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>γ (kN/m³)</label>
                  <input type="number" value={terzaghi.gamma} onChange={e => setTerzaghi({ gamma: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>Df (m)</label>
                  <input type="number" step="0.1" value={terzaghi.Df} onChange={e => setTerzaghi({ Df: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 100px" }}>
                  <label style={labelStyle}>B (m)</label>
                  <input type="number" step="0.1" value={terzaghi.B} onChange={e => setTerzaghi({ B: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 140px" }}>
                  <label style={labelStyle}>Tipo Zapata</label>
                  <select value={terzaghi.tipo} onChange={e => setTerzaghi({ tipo: e.target.value as "corrida" | "cuadrada" | "circular" })} style={{ ...inputStyle, textAlign: "left", cursor: "pointer" }}>
                    <option value="corrida">Corrida</option>
                    <option value="cuadrada">Cuadrada</option>
                    <option value="circular">Circular</option>
                  </select>
                </div>
                <div style={{ flex: "1 1 100%", display: "flex", gap: "16px", alignItems: "center", marginTop: "8px" }}>
                  <label style={{ ...labelStyle, marginBottom: 0, display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                    <input type="checkbox" checked={terzaghi.hasNF} onChange={e => setTerzaghi({ hasNF: e.target.checked })} style={{ accentColor: ACCENT }} />
                    Nivel Freático
                  </label>
                  {terzaghi.hasNF && (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: MONO }}>A (m):</span>
                      <input type="number" step="0.1" value={terzaghi.nfDepth ?? 1.5} onChange={e => setTerzaghi({ nfDepth: clampPos(e.target.value) })} style={{ ...inputStyle, width: "80px", padding: "4px 8px" }} />
                    </div>
                  )}
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="Factores" value={`${resultTerz.Nc.toFixed(1)} / ${resultTerz.Nq.toFixed(1)} / ${resultTerz.Ngamma.toFixed(1)}`} sub="Nc / Nq / Nγ" accent="#2D6BE4" />
                <KpiCard label="q_última" value={`${resultTerz.qUltKNm2} kN/m²`} sub="Capacidad última" accent="#7C3AED" />
                <KpiCard label="q_adm (FS=3)" value={`${resultTerz.qAdmKNm2} kN/m²`} sub="q_ult / 3" accent={ACCENT} />
                <KpiCard label="Estado" value={resultTerz.qAdmKNm2 >= 50 ? "APTO" : "POBRE"} sub={resultTerz.qAdmKNm2 >= 50 ? "Capacidad mín. OK" : "Mejorar suelo"} accent="#16A34A" ok={resultTerz.qAdmKNm2 >= 50} />
              </div>
              <Observaciones items={resultTerz.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ SPT ══════════════════════════════════════════ */}
          {moduloActivo === "spt" && (
            <motion.div key="spt" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>N (golpes/30cm)</label>
                  <input type="number" value={spt.N} onChange={e => setSpt({ N: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 140px" }}>
                  <label style={labelStyle}>Tipo</label>
                  <select value={spt.tipo} onChange={e => setSpt({ tipo: e.target.value as "arena" | "arcilla" })} style={{ ...inputStyle, textAlign: "left", cursor: "pointer" }}>
                    <option value="arena">Arena / Grava</option>
                    <option value="arcilla">Arcilla / Limo</option>
                  </select>
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>Profundidad (m)</label>
                  <input type="number" step="0.5" value={spt.profM} onChange={e => setSpt({ profM: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>γ (kN/m³)</label>
                  <input type="number" value={spt.gamma} onChange={e => setSpt({ gamma: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="N1(60) corregido" value={String(resultSPT.N_corregido)} sub="Corrección confinamiento" accent="#2D6BE4" />
                <KpiCard label="Clasificación" value={resultSPT.clasificacion} sub="Densidad / Consistencia" accent="#7C3AED" />
                <KpiCard label={spt.tipo === "arena" ? "φ estimado" : "qu estimado"} value={spt.tipo === "arena" ? `${resultSPT.phi_grados}°` : `${resultSPT.qu_kPa} kPa`} sub="Ángulo fricción / Resistencia" accent="#F59E0B" />
                <KpiCard label="q_adm est." value={`${resultSPT.capacidadPortante_kNm2} kN/m²`} sub="Correlación Peck/Terzaghi" accent={ACCENT} />
              </div>
              <Observaciones items={resultSPT.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ ASENTAMIENTO ═════════════════════════════════════════ */}
          {moduloActivo === "asentamiento" && (
            <motion.div key="asentamiento" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 140px" }}>
                  <label style={labelStyle}>Presión q (kN/m²)</label>
                  <input type="number" value={asentamiento.q} onChange={e => setAsentamiento({ q: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>Ancho B (m)</label>
                  <input type="number" step="0.1" value={asentamiento.B} onChange={e => setAsentamiento({ B: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <label style={labelStyle}>Poisson ν</label>
                  <input type="number" step="0.05" value={asentamiento.nu} onChange={e => setAsentamiento({ nu: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 140px" }}>
                  <label style={labelStyle}>Mód. Elástico E (MPa)</label>
                  <input type="number" value={asentamiento.E} onChange={e => setAsentamiento({ E: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                <KpiCard label="Asentamiento δ" value={`${resultAsent.deltasMm} mm`} sub={`Máx. permitido: ${resultAsent.deltaMaxPermMm} mm`} accent={ACCENT} ok={resultAsent.cumple} />
                <KpiCard label="Estado" value={resultAsent.cumple ? "CUMPLE" : "EXCEDE"} sub="δ ≤ δ_máx" accent="#16A34A" ok={resultAsent.cumple} />
                <KpiCard label="Fórmula" value="δ = q·B·(1−ν²)/E·Iz" sub="Iz=0.5 (Simplificado)" accent="#2D6BE4" />
              </div>
              <Observaciones items={resultAsent.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ PERCOLACIÓN ══════════════════════════════════════════ */}
          {moduloActivo === "percolacion" && (
            <motion.div key="percolacion" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>Tiempo descenso agua (min)</label>
                  <input type="number" value={percolacion.tiempo} onChange={e => setPercolacion({ tiempo: clampPos(e.target.value) })} style={inputStyle} />
                  <p style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "4px" }}>Descenso de 25mm en pozo de ensayo</p>
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                <KpiCard label="Coef. Absorción" value={`${resultPerc.coefAbsorcion} L/m²/día`} sub="DS MOP N°70" accent="#F59E0B" />
                <KpiCard label="Área dren requerida" value={resultPerc.areaDrenM2 > 0 ? `${resultPerc.areaDrenM2} m²` : "NO APTO"} sub="Para 600 L/día" accent={ACCENT} ok={resultPerc.areaDrenM2 > 0} />
                <KpiCard label="Aptitud" value={percolacion.tiempo <= 60 ? "APTO" : "NO APTO"} sub="t ≤ 60 min = apto para dren" accent="#16A34A" ok={percolacion.tiempo <= 60} />
              </div>
              <Observaciones items={resultPerc.observaciones} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Memoria de fórmulas */}
        <button
          onClick={() => setMemoriaVisible(v => !v)}
          className="w-full flex items-center justify-between px-5 py-3 rounded-xl border transition-colors"
          style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}
        >
          <span className="flex items-center gap-2" style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)" }}>
            <Activity size={13} style={{ color: ACCENT }} /> Fórmulas y Referencias Normativas
          </span>
          {memoriaVisible ? <ChevronUp size={16} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={16} style={{ color: "var(--text-muted)" }} />}
        </button>
        <AnimatePresence>
          {memoriaVisible && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div
                className="rounded-xl border p-4 space-y-2"
                style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", fontFamily: MONO, fontSize: "10px" }}
              >
                <p style={{ color: ACCENT, fontWeight: 900, textTransform: "uppercase" }}>USCS: IP = LL − LP | Cu = D60/D10 | Cc = D30²/(D10·D60) [NCh 1508]</p>
                <p style={{ color: "#22D3EE", fontWeight: 900, textTransform: "uppercase" }}>Terzaghi: q_ult = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ | FS = 3 [NCh 2369]</p>
                <p style={{ color: "#F59E0B", fontWeight: 900, textTransform: "uppercase" }}>SPT: CN = min(2, √(100/σ&apos;v)) | N1(60) = N·CN | Correlaciones Peck/Terzaghi</p>
                <p style={{ color: "#16A34A", fontWeight: 900, textTransform: "uppercase" }}>Asentamiento: δ = q·B·(1−ν²)/E·Iz | Iz=0.5 | δ_máx = 25mm</p>
                <p style={{ color: "#DC2626", fontWeight: 900, textTransform: "uppercase" }}>Percolación: tabla DS MOP N°70 | t≤60min → apto | A_dren = Q_dia/Coef</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
