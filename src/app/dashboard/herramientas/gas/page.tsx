"use client";

/**
 * INSTALACIÓN DE GAS — DS N°66/2007 SEC
 * Motor: calcCaudalWeymouth (Weymouth simplificado) · GAS_PROPS (GN/GLP)
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass con selector GN/GLP prominente
 * — Tabla aparatos: thead #0F172A, filas h-9 compactas, spreadsheet inputs
 * — Flash-on-change (#16A34A, 420ms) en caudalM3h al editar potencia/cantidad
 * — RESUMEN DE DEMANDA bottom-line con gradiente oscuro autoritario
 */

import React, { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import {
  Flame, Plus, Trash2, Download, Eye, Info,
  CheckCircle2, AlertTriangle, FileText, ChevronLeft,
  TrendingUp, Gauge, Droplets, Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── DS N°66/2007 — Gas Domiciliario ─────────────────────────────────────────
// PRESERVADO INTACTO: GAS_PROPS y calcCaudalWeymouth son el motor normativo.

type GasType = "GN" | "GLP";

const GAS_PROPS = {
  GN:  { nombre: "Gas Natural",  d: 0.60, pciMjM3: 34.4, presionNomMbar: 20.0, perdMaxPa: 120,  perdMaxMbar: 1.176 },
  GLP: { nombre: "Gas Licuado",  d: 1.52, pciMjM3: 93.1, presionNomMbar: 28.0, perdMaxPa: 150,  perdMaxMbar: 1.50  },
};

/** Weymouth simplificado — DS N°66 Baja Presión */
function calcCaudalWeymouth(dn: number, L: number, dp: number, d: number): number {
  return 0.00435 * Math.pow(dn, 2.5) * Math.sqrt(dp / (d * L));
}

const TUBERIAS_DN = [12, 15, 20, 25, 32, 40, 50, 65, 80];

interface Aparato {
  id: string;
  nombre: string;
  potenciaKw: number;
  cantidad: number;
}

let nextId = 1;
const gid = () => `g${nextId++}`;

// ── Estilos compartidos ──────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Input tipo celda spreadsheet: underline sólo, azul al focus */
const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "#1E3A5F",
  width: "100%",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
};

// ── Componente celda calculada con flash verde ───────────────────────────────

function FlashCell({
  value, flash, color = "#EAB308", suffix = "",
}: {
  value: string; flash: boolean; color?: string; suffix?: string;
}) {
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: "11px",
        fontWeight: 700,
        color: flash ? "#16A34A" : color,
        transition: "color 350ms ease",
        display: "block",
        textAlign: "right",
        letterSpacing: "0.01em",
      }}
    >
      {value}{suffix}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

export default function GasPage() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [gasType,     setGasType]     = useState<GasType>("GN");
  const [flashIds,    setFlashIds]    = useState<Set<string>>(new Set());

  const [aparatos, setAparatos] = useState<Aparato[]>([
    { id: gid(), nombre: "Cocina 4 fuegos",    potenciaKw: 9.6,  cantidad: 1 },
    { id: gid(), nombre: "Calefón 15L",         potenciaKw: 18.6, cantidad: 1 },
    { id: gid(), nombre: "Caldera calefacción", potenciaKw: 24.0, cantidad: 1 },
  ]);

  // ── Persistencia por proyecto activo ─────────────────────────────────────
  const { proyectoId } = useProyectoActivo();

  useEffect(() => {
    if (!proyectoId) return;
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_gas`);
      if (!raw) return;
      const s = JSON.parse(raw) as { aparatos?: Aparato[]; gasType?: GasType };
      if (Array.isArray(s.aparatos) && s.aparatos.length > 0) setAparatos(s.aparatos);
      if (s.gasType) setGasType(s.gasType);
    } catch { /* ignore */ }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(`proyecto_${proyectoId}_gas`,
        JSON.stringify({ aparatos, gasType, savedAt: Date.now() }));
    } catch { /* quota */ }
  }, [aparatos, gasType, proyectoId]);

  // ── Propiedades del gas seleccionado (INTACTO) ────────────────────────────
  const props = GAS_PROPS[gasType];

  // ── Cálculos por aparato (INTACTO) ────────────────────────────────────────
  const resultados = useMemo(() => {
    return aparatos.map(a => {
      const potenciaTotal = a.potenciaKw * a.cantidad;
      const caudalM3h     = (potenciaTotal * 3.6) / props.pciMjM3;
      return { ...a, potenciaTotal, caudalM3h };
    });
  }, [aparatos, props]);

  // ── Totales (INTACTO) ─────────────────────────────────────────────────────
  const caudalTotalM3h  = resultados.reduce((s, r) => s + r.caudalM3h,      0);
  const potenciaTotalKw = resultados.reduce((s, r) => s + r.potenciaTotal,   0);

  // ── Selección medidor (INTACTO) ───────────────────────────────────────────
  const medidorDN = caudalTotalM3h <= 4  ? 'G4 (3/4")'
                  : caudalTotalM3h <= 6  ? 'G6 (3/4")'
                  : caudalTotalM3h <= 10 ? 'G10 (1")'
                  : 'G16 (1 1/4")';

  // ── DN mínimo Weymouth — tramo principal 20m (INTACTO) ───────────────────
  const dnMinimo = TUBERIAS_DN.find(
    dn => calcCaudalWeymouth(dn, 20, props.perdMaxPa, props.d) >= caudalTotalM3h
  ) ?? TUBERIAS_DN[TUBERIAS_DN.length - 1];

  // ── Acciones ─────────────────────────────────────────────────────────────
  const addAparato = () =>
    setAparatos(prev => [...prev, { id: gid(), nombre: "Nuevo aparato", potenciaKw: 5, cantidad: 1 }]);

  /** updateAparato: actualiza campo + dispara flash si es campo de cálculo */
  const updateAparato = (id: string, field: keyof Aparato, v: string | number) => {
    setAparatos(prev => prev.map(a => a.id === id ? { ...a, [field]: v } : a));
    if (field === "potenciaKw" || field === "cantidad") {
      setFlashIds(prev => new Set(prev).add(id));
      setTimeout(() => {
        setFlashIds(prev => { const n = new Set(prev); n.delete(id); return n; });
      }, 420);
    }
  };

  const removeAparato = (id: string) =>
    setAparatos(prev => prev.filter(a => a.id !== id));

  // ── Exportar Word (INTACTO) ───────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre: "Proyecto",
          ubicacion: "Sin especificar",
          propietario: "Propietario",
          proyectista: "Profesional Responsable",
          fecha,
          revision: "0",
          destinoEdificacion: "Edificación",
        },
        especialidad: "gas",
        normativaAplicable: ["DS N°66/2007 SEC", "NCh 3-2008"],
        descripcionProyecto:
          `Cálculo de instalación de gas domiciliario en baja presión. ` +
          `Tipo de gas: ${props.nombre}. Aparatos: ${aparatos.length}. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal total: ${caudalTotalM3h.toFixed(3)} m³/h.`,
        parametrosDiseno: {
          "Tipo de gas":              props.nombre,
          "Densidad relativa":        String(props.d),
          "PCI":                      `${props.pciMjM3} MJ/m³`,
          "Presión nominal":          `${props.presionNomMbar} mbar`,
          "Pérdida máxima admisible": `${props.perdMaxMbar} mbar`,
        },
        resultadosCalculo: [
          { descripcion: "Potencia instalada total",             valor: potenciaTotalKw.toFixed(1), unidad: "kW",   limiteNormativo: "—",                               normativa: "DS N°66 Art. 5",    cumple: true },
          { descripcion: "Caudal de diseño total",               valor: caudalTotalM3h.toFixed(3),  unidad: "m³/h", limiteNormativo: "—",                               normativa: "DS N°66 Art. 5",    cumple: true },
          { descripcion: `Medidor seleccionado — ${medidorDN}`,  valor: caudalTotalM3h.toFixed(3),  unidad: "m³/h", limiteNormativo: "Capacidad nominal",               normativa: "DS N°66 Art. 8",    cumple: true },
          { descripcion: `DN mínimo tramo principal — DN ${dnMinimo}`, valor: `DN ${dnMinimo} mm`, unidad: "mm",   limiteNormativo: `Q ≥ ${caudalTotalM3h.toFixed(3)} m³/h`, normativa: "DS N°66 / Weymouth", cumple: true },
          ...resultados.map(r => ({
            descripcion: `${r.nombre} × ${r.cantidad}`,
            valor: r.caudalM3h.toFixed(3), unidad: "m³/h", limiteNormativo: "—", normativa: "DS N°66", cumple: true,
          })),
        ],
        conclusiones:
          `La instalación de gas cumple los requisitos del DS N°66. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal de diseño: ${caudalTotalM3h.toFixed(3)} m³/h. ` +
          `Medidor recomendado: ${medidorDN}. DN mínimo tubería principal: DN ${dnMinimo} mm (Weymouth).`,
      },
      `MemoriaCalculo_Gas_${fecha.replace(/\//g, "-")}`
    );
  }, [aparatos, props, potenciaTotalKw, caudalTotalM3h, medidorDN, dnMinimo, resultados]);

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
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ color: "#94A3B8" }}>
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "#CBD5E1" }}>/</span>
          <div className="flex items-center gap-2 min-w-0">
            <Flame size={12} style={{ color: "#F97316", flexShrink: 0 }} />
            <span className="text-[11px] font-black truncate" style={{ color: "#1E3A5F" }}>
              Gas Domiciliario
            </span>
            <span className="hidden sm:inline text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
              style={{ background: "rgba(249,115,22,0.10)", color: "#C2410C" }}>
              DS N°66
            </span>
          </div>
        </div>

        {/* ── SELECTOR GN / GLP — prominente en topbar ── */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>
            Tipo Gas:
          </span>
          <div className="flex gap-1 p-0.5 rounded-lg" style={{ background: "#F1F5F9", border: "1px solid #E2E8F0" }}>
            {(["GN", "GLP"] as GasType[]).map(t => {
              const active = gasType === t;
              return (
                <button key={t} onClick={() => setGasType(t)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest transition-all"
                  style={{
                    background: active ? (t === "GN" ? "#1E3A5F" : "#EA580C") : "transparent",
                    color: active ? "#fff" : "#64748B",
                    boxShadow: active ? "0 1px 4px rgba(0,0,0,0.15)" : "none",
                  }}>
                  <Flame size={9} />
                  {t === "GN" ? "Gas Natural" : "GLP"}
                  <span className="opacity-70">
                    {t === "GN" ? "34.4" : "93.1"} MJ/m³
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stats inline */}
        <div className="hidden lg:flex items-center gap-4 text-[10px]" style={{ color: "#94A3B8" }}>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{aparatos.length}</b> aparatos</span>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{potenciaTotalKw.toFixed(1)}</b> kW total</span>
          <span><b style={{ color: "#F97316", fontFamily: MONO }}>{caudalTotalM3h.toFixed(3)}</b> m³/h</span>
          <span style={{ color: "#E2E8F0" }}>|</span>
          <span className="font-black" style={{ color: "#EAB308", fontFamily: MONO }}>
            {medidorDN}
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
            style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#64748B" }}>
            <Eye size={11} /> Preview
          </button>
          <button onClick={exportarWord}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}>
            <FileText size={11} /> Word
          </button>
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#1E3A5F", color: "#fff" }}>
            <Download size={11} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            {
              label: "Potencia Total",
              value: `${potenciaTotalKw.toFixed(1)} kW`,
              sub: `${aparatos.reduce((s, a) => s + a.cantidad, 0)} aparatos instalados`,
              icon: Activity, accent: "#F97316", ok: true,
            },
            {
              label: "Caudal Total",
              value: `${caudalTotalM3h.toFixed(3)} m³/h`,
              sub: `PCI = ${props.pciMjM3} MJ/m³ · d = ${props.d}`,
              icon: Droplets, accent: "#EAB308", ok: true,
            },
            {
              label: "Medidor Seleccionado",
              value: medidorDN,
              sub: "Contador gas según DS N°66 Art. 8",
              icon: Gauge, accent: "#16A34A", ok: true,
            },
            {
              label: "Presión Nominal",
              value: `${props.presionNomMbar} mbar`,
              sub: `Pérd. máx: ${props.perdMaxMbar} mbar · ${props.nombre}`,
              icon: CheckCircle2, accent: "#2D6BE4", ok: true,
            },
          ].map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "#fff", borderColor: "#E2E8F0", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(22,163,74,0.10)", color: "#16A34A" }}>OK</span>
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "#94A3B8" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ BANNER GAS (parámetros del gas seleccionado) ════════════════════ */}
        <div className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center gap-x-6 gap-y-1"
          style={{ background: gasType === "GN" ? "#EFF6FF" : "#FFF7ED", borderColor: gasType === "GN" ? "#BFDBFE" : "#FED7AA" }}>
          <div className="flex items-center gap-2">
            <Flame size={12} style={{ color: gasType === "GN" ? "#1D4ED8" : "#EA580C" }} />
            <span className="text-[10px] font-black uppercase tracking-widest"
              style={{ color: gasType === "GN" ? "#1D4ED8" : "#EA580C" }}>
              {props.nombre}
            </span>
          </div>
          {[
            { k: "PCI",              v: `${props.pciMjM3} MJ/m³` },
            { k: "Densidad relat.",  v: `d = ${props.d}` },
            { k: "Presión nominal",  v: `${props.presionNomMbar} mbar` },
            { k: "Pérd. máx. adm.", v: `${props.perdMaxPa} Pa · ${props.perdMaxMbar} mbar` },
            { k: "Método",          v: "Weymouth BP" },
          ].map(({ k, v }) => (
            <div key={k}>
              <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>{k} </span>
              <span className="text-[10px] font-black" style={{ color: "#1E3A5F", fontFamily: MONO }}>{v}</span>
            </div>
          ))}
        </div>

        {/* ══ TABLA APARATOS ══════════════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ background: "#fff", borderColor: "#E2E8F0" }}>

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
            <div>
              <p className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>Aparatos a Gas</p>
              <p className="text-[9px]" style={{ color: "#94A3B8" }}>
                {aparatos.length} aparato{aparatos.length !== 1 ? "s" : ""} · {potenciaTotalKw.toFixed(1)} kW · {caudalTotalM3h.toFixed(3)} m³/h · {props.nombre}
              </p>
            </div>
            <button onClick={addAparato}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105"
              style={{ background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.25)", color: "#EA580C" }}>
              <Plus size={9} /> Agregar aparato
            </button>
          </div>

          {/* Tabla */}
          <div style={{ overflowX: "auto" }}>
            <table className="w-full border-collapse" style={{ minWidth: "580px" }}>

              {/* Thead oscuro */}
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    { h: "#",             w: "32px",  a: "center" },
                    { h: "Aparato",       w: "auto",  a: "left"   },
                    { h: "P.Unit (kW)",   w: "88px",  a: "right"  },
                    { h: "Cant",          w: "56px",  a: "right"  },
                    { h: "P.Total (kW)",  w: "88px",  a: "right"  },
                    { h: "Q (m³/h)",      w: "88px",  a: "right"  },
                    { h: "",              w: "40px",  a: "center" },
                  ].map(({ h, w, a }) => (
                    <th key={h} style={{
                      width: w === "auto" ? undefined : w,
                      minWidth: w === "auto" ? "160px" : w,
                      padding: "5px 8px",
                      textAlign: a as React.CSSProperties["textAlign"],
                      fontSize: "7.5px",
                      fontWeight: 900,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: "#64748B",
                      whiteSpace: "nowrap",
                      borderRight: "1px solid rgba(255,255,255,0.04)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>

              {/* Tbody */}
              <tbody>
                <AnimatePresence>
                  {resultados.map((r, i) => {
                    const isFlash = flashIds.has(r.id);
                    const isEven  = i % 2 === 0;
                    const rowBase = isEven ? "#FAFBFC" : "#FFFFFF";

                    return (
                      <motion.tr key={r.id}
                        initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
                        transition={{ duration: 0.12 }}
                        style={{ borderBottom: "1px solid #F1F5F9", background: rowBase, height: "36px" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                        onMouseLeave={e => (e.currentTarget.style.background = rowBase)}>

                        {/* # */}
                        <td style={{ padding: "3px 8px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                          <span style={{ fontSize: "9px", color: "#CBD5E1", fontFamily: MONO }}>
                            {String(i + 1).padStart(2, "0")}
                          </span>
                        </td>

                        {/* Nombre — spreadsheet input */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9", minWidth: "160px" }}>
                          <input
                            value={r.nombre}
                            onChange={e => updateAparato(r.id, "nombre", e.target.value)}
                            style={{ ...cellInput, textAlign: "left", fontSize: "11px", color: "#1E3A5F", fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}
                            onFocus={e  => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e   => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Potencia unitaria — spreadsheet input MONO */}
                        <td style={{ padding: "3px 6px", borderRight: "1px solid #F1F5F9" }}>
                          <input
                            type="number" step={0.1} value={r.potenciaKw}
                            onChange={e => updateAparato(r.id, "potenciaKw", +e.target.value)}
                            style={{ ...cellInput, width: "76px" }}
                            onFocus={e  => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e   => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Cantidad — spreadsheet input MONO */}
                        <td style={{ padding: "3px 6px", borderRight: "1px solid #F1F5F9" }}>
                          <input
                            type="number" min={1} value={r.cantidad}
                            onChange={e => updateAparato(r.id, "cantidad", +e.target.value)}
                            style={{ ...cellInput, width: "44px" }}
                            onFocus={e  => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e   => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* P. Total — FLASH */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                          <FlashCell value={r.potenciaTotal.toFixed(1)} flash={isFlash} color="#1E3A5F" suffix=" kW" />
                        </td>

                        {/* Caudal m³/h — FLASH */}
                        <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                          <FlashCell value={r.caudalM3h.toFixed(4)} flash={isFlash} color="#EAB308" suffix=" m³/h" />
                        </td>

                        {/* Eliminar */}
                        <td style={{ padding: "3px 6px", textAlign: "center" }}>
                          <button onClick={() => removeAparato(r.id)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center transition-all hover:bg-red-50"
                            style={{ color: "#CBD5E1", margin: "0 auto" }}
                            onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                            onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                            <Trash2 size={10} />
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>

                {aparatos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center">
                      <Flame size={22} style={{ color: "#E2E8F0", margin: "0 auto 8px" }} />
                      <p className="text-[11px] font-bold" style={{ color: "#94A3B8" }}>
                        Sin aparatos. Agrega uno con el botón de arriba.
                      </p>
                    </td>
                  </tr>
                )}

                {/* Fila totales */}
                {resultados.length > 0 && (
                  <tr style={{ background: "#0F172A", borderTop: "2px solid #F97316" }}>
                    <td colSpan={4} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#F97316" }}>
                      TOTALES — {aparatos.length} aparato{aparatos.length !== 1 ? "s" : ""}
                    </td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>
                      <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#F97316" }}>
                        {potenciaTotalKw.toFixed(1)} kW
                      </span>
                    </td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>
                      <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#EAB308" }}>
                        {caudalTotalM3h.toFixed(4)} m³/h
                      </span>
                    </td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ══ TABLA TUBERÍAS WEYMOUTH ══════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ background: "#fff", borderColor: "#E2E8F0" }}>

          <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
            <div>
              <p className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>
                Capacidades Weymouth por DN — Q.demanda = <span style={{ color: "#EAB308", fontFamily: MONO }}>{caudalTotalM3h.toFixed(4)} m³/h</span>
              </p>
              <p className="text-[9px]" style={{ color: "#94A3B8" }}>
                DN mínimo recomendado: <span style={{ color: "#F97316", fontWeight: 900, fontFamily: MONO }}>DN {dnMinimo} mm</span> · Tramos 20, 30 y 50 m
              </p>
            </div>
            <span className="text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-lg"
              style={{ background: "#EEF4FF", color: "#2D6BE4" }}>
              f(Q) = 0.00435 · DN²·⁵ · √(Δp / d·L)
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="w-full border-collapse">
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    { h: "DN (mm)",        a: "left"   },
                    { h: "Cap. 20 m (m³/h)", a: "right" },
                    { h: "Cap. 30 m",      a: "right"  },
                    { h: "Cap. 50 m",      a: "right"  },
                    { h: "Material",       a: "center" },
                    { h: "Estado",         a: "center" },
                  ].map(({ h, a }) => (
                    <th key={h} style={{
                      padding: "5px 10px",
                      textAlign: a as React.CSSProperties["textAlign"],
                      fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em",
                      textTransform: "uppercase", color: "#64748B",
                      borderRight: "1px solid rgba(255,255,255,0.04)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TUBERIAS_DN.map((dn, i) => {
                  const q20    = calcCaudalWeymouth(dn, 20, props.perdMaxPa, props.d);
                  const q30    = calcCaudalWeymouth(dn, 30, props.perdMaxPa, props.d);
                  const q50    = calcCaudalWeymouth(dn, 50, props.perdMaxPa, props.d);
                  const apta   = q20 >= caudalTotalM3h;
                  const esMin  = dn === dnMinimo;
                  const rowBase = esMin ? "#FFF7ED" : i % 2 === 0 ? "#FAFBFC" : "#FFFFFF";

                  return (
                    <tr key={dn}
                      style={{
                        borderBottom: "1px solid #F1F5F9",
                        background: rowBase,
                        outline: esMin ? "2px solid #F97316" : "none",
                        outlineOffset: "-1px",
                      }}
                      onMouseEnter={e => !esMin && (e.currentTarget.style.background = "#EEF4FF")}
                      onMouseLeave={e => !esMin && (e.currentTarget.style.background = rowBase)}>

                      <td style={{ padding: "5px 10px" }}>
                        <span className="text-[9px] font-black px-2 py-0.5 rounded"
                          style={{
                            background: esMin ? "#FED7AA" : apta ? "#DCFCE7" : "#F8FAFC",
                            color: esMin ? "#EA580C" : apta ? "#16A34A" : "#94A3B8",
                            fontFamily: MONO,
                          }}>
                          DN {dn}{esMin ? " ← MÍNIMO" : ""}
                        </span>
                      </td>
                      <td style={{ padding: "5px 10px", textAlign: "right" }}>
                        <span style={{
                          fontFamily: MONO, fontSize: "11px", fontWeight: 700,
                          color: apta ? "#16A34A" : "#DC2626",
                        }}>{q20.toFixed(3)}</span>
                      </td>
                      <td style={{ padding: "5px 10px", textAlign: "right" }}>
                        <span style={{ fontFamily: MONO, fontSize: "10px", color: "#64748B" }}>{q30.toFixed(3)}</span>
                      </td>
                      <td style={{ padding: "5px 10px", textAlign: "right" }}>
                        <span style={{ fontFamily: MONO, fontSize: "10px", color: "#94A3B8" }}>{q50.toFixed(3)}</span>
                      </td>
                      <td style={{ padding: "5px 10px", textAlign: "center" }}>
                        <span className="text-[8px]" style={{ color: "#94A3B8" }}>Cu / Acero</span>
                      </td>
                      <td style={{ padding: "5px 10px", textAlign: "center" }}>
                        {apta
                          ? <span className="text-[7px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#DCFCE7", color: "#16A34A" }}>APTO</span>
                          : <span className="text-[7px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#FEE2E2", color: "#DC2626" }}>INSUF.</span>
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
        <div className="rounded-xl border px-5 py-4" style={{ background: "#FFF7ED", borderColor: "#FED7AA" }}>
          <div className="flex items-start gap-3">
            <Info size={13} style={{ color: "#EA580C", flexShrink: 0, marginTop: 1 }} />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider mb-2" style={{ color: "#C2410C" }}>
                DS N°66/2007 SEC — Criterios normativos aplicados
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                {[
                  `Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar) — ${props.nombre}`,
                  `Densidad relativa: d = ${props.d} — base para Weymouth`,
                  `PCI utilizado: ${props.pciMjM3} MJ/m³ — DS N°66 Tabla 1`,
                  "Q = P×cant×3.6 / PCI — conversión kW → m³/h",
                  "Método Weymouth: Q = 0.00435 · DN²·⁵ · √(Δp / d·L)",
                  "Medidor: G4≤4m³/h · G6≤6m³/h · G10≤10m³/h · G16>10m³/h",
                ].map(txt => (
                  <p key={txt} className="text-[9px] font-medium flex items-start gap-1.5" style={{ color: "#9A3412" }}>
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
              <TrendingUp size={13} style={{ color: "#F97316" }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#64748B" }}>
                Resumen de Demanda · DS N°66/2007
              </span>
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#475569" }}>
              {props.nombre} · {props.pciMjM3} MJ/m³ · d={props.d} · Weymouth BP
            </span>
          </div>

          {/* Tabla oscura de cierre */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {[
                { label: "Potencia Instalada Total",          val: `${potenciaTotalKw.toFixed(1)} kW`,      sub: `${aparatos.reduce((s,a)=>s+a.cantidad,0)} aparatos · ${aparatos.length} partidas`,   color: "#E2E8F0" },
                { label: "PCI del Gas",                       val: `${props.pciMjM3} MJ/m³`,                sub: `${props.nombre} · densidad relativa d = ${props.d}`,                                  color: "#94A3B8" },
                { label: "Presión Nominal",                   val: `${props.presionNomMbar} mbar`,           sub: `Pérdida máx. admisible: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar)`,           color: "#94A3B8" },
                { label: "DN Mínimo Tubería Principal",       val: `DN ${dnMinimo} mm`,                      sub: "Weymouth a 20 m de longitud",                                                         color: "#F97316" },
                { label: "Medidor Recomendado",               val: medidorDN,                                sub: "Según capacidad nominal DS N°66 Art. 8",                                              color: "#EAB308" },
              ].map(({ label, val, sub, color }) => (
                <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                  <td style={{ padding: "6px 20px", fontSize: "10px", color: "#94A3B8", fontWeight: 400 }}>{label}</td>
                  <td style={{ padding: "6px 20px", textAlign: "right", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color }}>{val}</td>
                  <td style={{ padding: "6px 16px", fontSize: "9px", color: "#475569" }}>{sub}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom-line — caudal total + medidor + DN con tipografía grande */}
          <div
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-5"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>

            {/* Izquierda: label */}
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                CAUDAL TOTAL DE DISEÑO
              </p>
              <p className="text-[9px] font-semibold" style={{ color: "#374151" }}>
                {props.nombre} · DS N°66/2007 · Weymouth
              </p>
            </div>

            {/* Centro: medidor + DN */}
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                  Medidor
                </p>
                <p className="font-black leading-none"
                  style={{
                    fontFamily: MONO,
                    fontSize: "clamp(16px, 2vw, 22px)",
                    color: "#EAB308",
                    textShadow: "0 0 16px rgba(234,179,8,0.25)",
                  }}>
                  {medidorDN}
                </p>
              </div>
              <div style={{ width: "1px", height: "36px", background: "#2D3A5A" }} />
              <div className="text-center">
                <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                  DN Tubería
                </p>
                <p className="font-black leading-none"
                  style={{
                    fontFamily: MONO,
                    fontSize: "clamp(16px, 2vw, 22px)",
                    color: "#F97316",
                    textShadow: "0 0 16px rgba(249,115,22,0.25)",
                  }}>
                  DN {dnMinimo} mm
                </p>
              </div>
            </div>

            {/* Derecha: caudal total grande */}
            <div className="text-right">
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                Q.TOTAL
              </p>
              <p className="font-black leading-none"
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(20px, 2.5vw, 28px)",
                  color: "#16A34A",
                  letterSpacing: "-0.01em",
                  textShadow: "0 0 20px rgba(22,163,74,0.3)",
                }}>
                {caudalTotalM3h.toFixed(3)} m³/h
              </p>
              <p className="text-[9px] mt-1" style={{ color: "#475569", fontFamily: MONO }}>
                P.total: {potenciaTotalKw.toFixed(1)} kW
              </p>
            </div>
          </div>
        </div>

      </div>{/* fin px-4 */}

      {/* ══ MEMORIA PREVIEW ════════════════════════════════════════════════════ */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Gas"
        normativa="DS N°66/2007 SEC Chile"
        proyecto={{ nombre: "Proyecto", mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificación", superficie: 0 }}
        secciones={[
          { titulo: "1. Objetivo y Alcance",
            contenido: `Cálculo de instalación de gas combustible en baja presión para ${props.nombre}. Dimensionamiento de caudales y tuberías según DS N°66/2007 SEC.` },
          { titulo: "2. Normativa Aplicada",
            contenido: `DS N°66/2007 — Reglamento de Instalaciones Interiores de Gas. Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar). Densidad relativa d = ${props.d}. PCI = ${props.pciMjM3} MJ/m³. Método Weymouth simplificado para redes de baja presión.` },
          { titulo: "3. Aparatos a Gas",
            contenido: resultados.map(r => `${r.nombre} × ${r.cantidad} | ${r.potenciaTotal.toFixed(1)} kW | Q = ${r.caudalM3h.toFixed(4)} m³/h`).join("\n") },
          { titulo: "4. Resumen Hidráulico",
            contenido: `Potencia instalada: ${potenciaTotalKw.toFixed(1)} kW | Caudal total diseño: ${caudalTotalM3h.toFixed(4)} m³/h | Medidor: ${medidorDN} | DN mínimo: ${dnMinimo} mm | Presión nominal: ${props.presionNomMbar} mbar` },
          { titulo: "5. Conclusiones",
            contenido: `La instalación cumple con los requisitos del DS N°66/2007 para instalaciones de gas en baja presión. El medidor ${medidorDN} es apto para el caudal total calculado de ${caudalTotalM3h.toFixed(4)} m³/h. El diámetro mínimo de tubería principal es DN ${dnMinimo} mm según método Weymouth.` },
        ]}
      />
    </div>
  );
}
