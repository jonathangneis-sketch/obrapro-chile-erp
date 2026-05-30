"use client";

/**
 * INSTALACIÓN DE GAS — Baja Presión
 * DS N°66/2007 SEC Chile — Fórmula de Renouard Simplificada
 * Cálculo de red interior, cilindros/estanques, ventilación
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame, Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, ChevronDown, ChevronUp, Settings, Thermometer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ─── Tipos ──────────────────────────────────────────────────────────────────

type TipoGas = "GLP" | "GN" | "GC";

interface Artefacto {
  id: string;
  nombre: string;
  tipo: string;
  potenciaKw: number;
  cantidad: number;
  // calculado
  caudalM3h: number;
  caudalTotalM3h: number;
}

interface Tramo {
  id: string;
  nombre: string;
  longitudM: number;
  caudal: number;         // m³/h
  diametroNominal: string;
  diametroMm: number;     // diámetro interior mm
  deltaPPa: number;       // caída de presión (Pa)
  deltaPAcum: number;     // acumulada desde inicio
  cumple: boolean;
}

interface ProyectoGas {
  nombre: string;
  tipoGas: TipoGas;
  comuna: string;
  presionServicio: number;  // mbar
}

// ─── Propiedades de gases ────────────────────────────────────────────────────
// DS N°66 Art. 3 — valores de referencia

const GAS_PROPS: Record<TipoGas, { nombre: string; d: number; PCI: number; presionMbar: number; dpMaxMbar: number }> = {
  GLP: { nombre: "Gas Licuado Petróleo (GLP)", d: 1.52, PCI: 93.1,  presionMbar: 28, dpMaxMbar: 1.5 },
  GN:  { nombre: "Gas Natural (GN)",            d: 0.60, PCI: 34.4,  presionMbar: 20, dpMaxMbar: 1.5 },
  GC:  { nombre: "Gas de Ciudad (GC)",          d: 0.80, PCI: 17.5,  presionMbar: 15, dpMaxMbar: 1.5 },
};

// Artefactos típicos (DS 66 Art. 17)
const ARTEFACTOS_TIPO = {
  "Cocina 4 Platos":       { kw: 10.0 },
  "Calefón 11 L/min":      { kw: 20.0 },
  "Caldera Mural 24kW":    { kw: 24.0 },
  "Calefactor Ambiente":   { kw: 4.0  },
  "Secadora Gas":          { kw: 7.0  },
  "Termo Gas 200L":        { kw: 6.0  },
  "Horno Gas":             { kw: 5.0  },
  "Calefón 14 L/min":      { kw: 28.0 },
};

// Temperaturas de diseño por comuna (DS 66 Anexo)
const TEMPERATURAS: Record<string, number> = {
  "Santiago": 15, "Valparaíso": 15, "Concepción": 12, "Temuco": 10,
  "Valdivia": 10, "Puerto Montt": 8, "Punta Arenas": 5, "Antofagasta": 18,
  "Iquique": 20, "Calama": 12, "La Serena": 15, "Rancagua": 12, "Talca": 12,
  "Coyhaique": 5, "Osorno": 8, "Arica": 20,
};

// Diámetros comerciales cobre tipo L (mm interiores) — DS 66 / NCh 396
const DIAMETROS_GAS = [
  { nominal: '3/8"', di: 11.18 },
  { nominal: '1/2"', di: 13.84 },
  { nominal: '3/4"', di: 19.94 },
  { nominal: '1"',   di: 26.04 },
  { nominal: '1-1/4"', di: 32.13 },
  { nominal: '1-1/2"', di: 38.22 },
  { nominal: '2"',   di: 50.42 },
];

// Tasa de vaporización GLP (kg/h) por temperatura — DS 66 Anexo B
const VAPORIZACION: Record<string, Record<number, number>> = {
  "Cilindro 15kg":  { 5: 0.29, 8: 0.45, 10: 0.58, 12: 0.73, 15: 1.00 },
  "Cilindro 45kg":  { 5: 0.88, 8: 1.35, 10: 1.75, 12: 2.20, 15: 3.00 },
  "Estanque 200kg": { 5: 2.50, 8: 4.00, 10: 5.00, 12: 6.30, 15: 8.50 },
  "Estanque 500kg": { 5: 5.00, 8: 8.00, 10: 10.0, 12: 12.5, 15: 17.0 },
};

const PCI_GLP_MJ_KG = 46.3;
const DP_MAX_BAJA = 100; // Pa — pérdida máxima red baja presión DS 66 Art. 72

function uid() { return Math.random().toString(36).slice(2, 9); }

// ─── Motor de Cálculo — Renouard Simplificado ────────────────────────────────
// ΔP (mbar) = 22.5 · d · L · Q^1.82 / D^4.82
// Donde: d = densidad relativa, L = long. equiv. (m), Q = caudal (m³/h a 15°C), D = diámetro interior (mm)

function calcDeltaP(d: number, L: number, Leq: number, Q: number, Di: number): number {
  if (Di <= 0 || Q <= 0 || L <= 0) return 0;
  return 22.5 * d * (L + Leq) * Math.pow(Q, 1.82) / Math.pow(Di, 4.82);
}

// Conversión kW → m³/h
function kwToM3h(kw: number, PCI_MJm3: number): number {
  return (kw * 3.6) / PCI_MJm3;
}

// Selección diámetro mínimo por caudal + longitud + DP máx
function seleccionarDiametro(d: number, L: number, Q: number, dpMaxMbar: number): { nominal: string; di: number } {
  for (const dim of DIAMETROS_GAS) {
    const dp = calcDeltaP(d, L, L * 0.3, Q, dim.di);
    if (dp <= dpMaxMbar) return dim;
  }
  return DIAMETROS_GAS[DIAMETROS_GAS.length - 1];
}

// ─── Página Principal ─────────────────────────────────────────────────────────

export default function GasPage() {
  const [proyecto, setProyecto] = useState<ProyectoGas>({
    nombre: "Instalación Gas Residencial",
    tipoGas: "GLP",
    comuna: "Santiago",
    presionServicio: 28,
  });

  const [artefactos, setArtefactos] = useState<Artefacto[]>([
    crearArtefacto("Cocina 4 Platos", 1),
    crearArtefacto("Calefón 11 L/min", 1),
  ]);

  const [tramos, setTramos] = useState<Tramo[]>([]);
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  const gasProps = GAS_PROPS[proyecto.tipoGas];
  const temp = TEMPERATURAS[proyecto.comuna] ?? 15;

  function crearArtefacto(tipo: string, cantidad = 1): Artefacto {
    const data = ARTEFACTOS_TIPO[tipo as keyof typeof ARTEFACTOS_TIPO] ?? { kw: 5 };
    const caudalM3h = kwToM3h(data.kw, gasProps.PCI);
    return { id: uid(), nombre: tipo, tipo, potenciaKw: data.kw, cantidad, caudalM3h, caudalTotalM3h: caudalM3h * cantidad };
  }

  // ─── Totales ──────────────────────────────────────────────────────────────
  const totales = useMemo(() => {
    const potenciaTotal = artefactos.reduce((s, a) => s + a.potenciaKw * a.cantidad, 0);
    const caudalTotal = artefactos.reduce((s, a) => s + a.caudalTotalM3h, 0);

    // Cilindros / Estanques necesarios (GLP)
    let suministro = "";
    let cantidadRecipientes = 0;
    if (proyecto.tipoGas === "GLP") {
      // Batería de cilindros 45kg
      const vapCilindro = VAPORIZACION["Cilindro 45kg"][temp] ?? 3.0;
      const caudalMasico = (potenciaTotal * 3.6) / PCI_GLP_MJ_KG; // kg/h
      cantidadRecipientes = Math.ceil(caudalMasico / vapCilindro);
      suministro = `${cantidadRecipientes} cilindros de 45 kg en batería (tasa vap. a ${temp}°C = ${vapCilindro} kg/h/cil.)`;
    }

    // Pérdida total en red
    const dpTotal = tramos.reduce((s, t) => s + t.deltaPPa, 0);
    const dpTotalMbar = dpTotal / 100;
    const cumplePresion = dpTotalMbar <= gasProps.dpMaxMbar;

    return { potenciaTotal, caudalTotal, suministro, cantidadRecipientes, dpTotal, dpTotalMbar, cumplePresion };
  }, [artefactos, tramos, proyecto, temp, gasProps]);

  // ─── Handlers ─────────────────────────────────────────────────────────────
  const addArtefacto = () => {
    startTransition(() => setArtefactos(prev => [...prev, crearArtefacto("Cocina 4 Platos")]));
  };

  const removeArtefacto = (id: string) => {
    startTransition(() => setArtefactos(prev => prev.filter(a => a.id !== id)));
  };

  const updateArtefacto = (id: string, patch: Partial<Artefacto>) => {
    startTransition(() => setArtefactos(prev => prev.map(a => {
      if (a.id !== id) return a;
      const merged = { ...a, ...patch };
      if (patch.tipo) {
        const data = ARTEFACTOS_TIPO[patch.tipo as keyof typeof ARTEFACTOS_TIPO] ?? { kw: 5 };
        const caudalM3h = kwToM3h(data.kw, gasProps.PCI);
        return { ...merged, potenciaKw: data.kw, caudalM3h, caudalTotalM3h: caudalM3h * merged.cantidad };
      }
      if (patch.cantidad !== undefined) {
        return { ...merged, caudalTotalM3h: merged.caudalM3h * patch.cantidad };
      }
      return merged;
    })));
  };

  const addTramo = () => {
    const Q = totales.caudalTotal;
    const d = gasProps.d;
    const dim = seleccionarDiametro(d, 10, Q, gasProps.dpMaxMbar * 100);
    const dp = calcDeltaP(d, 10, 10 * 0.3, Q, dim.di) * 100; // mbar→Pa
    const prevAcum = tramos.length > 0 ? tramos[tramos.length - 1].deltaPAcum : 0;
    startTransition(() => setTramos(prev => [...prev, {
      id: uid(),
      nombre: `T-${prev.length + 1}`,
      longitudM: 10,
      caudal: Q,
      diametroNominal: dim.nominal,
      diametroMm: dim.di,
      deltaPPa: dp,
      deltaPAcum: prevAcum + dp,
      cumple: (prevAcum + dp) / 100 <= gasProps.dpMaxMbar,
    }]));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(249, 115, 22);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("MEMORIA CÁLCULO — GAS BAJA PRESIÓN", 105, 30, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text(`Proyecto: ${proyecto.nombre}`, 105, 42, { align: "center" });
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Normativa: DS N°66/2007 SEC Chile — Fórmula Renouard Simplificada`, 105, 50, { align: "center" });
    doc.text(`Tipo Gas: ${gasProps.nombre}  |  Temperatura diseño: ${temp}°C  |  Presión servicio: ${proyecto.presionServicio} mbar`, 105, 56, { align: "center" });

    autoTable(doc, {
      startY: 68,
      head: [["Artefacto", "Cant.", "kW Unit.", "kW Total", "m³/h Unit.", "m³/h Total"]],
      body: artefactos.map(a => [a.tipo, a.cantidad, a.potenciaKw.toFixed(1), (a.potenciaKw * a.cantidad).toFixed(1), a.caudalM3h.toFixed(3), a.caudalTotalM3h.toFixed(3)]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [124, 45, 18], textColor: [255, 255, 255] },
    });

    const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 10;
    doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
    doc.text("RESUMEN CÁLCULO", 14, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(200, 200, 200);
    doc.text(`Potencia total instalada: ${totales.potenciaTotal.toFixed(1)} kW`, 14, y + 8);
    doc.text(`Caudal total: ${totales.caudalTotal.toFixed(3)} m³/h`, 14, y + 15);
    doc.text(`Suministro GLP: ${totales.suministro}`, 14, y + 22);
    doc.text(`ΔP total red: ${totales.dpTotalMbar.toFixed(3)} mbar (máx. ${gasProps.dpMaxMbar} mbar)  ${totales.cumplePresion ? "✓" : "✗"}`, 14, y + 29);

    doc.save(`MemGas_${proyecto.nombre.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen text-slate-100 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/herramientas" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"><ChevronLeft size={18} /></Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter text-slate-100 flex items-center gap-3">
              <span className="w-8 h-8 bg-orange-500/20 rounded-lg flex items-center justify-center"><Flame size={18} className="text-orange-400" /></span>
              Gas Baja Presión — DS N°66
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">DS N°66/2007 SEC Chile — Fórmula Renouard Simplificada</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Potencia Total", value: `${totales.potenciaTotal.toFixed(1)} kW`, ok: true, sub: "Suma nominal de artefactos" },
          { label: "Caudal Total", value: `${totales.caudalTotal.toFixed(3)} m³/h`, ok: true, sub: `${gasProps.nombre}` },
          { label: "ΔP Total Red", value: `${totales.dpTotalMbar.toFixed(3)} mbar`, ok: totales.cumplePresion, sub: `Máx. ${gasProps.dpMaxMbar} mbar — DS 66 Art. 72` },
          { label: "Estado Red", value: totales.cumplePresion ? "✓ CUMPLE" : "✗ REVISAR", ok: totales.cumplePresion, sub: proyecto.tipoGas === "GLP" ? `Temp. diseño: ${temp}°C` : "" },
        ].map(({ label, value, ok, sub }) => (
          <div key={label} className={cn("bg-white/5 border rounded-2xl p-4", ok ? "border-white/10" : "border-red-500/30 bg-red-500/5")}>
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
            <p className={cn("text-lg font-black", ok ? "text-slate-100" : "text-red-400")}>{value}</p>
            <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* GLP — Suministro */}
      {proyecto.tipoGas === "GLP" && (
        <div className="bg-orange-500/10 border border-orange-500/20 rounded-2xl p-4 mb-6">
          <p className="text-[9px] font-black uppercase tracking-widest text-orange-400 mb-1">DIMENSIONAMIENTO SUMINISTRO GLP</p>
          <p className="text-sm text-orange-100 font-bold">{totales.suministro}</p>
          <p className="text-[9px] text-orange-400/60 mt-1">Ref: DS N°66 Anexo B — Tasas de vaporización por temperatura de diseño</p>
        </div>
      )}

      {/* Config del proyecto */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2"><Settings size={12} /> Parámetros del Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Nombre</label>
            <input value={proyecto.nombre} onChange={e => setProyecto(p => ({ ...p, nombre: e.target.value }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500/50" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Tipo de Gas</label>
            <select value={proyecto.tipoGas} onChange={e => setProyecto(p => ({ ...p, tipoGas: e.target.value as TipoGas, presionServicio: GAS_PROPS[e.target.value as TipoGas].presionMbar }))} className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none">
              <option value="GLP">GLP (Gas Licuado)</option>
              <option value="GN">GN (Gas Natural)</option>
              <option value="GC">GC (Gas de Ciudad)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Comuna</label>
            <select value={proyecto.comuna} onChange={e => setProyecto(p => ({ ...p, comuna: e.target.value }))} className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none">
              {Object.keys(TEMPERATURAS).map(c => <option key={c} value={c}>{c} ({TEMPERATURAS[c]}°C)</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Presión Servicio (mbar)</label>
            <input type="number" value={proyecto.presionServicio} onChange={e => setProyecto(p => ({ ...p, presionServicio: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500/50" />
          </div>
        </div>
      </div>

      {/* Tabla de Artefactos */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
              <Flame size={13} className="text-orange-400" /> Artefactos a Gas
            </h2>
            <p className="text-[9px] text-slate-600">Ref: DS N°66 Art. 17 — Potencias nominales y conversión a caudal m³/h</p>
          </div>
          <button onClick={addArtefacto} className="flex items-center gap-2 px-3 py-2 bg-orange-600/20 border border-orange-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-orange-300 hover:bg-orange-600/30 transition-colors">
            <Plus size={12} /> Agregar Artefacto
          </button>
        </div>
        <table className="w-full text-[10px]">
          <thead>
            <tr className="bg-black/20">
              {["Artefacto", "Cant.", "kW Unit.", "kW Total", "m³/h Unit.", "m³/h Total", ""].map(h => (
                <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {artefactos.map(a => (
              <tr key={a.id} className="border-b border-white/5 hover:bg-white/5">
                <td className="px-4 py-3">
                  <select value={a.tipo} onChange={e => updateArtefacto(a.id, { tipo: e.target.value })} className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-200 focus:outline-none">
                    {Object.keys(ARTEFACTOS_TIPO).map(k => <option key={k} value={k}>{k}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input type="number" min={1} value={a.cantidad} onChange={e => updateArtefacto(a.id, { cantidad: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-200 w-16 focus:outline-none text-center" />
                </td>
                <td className="px-4 py-3 text-orange-300 font-mono font-black">{a.potenciaKw.toFixed(1)}</td>
                <td className="px-4 py-3 text-orange-200 font-mono font-black">{(a.potenciaKw * a.cantidad).toFixed(1)}</td>
                <td className="px-4 py-3 text-slate-400 font-mono">{a.caudalM3h.toFixed(3)}</td>
                <td className="px-4 py-3 text-amber-300 font-mono font-black">{a.caudalTotalM3h.toFixed(3)}</td>
                <td className="px-4 py-3">
                  <button onClick={() => removeArtefacto(a.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
            <tr className="bg-black/20 font-black">
              <td className="px-4 py-3 text-slate-400 text-[9px] uppercase">TOTALES</td>
              <td className="px-4 py-3 text-slate-300">{artefactos.reduce((s, a) => s + a.cantidad, 0)}</td>
              <td />
              <td className="px-4 py-3 text-orange-300">{totales.potenciaTotal.toFixed(1)}</td>
              <td />
              <td className="px-4 py-3 text-amber-300">{totales.caudalTotal.toFixed(3)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Tramos de Red */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300">Tramos de Red</h2>
            <p className="text-[9px] text-slate-600">ΔP (mbar) = 22.5·d·L·Q^1.82 / D^4.82  — Renouard Baja Presión (DS 66 Pág. 74)</p>
          </div>
          <button onClick={addTramo} className="flex items-center gap-2 px-3 py-2 bg-orange-600/20 border border-orange-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-orange-300 hover:bg-orange-600/30 transition-colors">
            <Plus size={12} /> Agregar Tramo
          </button>
        </div>
        {tramos.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-600 text-xs">Agrega tramos para verificar las pérdidas de presión acumuladas en la red</div>
        ) : (
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-black/20">
                {["Tramo", "L(m)", "Q(m³/h)", "Diám.", "Di(mm)", "ΔP(Pa)", "ΔP(mbar)", "ΔP Acum(mbar)", "Estado"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tramos.map(t => (
                <tr key={t.id} className={cn("border-b border-white/5", !t.cumple && "bg-red-500/5")}>
                  <td className="px-4 py-3 text-slate-200 font-black">{t.nombre}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono">{t.longitudM}</td>
                  <td className="px-4 py-3 text-amber-300 font-mono">{t.caudal.toFixed(3)}</td>
                  <td className="px-4 py-3 text-orange-300 font-mono">{t.diametroNominal}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono">{t.diametroMm.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono">{t.deltaPPa.toFixed(1)}</td>
                  <td className="px-4 py-3 text-amber-300 font-mono">{(t.deltaPPa / 100).toFixed(3)}</td>
                  <td className={cn("px-4 py-3 font-mono font-black", t.deltaPAcum / 100 > gasProps.dpMaxMbar ? "text-red-400" : "text-emerald-400")}>{(t.deltaPAcum / 100).toFixed(3)}</td>
                  <td className="px-4 py-3"><span className={cn("text-[8px] font-black uppercase px-2 py-0.5 rounded-full", t.cumple ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300")}>{t.cumple ? "OK" : "REVISAR"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Memoria de Cálculo */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/8 transition-colors mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400"><Activity size={14} className="text-orange-400" /> Memoria de Cálculo — Paso a Paso</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 space-y-5 font-mono text-[11px]">

              <div>
                <h3 className="text-orange-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 1 — Propiedades del Gas ══</h3>
                <p className="text-slate-400">Ref: DS N°66/2007 Art. 3 — Propiedades termodinámicas</p>
                <p className="text-slate-300 mt-1">Gas: {gasProps.nombre}</p>
                <p className="text-slate-300">Densidad relativa d = {gasProps.d}  |  PCI = {gasProps.PCI} MJ/m³</p>
                <p className="text-slate-300">Presión servicio: {proyecto.presionServicio} mbar  |  ΔP máx. permitida: {gasProps.dpMaxMbar} mbar</p>
                <p className="text-slate-300">Temperatura diseño ({proyecto.comuna}): {temp}°C</p>
              </div>

              <div>
                <h3 className="text-amber-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 2 — Conversión kW → m³/h ══</h3>
                <p className="text-slate-400">Ref: DS N°66 Art. 17 — Q (m³/h) = P (kW) × 3.6 / PCI (MJ/m³)</p>
                {artefactos.map((a, i) => (
                  <p key={a.id} className="text-slate-300 text-[10px]">
                    A{i+1} — {a.nombre}: Q = {a.potenciaKw} × 3.6 / {gasProps.PCI} = <span className="text-amber-300 font-black">{a.caudalM3h.toFixed(3)} m³/h</span> × {a.cantidad} = {a.caudalTotalM3h.toFixed(3)} m³/h total
                  </p>
                ))}
                <p className="text-amber-300 font-black mt-1">Q total = {totales.caudalTotal.toFixed(3)} m³/h</p>
              </div>

              <div>
                <h3 className="text-yellow-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 3 — Fórmula Renouard (Baja Presión) ══</h3>
                <p className="text-slate-400">Ref: DS N°66 Pág. 74 Fórmula 2 — Renouard simplificada</p>
                <p className="text-slate-300 mt-1 bg-black/30 px-3 py-2 rounded-lg">ΔP (mbar) = 22.5 × d × L_equiv × Q^1.82 / D^4.82</p>
                <p className="text-slate-400 mt-2 text-[9px]">Donde: d = densidad relativa | L_equiv = long. física × 1.3 (30% piezas especiales) | Q = m³/h | D = diám. interior mm</p>
                <p className="text-slate-300 mt-1">d = {gasProps.d}  |  ΔP máxima acumulada: {gasProps.dpMaxMbar} mbar (DS 66 Art. 72)</p>
              </div>

              {proyecto.tipoGas === "GLP" && (
                <div>
                  <h3 className="text-red-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 4 — Dimensionamiento Suministro GLP ══</h3>
                  <p className="text-slate-400">Ref: DS N°66 Anexo B — Tasas de vaporización por temperatura</p>
                  <p className="text-slate-300 mt-1">Potencia total = {totales.potenciaTotal.toFixed(1)} kW</p>
                  <p className="text-slate-300">Caudal másico = {totales.potenciaTotal.toFixed(1)} × 3.6 / {PCI_GLP_MJ_KG} = {((totales.potenciaTotal * 3.6) / PCI_GLP_MJ_KG).toFixed(3)} kg/h</p>
                  <p className="text-slate-300">Tasa vaporización cilindro 45kg a {temp}°C = {VAPORIZACION["Cilindro 45kg"][temp] ?? 3.0} kg/h</p>
                  <p className="text-red-300 font-black mt-1">→ {totales.suministro}</p>
                </div>
              )}

              <div className="border-t border-white/10 pt-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest">Normativa: DS N°66/2007 · Art. 3 (Propiedades) · Art. 17 (Artefactos) · Art. 70 (Ventilación) · Art. 72 (Pérdida máx.) · Pág. 74 Fórmula 2 (Renouard) · Anexo B (Vaporización) · NCh 396 (Tuberías cobre)</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
