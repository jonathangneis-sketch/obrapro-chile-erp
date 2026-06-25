"use client";

/**
 * ESTRUCTURAL — Pre-dimensionamiento de Referencia
 * Motor: structural.ts — NCh 430 / NCh 427 / NCh 433 / DS N°61
 *
 * UI: Terminal de Ingeniería de Alta Densidad — mismo lenguaje visual que
 * Eléctrico/Sanitario/Gas/Alcantarillado (variables CSS, JetBrains Mono,
 * tabs con accent por módulo, KPI cards). Persistencia real por proyecto vía
 * useEstadoHerramienta — antes esta herramienta no guardaba nada.
 *
 * ⚠️ AVISO LEGAL: Este módulo entrega pre-dimensionamiento orientativo.
 * El proyecto ejecutivo requiere firma de Ingeniero Civil Estructural habilitado.
 * DS N°10/2018 + Ley General de Urbanismo y Construcciones Art. 17.
 */

import React, { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, Building2, FileDown, AlertTriangle, ChevronDown, ChevronUp,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { StructuralEngine } from "@/lib/engines/structural";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const ACCENT = "#F59E0B"; // Estructural — ámbar, distinto de los 4 azul/verde/naranja/violeta ya asignados

// ── Tipos ────────────────────────────────────────────────────────────────────
type ModuloActivo = "losa" | "viga" | "pilar" | "zapata" | "sismo";

interface LosaInput   { luceM: number; wKNm2: number; }
interface VigaInput   { luceM: number; wKNm: number; }
interface PilarInput  { largoCm: number; anchoCm: number; altoM: number; pKN: number; }
interface ZapataInput { pKN: number; sigmaAdmKNm2: number; }
interface SismoInput  { region: string; uso: string; pesoKN: number; }

interface EstructuralEstado {
  moduloActivo: ModuloActivo;
  losa: LosaInput;
  viga: VigaInput;
  pilar: PilarInput;
  zapata: ZapataInput;
  sismo: SismoInput;
}

const INICIAL: EstructuralEstado = {
  moduloActivo: "losa",
  losa:   { luceM: 5.0, wKNm2: 7.0 },
  viga:   { luceM: 6.0, wKNm: 15.0 },
  pilar:  { largoCm: 35, anchoCm: 35, altoM: 3.0, pKN: 500 },
  zapata: { pKN: 400, sigmaAdmKNm2: 120 },
  sismo:  { region: "Metropolitana", uso: "Uso Normal (I=1.0)", pesoKN: 2000 },
};

/** Parseo de inputs de ingeniería: nunca negativo ni NaN. */
function clampPos(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ── Estilos compartidos (idénticos a Eléctrico/Sanitario) ────────────────────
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

/** Tarjeta KPI — mismo patrón visual que Eléctrico (accent superior + mono). */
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

/** Panel de observaciones normativas — reemplaza el viejo bg-orange-50 estático. */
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

/** Panel de configuración de un módulo — wrapper consistente. */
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

export default function EstructuralPage() {
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const { estado, setEstado } = useEstadoHerramienta<EstructuralEstado>(
    proyectoId, "estructural", INICIAL
  );
  const { moduloActivo, losa, viga, pilar, zapata, sismo } = estado;
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  const setModulo = useCallback(
    (m: ModuloActivo) => setEstado(p => ({ ...p, moduloActivo: m })),
    [setEstado]
  );
  const setLosa = useCallback(
    (patch: Partial<LosaInput>) => setEstado(p => ({ ...p, losa: { ...p.losa, ...patch } })),
    [setEstado]
  );
  const setViga = useCallback(
    (patch: Partial<VigaInput>) => setEstado(p => ({ ...p, viga: { ...p.viga, ...patch } })),
    [setEstado]
  );
  const setPilar = useCallback(
    (patch: Partial<PilarInput>) => setEstado(p => ({ ...p, pilar: { ...p.pilar, ...patch } })),
    [setEstado]
  );
  const setZapata = useCallback(
    (patch: Partial<ZapataInput>) => setEstado(p => ({ ...p, zapata: { ...p.zapata, ...patch } })),
    [setEstado]
  );
  const setSismo = useCallback(
    (patch: Partial<SismoInput>) => setEstado(p => ({ ...p, sismo: { ...p.sismo, ...patch } })),
    [setEstado]
  );

  const resultLosa   = useMemo(() => StructuralEngine.calcLosa(losa.luceM, losa.wKNm2), [losa]);
  const resultViga   = useMemo(() => StructuralEngine.calcViga(viga.luceM, viga.wKNm), [viga]);
  const resultPilar  = useMemo(() => StructuralEngine.calcPilar(pilar.largoCm, pilar.anchoCm, pilar.altoM, pilar.pKN), [pilar]);
  const resultZapata = useMemo(() => StructuralEngine.calcZapata(zapata.pKN, zapata.sigmaAdmKNm2), [zapata]);
  const resultSismo  = useMemo(() => StructuralEngine.calcSismo(sismo.region, sismo.uso, sismo.pesoKN), [sismo]);

  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(245, 158, 11); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("PRE-DIMENSIONAMIENTO ESTRUCTURAL", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 430 (Hormigón) · NCh 427 (Acero) · NCh 433 (Diseño Sísmico) · DS N°61", 105, 36, { align: "center" });
    doc.setFontSize(7); doc.setTextColor(251, 113, 133);
    doc.text("AVISO — REFERENCIA TÉCNICA. No reemplaza proyecto ejecutivo firmado por I.C. Estructural (DS N°10/2018)", 105, 43, { align: "center" });

    const rows: string[][] = [
      ["LOSA", `Luz = ${losa.luceM}m | w = ${losa.wKNm2} kN/m²`, `e_mín = ${resultLosa.espesorMinMm}mm | M = ${resultLosa.momentoKNm} kN·m | V = ${resultLosa.cortanteKN} kN`, resultLosa.cumpleFlechaMin ? "OK" : "Revisar"],
      ["VIGA", `Luz = ${viga.luceM}m | w = ${viga.wKNm} kN/m`, `h_mín = ${resultViga.alturaMinMm}mm | b = ${resultViga.baseRecomMm}mm | As+ = ${resultViga.armaduraPositiva_cm2} cm²`, "NCh 430"],
      ["PILAR", `${pilar.largoCm}×${pilar.anchoCm}cm | H = ${pilar.altoM}m | P = ${pilar.pKN} kN`, `λ = ${resultPilar.esbeltez} | P_cr = ${resultPilar.cargaCriticaEulerKN} kN`, resultPilar.cumpleEsbeltez ? "OK" : "Pandeo"],
      ["ZAPATA", `P = ${zapata.pKN} kN | σ_adm = ${zapata.sigmaAdmKNm2} kN/m²`, `Lado = ${resultZapata.ladoMm}mm | h_mín = ${resultZapata.alturaMinMm}mm`, "NCh 2369"],
      ["SISMO", `${sismo.region} | Z = ${resultSismo.Z}`, `F_basal = ${resultSismo.fuerzaBasalKN} kN | ${resultSismo.zona}`, "NCh 433"],
    ];

    autoTable(doc, {
      startY: 52,
      head: [["Módulo", "Datos entrada", "Resultado", "Estado"]],
      body: rows,
      styles: { fontSize: 7.5, textColor: [30, 30, 40] },
      headStyles: { fillColor: [120, 60, 10], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [250, 245, 235] },
    });

    doc.save("Predimensionamiento_Estructural.pdf");
  }, [losa, viga, pilar, zapata, sismo, resultLosa, resultViga, resultPilar, resultZapata, resultSismo]);

  const MODULOS: { id: ModuloActivo; label: string; sub: string }[] = [
    { id: "losa",   label: "Losa Maciza",      sub: "NCh 430 Art. 9.5" },
    { id: "viga",   label: "Viga Rectangular", sub: "NCh 430" },
    { id: "pilar",  label: "Pilar",            sub: "NCh 430 Art. 21" },
    { id: "zapata", label: "Zapata Aislada",   sub: "NCh 2369" },
    { id: "sismo",  label: "Fuerza Sísmica",   sub: "NCh 433 · DS N°61" },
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
            <Building2 size={12} style={{ color: ACCENT, flexShrink: 0 }} />
            <span style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>
              Pre-dim. Estructural
            </span>
            <span
              className="hidden sm:inline"
              style={{
                fontSize: "8px", fontWeight: 900, textTransform: "uppercase",
                letterSpacing: "0.1em", padding: "2px 8px", borderRadius: "999px",
                background: "rgba(245,158,11,0.10)", color: ACCENT,
              }}
            >
              NCh 430 · NCh 433 · Referencia
            </span>
          </div>
        </div>

        <button
          style={{
            display: "flex", alignItems: "center", gap: "6px",
            padding: "6px 14px", borderRadius: "8px",
            fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em",
            background: ACCENT, color: "#1A1203",
            border: "none", cursor: "pointer", flexShrink: 0,
          }}
          onClick={() => requirePro(exportarPDF, "pdfExport")}
        >
          <FileDown size={11} /> Exportar PDF
        </button>
      </div>

      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════ */}
      <div className="px-5 pt-4 space-y-4">

        {/* Aviso legal — restyled con variables CSS, no bg-red-50 estático */}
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
              Este módulo entrega pre-dimensionamiento de referencia (NCh 430/NCh 433). En Chile, el proyecto
              ejecutivo estructural requiere la firma de un Ingeniero Civil Estructural habilitado ante el MOP
              (DS N°10/2018 + LGUC Art. 17). Los resultados no reemplazan el cálculo estructural certificado
              ni el software ETABS/SAP2000.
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
                background: moduloActivo === m.id ? "rgba(245,158,11,0.10)" : "var(--bg-surface)",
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

          {/* ══════════════ LOSA ═══════════════════════════════════════════ */}
          {moduloActivo === "losa" && (
            <motion.div key="losa" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 160px" }}>
                  <label style={labelStyle}>Luz libre (m)</label>
                  <input type="number" step="0.5" value={losa.luceM} onChange={e => setLosa({ luceM: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>Carga total w (kN/m²)</label>
                  <input type="number" step="0.5" value={losa.wKNm2} onChange={e => setLosa({ wKNm2: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <p style={{ fontSize: "9px", color: "var(--text-muted)", flex: "1 1 100%" }}>PP + CM + CV (ej: 2.5+2+2.5 = 7 kN/m²)</p>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="Espesor mínimo" value={`${resultLosa.espesorMinMm} mm`} sub="e = L/30 · NCh 430" accent="#2D6BE4" />
                <KpiCard label="Flecha máx. L/250" value={`${resultLosa.flechaMaxMm.toFixed(1)} mm`} sub="Límite OGUC" accent="#16A34A" ok={resultLosa.cumpleFlechaMin} />
                <KpiCard label="Momento M_max" value={`${resultLosa.momentoKNm} kN·m`} sub="M = w·L²/8 (losa simple)" accent="#7C3AED" />
                <KpiCard label="Cortante V_max" value={`${resultLosa.cortanteKN} kN`} sub="V = w·L/2" accent={ACCENT} />
              </div>
              <Observaciones items={resultLosa.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ VIGA ═══════════════════════════════════════════ */}
          {moduloActivo === "viga" && (
            <motion.div key="viga" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 160px" }}>
                  <label style={labelStyle}>Luz libre (m)</label>
                  <input type="number" step="0.5" value={viga.luceM} onChange={e => setViga({ luceM: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>Carga lineal w (kN/m)</label>
                  <input type="number" step="1" value={viga.wKNm} onChange={e => setViga({ wKNm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                <KpiCard label="Altura mínima" value={`${resultViga.alturaMinMm} mm`} sub="h = L/12 · NCh 430" accent="#2D6BE4" />
                <KpiCard label="Base recomendada" value={`${resultViga.baseRecomMm} mm`} sub="b ≈ h/2" accent="#22D3EE" />
                <KpiCard label="Momento M_max" value={`${resultViga.momentoKNm} kN·m`} sub="M = w·L²/8" accent="#7C3AED" />
                <KpiCard label="Cortante V_max" value={`${resultViga.cortanteKN} kN`} sub="V = w·L/2" accent={ACCENT} />
                <KpiCard label="Armadura As+" value={`${resultViga.armaduraPositiva_cm2} cm²`} sub="M/(0.9·d·fy) ≥ ρ_mín" accent="#16A34A" />
                <KpiCard label="Armadura As-" value={`${resultViga.armaduraNeg_cm2} cm²`} sub="≈50% As+ (apoyo simple)" accent="#16A34A" />
              </div>
              <Observaciones items={resultViga.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ PILAR ══════════════════════════════════════════ */}
          {moduloActivo === "pilar" && (
            <motion.div key="pilar" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 110px" }}>
                  <label style={labelStyle}>Largo b (cm)</label>
                  <input type="number" value={pilar.largoCm} onChange={e => setPilar({ largoCm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 110px" }}>
                  <label style={labelStyle}>Ancho h (cm)</label>
                  <input type="number" value={pilar.anchoCm} onChange={e => setPilar({ anchoCm: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 130px" }}>
                  <label style={labelStyle}>Altura libre (m)</label>
                  <input type="number" step="0.1" value={pilar.altoM} onChange={e => setPilar({ altoM: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 130px" }}>
                  <label style={labelStyle}>Carga axial P (kN)</label>
                  <input type="number" value={pilar.pKN} onChange={e => setPilar({ pKN: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="Esbeltez λ" value={String(resultPilar.esbeltez)} sub="λ = L_ef/r (máx 22 — NCh 430)" accent="#2D6BE4" ok={resultPilar.cumpleEsbeltez} />
                <KpiCard label="P_cr Euler" value={`${resultPilar.cargaCriticaEulerKN} kN`} sub="P_cr = π²EI/L_ef²" accent="#7C3AED" ok={pilar.pKN < resultPilar.cargaCriticaEulerKN} />
                <KpiCard label="Armadura mín." value={`${resultPilar.pAreaMinCm2} cm²`} sub="ρ_mín = 1% Ag · NCh 430" accent="#16A34A" />
                <KpiCard label="Cumple esbeltez" value={resultPilar.cumpleEsbeltez ? "SÍ" : "NO"} sub={resultPilar.cumpleEsbeltez ? "λ ≤ 22" : "Aumentar sección"} accent="#16A34A" ok={resultPilar.cumpleEsbeltez} />
              </div>
              <Observaciones items={resultPilar.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ ZAPATA ═════════════════════════════════════════ */}
          {moduloActivo === "zapata" && (
            <motion.div key="zapata" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 180px" }}>
                  <label style={labelStyle}>Carga de servicio P (kN)</label>
                  <input type="number" value={zapata.pKN} onChange={e => setZapata({ pKN: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>σ_adm suelo (kN/m²)</label>
                  <input type="number" value={zapata.sigmaAdmKNm2} onChange={e => setZapata({ sigmaAdmKNm2: clampPos(e.target.value) })} style={inputStyle} />
                </div>
                <p style={{ fontSize: "9px", color: "var(--text-muted)", flex: "1 1 100%" }}>Del informe de mecánica de suelos (EMS)</p>
              </ConfigPanel>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                <KpiCard label="Área mínima" value={`${resultZapata.areaMinM2.toFixed(2)} m²`} sub="A = P / σ_adm" accent="#2D6BE4" />
                <KpiCard label="Lado zapata cuadrada" value={`${resultZapata.ladoMm} mm`} sub={`√(${resultZapata.areaMinM2.toFixed(2)}) m → ceil`} accent={ACCENT} />
                <KpiCard label="Altura mínima" value={`${resultZapata.alturaMinMm} mm`} sub="h ≥ 40% lado · mín 300mm" accent={ACCENT} />
              </div>
              <Observaciones items={resultZapata.observaciones} />
            </motion.div>
          )}

          {/* ══════════════ SISMO ══════════════════════════════════════════ */}
          {moduloActivo === "sismo" && (
            <motion.div key="sismo" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-3">
              <ConfigPanel>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>Región</label>
                  <select value={sismo.region} onChange={e => setSismo({ region: e.target.value })} style={{ ...inputStyle, textAlign: "left", cursor: "pointer" }}>
                    {StructuralEngine.getZonasSismicas().map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div style={{ flex: "1 1 220px" }}>
                  <label style={labelStyle}>Uso / Categoría</label>
                  <select value={sismo.uso} onChange={e => setSismo({ uso: e.target.value })} style={{ ...inputStyle, textAlign: "left", cursor: "pointer" }}>
                    {StructuralEngine.getUsoEdificios().map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div style={{ flex: "1 1 180px" }}>
                  <label style={labelStyle}>Peso total edificio (kN)</label>
                  <input type="number" value={sismo.pesoKN} onChange={e => setSismo({ pesoKN: clampPos(e.target.value) })} style={inputStyle} />
                </div>
              </ConfigPanel>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <KpiCard label="Zona sísmica" value={resultSismo.zona} sub={`DS N°61 · Región: ${sismo.region}`} accent="#DC2626" />
                <KpiCard label="Factor Z" value={String(resultSismo.Z)} sub="Factor de zona" accent="#DC2626" />
                <KpiCard label="Factor I" value={String(resultSismo.I)} sub="Importancia" accent="#DC2626" />
                <KpiCard label="F. Basal (simplificada)" value={`${resultSismo.fuerzaBasalKN} kN`} sub="F = Z·I·C·P (C=0.25)" accent="#DC2626" />
              </div>
              <Observaciones items={resultSismo.observaciones} />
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
            <Building2 size={13} style={{ color: ACCENT }} /> Fórmulas y Referencias Normativas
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
                <p style={{ color: "#2D6BE4", fontWeight: 900, textTransform: "uppercase" }}>Losa: e_mín = L/30 · M = w·L²/8 · V = w·L/2 · Flecha L/250 [NCh 430 Art. 9.5]</p>
                <p style={{ color: "#22D3EE", fontWeight: 900, textTransform: "uppercase" }}>Viga: h_mín = L/12 · As = M/(0.9·d·fy) · ρ_mín = 0.18% · ρ_máx = 2.0% [NCh 430]</p>
                <p style={{ color: ACCENT, fontWeight: 900, textTransform: "uppercase" }}>Pilar: λ = L_ef/r ≤ 22 · P_cr = π²EI/L_ef² · ρ_long 1-2% [NCh 430 Art. 21]</p>
                <p style={{ color: "#16A34A", fontWeight: 900, textTransform: "uppercase" }}>Zapata: A = P/σ_adm · h_mín = 300mm [NCh 2369]</p>
                <p style={{ color: "#DC2626", fontWeight: 900, textTransform: "uppercase" }}>Sismo: F = Z·I·C·P (simplif.) · distribuir por altura [NCh 433 / DS N°61]</p>
                <p style={{ color: "var(--text-muted)", fontSize: "9px", marginTop: "8px", lineHeight: 1.5 }}>
                  Materiales: fc&apos; = 25 MPa (G25 NCh 170) | fy = 420 MPa (A630-420H) | E_H = 23500 MPa | E_A = 200000 MPa
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
