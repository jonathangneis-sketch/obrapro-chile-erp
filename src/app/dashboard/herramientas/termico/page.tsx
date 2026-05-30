"use client";

/**
 * NORMATIVA TÉRMICA + CONDENSACIÓN INTERSTICIAL
 * NCh 853:2021 / OGUC Art. 4.1.10 / NCh 1973:2014
 * Transmitancia U, verificación OGUC, Método Glaser, Fórmula Magnus
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Thermometer, Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, ChevronDown, ChevronUp, Settings, Shield,
  Droplets, Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcularCondensacion, pvSaturacion, MATERIALES_CONDENSA,
  RSI_DEFAULT, RSE_DEFAULT, type MaterialLayerC,
} from "@/lib/engines/condensation";

// ─── Tipos ──────────────────────────────────────────────────────────────────

type TipoElemento = "muro" | "techo" | "piso";
type ZonaOGUC = 1 | 2 | 3 | 4 | 5 | 6 | 7;

interface Capa extends MaterialLayerC { }

interface Elemento {
  id: string;
  nombre: string;
  tipo: TipoElemento;
  capas: Capa[];
  // Calculado
  rtTotal: number;
  uValue: number;
  uMaxOGUC: number;
  cumpleOGUC: boolean;
}

interface VentanaConfig {
  areaVentanaM2: number;
  areaMuroTotal: number;
  uVentana: number;
}

// ─── Datos Normativos ─────────────────────────────────────────────────────────
// OGUC Art. 4.1.10 / Res. Exenta MINVU N°1636 / NCh 853:2021

const EXIGENCIAS_OGUC: Record<ZonaOGUC, { techo: number; muro: number; piso: number; puerta: number; vidriado_max_pct: number }> = {
  1: { techo: 0.84, muro: 4.00, piso: 4.00, puerta: 5.0, vidriado_max_pct: 40 },
  2: { techo: 0.47, muro: 1.00, piso: 0.87, puerta: 2.5, vidriado_max_pct: 35 },
  3: { techo: 0.47, muro: 0.80, piso: 0.87, puerta: 2.0, vidriado_max_pct: 30 },
  4: { techo: 0.38, muro: 0.60, piso: 0.60, puerta: 1.8, vidriado_max_pct: 25 },
  5: { techo: 0.33, muro: 0.60, piso: 0.60, puerta: 1.6, vidriado_max_pct: 20 },
  6: { techo: 0.28, muro: 0.45, piso: 0.50, puerta: 1.6, vidriado_max_pct: 15 },
  7: { techo: 0.25, muro: 0.35, piso: 0.39, puerta: 1.4, vidriado_max_pct: 15 },
};

// Comunas y sus zonas OGUC
const COMUNAS_ZONA: Record<string, ZonaOGUC> = {
  "Arica": 1, "Iquique": 1, "Antofagasta": 1,
  "La Serena": 2, "Copiapó": 2, "Calama": 2,
  "Valparaíso": 3, "Santiago": 3, "Providencia": 3, "Las Condes": 3,
  "Rancagua": 4, "Curicó": 4, "Talca": 4,
  "Concepción": 5, "Temuco": 5, "Chillán": 5,
  "Valdivia": 6, "Osorno": 6, "Puerto Montt": 6,
  "Coyhaique": 7, "Punta Arenas": 7,
};

// Temperaturas de diseño (°C) — NCh 1079 / OGUC
const TEMP_EXT: Record<ZonaOGUC, number> = {
  1: 12, 2: 6, 3: 4, 4: 1, 5: -2, 6: -5, 7: -10,
};

function uid() { return Math.random().toString(36).slice(2, 9); }

function calcU(capas: Capa[], tipo: TipoElemento): { rtTotal: number; uValue: number } {
  const rsi = RSI_DEFAULT[tipo];
  const rse = RSE_DEFAULT;
  const sumR = capas.reduce((s, c) => s + (c.lambda > 0 ? c.espesorM / c.lambda : 0), 0);
  const rtTotal = rsi + sumR + rse;
  return { rtTotal, uValue: rtTotal > 0 ? 1 / rtTotal : 0 };
}

function crearCapa(nombre: string, espesorM: number, lambda: number, mu: number): Capa {
  return { id: uid(), nombre, espesorM, lambda, mu };
}

function elementoPredeterminado(tipo: TipoElemento): Elemento {
  let capas: Capa[] = [];
  if (tipo === "muro") {
    capas = [
      crearCapa("Estuco Exterior", 0.015, 1.00, 25),
      crearCapa("Ladrillo Cerámico", 0.14, 0.70, 10),
      crearCapa("Lana de Vidrio 60mm", 0.06, 0.04, 1),
      crearCapa("Volcanita 12mm", 0.012, 0.24, 8),
    ];
  } else if (tipo === "techo") {
    capas = [
      crearCapa("Pizarreño Fibrocemento", 0.006, 0.35, 30),
      crearCapa("Cámara de Aire 20mm", 0.02, 0.18, 1),
      crearCapa("EPS 60mm", 0.06, 0.04, 60),
      crearCapa("Volcanita 12mm", 0.012, 0.24, 8),
    ];
  } else {
    capas = [
      crearCapa("Hormigón Armado 150mm", 0.15, 1.63, 80),
      crearCapa("EPS 40mm", 0.04, 0.04, 60),
      crearCapa("Mortero de Cemento 20mm", 0.02, 1.40, 25),
    ];
  }
  const { rtTotal, uValue } = calcU(capas, tipo);
  return { id: uid(), nombre: tipo === "muro" ? "Muro Perimetral" : tipo === "techo" ? "Techumbre" : "Piso Ventilado", tipo, capas, rtTotal, uValue, uMaxOGUC: 0, cumpleOGUC: false };
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function TermicoPage() {
  const [comuna, setComuna] = useState("Santiago");
  const [hrInterior, setHrInterior] = useState(0.65);
  const [ventanas, setVentanas] = useState<VentanaConfig>({ areaVentanaM2: 6, areaMuroTotal: 40, uVentana: 2.8 });
  const [elementos, setElementos] = useState<Elemento[]>([
    elementoPredeterminado("muro"),
    elementoPredeterminado("techo"),
  ]);
  const [memoriaVisible, setMemoriaVisible] = useState(false);
  const [condensacionVisible, setCondensacionVisible] = useState(false);
  const [elementoCondId, setElementoCondId] = useState<string | null>(null);

  const zonaOGUC = (COMUNAS_ZONA[comuna] ?? 3) as ZonaOGUC;
  const exig = EXIGENCIAS_OGUC[zonaOGUC];
  const tExt = TEMP_EXT[zonaOGUC];
  const tInt = 20;

  // Recalcular elemento cuando cambian capas o zona
  function recalcElemento(elem: Elemento): Elemento {
    const { rtTotal, uValue } = calcU(elem.capas, elem.tipo);
    const uMax = elem.tipo === "muro" ? exig.muro : elem.tipo === "techo" ? exig.techo : exig.piso;
    return { ...elem, rtTotal, uValue, uMaxOGUC: uMax, cumpleOGUC: uValue <= uMax };
  }

  const elementosCalc = useMemo(() =>
    elementos.map(e => recalcElemento(e)),
    [elementos, zonaOGUC]  // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Análisis de condensación del elemento seleccionado
  const condAnalisis = useMemo(() => {
    if (!elementoCondId) return null;
    const elem = elementosCalc.find(e => e.id === elementoCondId);
    if (!elem) return null;
    return calcularCondensacion(elem.capas, elem.tipo, tInt, tExt, hrInterior, 0.80);
  }, [elementoCondId, elementosCalc, tInt, tExt, hrInterior]);

  // % vidriado
  const pctVidriado = ventanas.areaMuroTotal > 0
    ? (ventanas.areaVentanaM2 / ventanas.areaMuroTotal) * 100 : 0;
  const cumpleVidriado = pctVidriado <= exig.vidriado_max_pct;

  // U_pvm ponderado (ventanas + muro) — OGUC Art. 4.1.10
  const murosOGUC = elementosCalc.filter(e => e.tipo === "muro");
  const uMuroPromedio = murosOGUC.length > 0
    ? murosOGUC.reduce((s, e) => s + e.uValue, 0) / murosOGUC.length : 0;
  const uPvm = ventanas.areaMuroTotal > 0
    ? (uMuroPromedio * (ventanas.areaMuroTotal - ventanas.areaVentanaM2) + ventanas.uVentana * ventanas.areaVentanaM2) / ventanas.areaMuroTotal
    : 0;

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const addElemento = (tipo: TipoElemento) => {
    startTransition(() => setElementos(prev => [...prev, elementoPredeterminado(tipo)]));
  };

  const removeElemento = (id: string) => {
    startTransition(() => setElementos(prev => prev.filter(e => e.id !== id)));
  };

  const addCapa = (elemId: string) => {
    startTransition(() => setElementos(prev => prev.map(e => {
      if (e.id !== elemId) return e;
      const mat = MATERIALES_CONDENSA[0];
      const newCapa: Capa = { id: uid(), nombre: mat.nombre, espesorM: 0.05, lambda: mat.lambda, mu: mat.mu };
      return { ...e, capas: [...e.capas, newCapa] };
    })));
  };

  const removeCapa = (elemId: string, capaId: string) => {
    startTransition(() => setElementos(prev => prev.map(e => {
      if (e.id !== elemId) return e;
      return { ...e, capas: e.capas.filter(c => c.id !== capaId) };
    })));
  };

  const updateCapa = (elemId: string, capaId: string, patch: Partial<Capa>) => {
    startTransition(() => setElementos(prev => prev.map(e => {
      if (e.id !== elemId) return e;
      const capas = e.capas.map(c => {
        if (c.id !== capaId) return c;
        const merged = { ...c, ...patch };
        if (patch.nombre) {
          const mat = MATERIALES_CONDENSA.find(m => m.nombre === patch.nombre);
          if (mat) return { ...merged, lambda: mat.lambda, mu: mat.mu };
        }
        return merged;
      });
      return { ...e, capas };
    })));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────

  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(234, 179, 8);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("MEMORIA NORMATIVA TÉRMICA", 105, 28, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text(`Comuna: ${comuna} — Zona OGUC ${zonaOGUC} — T exterior diseño: ${tExt}°C`, 105, 38, { align: "center" });
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("NCh 853:2021 · OGUC Art. 4.1.10 · NCh 1973:2014 (Condensación Intersticial)", 105, 46, { align: "center" });

    let y = 56;
    for (const elem of elementosCalc) {
      doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text(`${elem.nombre.toUpperCase()} (${elem.tipo})`, 14, y);
      y += 6;

      autoTable(doc, {
        startY: y,
        head: [["Capa", "Espesor (m)", "λ (W/mK)", "R (m²K/W)", "μ (resist. vapor)"]],
        body: [
          ...elem.capas.map(c => [c.nombre, c.espesorM.toFixed(3), c.lambda.toFixed(3), (c.lambda > 0 ? c.espesorM / c.lambda : 0).toFixed(4), c.mu]),
          ["Rsi", "—", "—", RSI_DEFAULT[elem.tipo].toFixed(2), "—"],
          ["Rse", "—", "—", RSE_DEFAULT.toFixed(2), "—"],
          ["TOTAL", "—", "—", elem.rtTotal.toFixed(4), "—"],
        ],
        styles: { fontSize: 7, textColor: [30, 30, 40] },
        headStyles: { fillColor: [79, 70, 6], textColor: [255, 255, 255] },
        footStyles: { fillColor: [245, 245, 200] },
      });

      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 4;
      doc.setFontSize(8); doc.setFont("helvetica", "bold");
      doc.setTextColor(elem.cumpleOGUC ? 34 : 220, elem.cumpleOGUC ? 197 : 38, elem.cumpleOGUC ? 94 : 38);
      doc.text(`U = 1 / Rt = 1 / ${elem.rtTotal.toFixed(4)} = ${elem.uValue.toFixed(3)} W/m²K  |  U_max OGUC Zona ${zonaOGUC}: ${elem.uMaxOGUC.toFixed(3)}  →  ${elem.cumpleOGUC ? "✓ CUMPLE" : "✗ INCUMPLE"}`, 14, y);
      y += 10;
      if (y > 250) { doc.addPage(); y = 20; }
    }

    doc.save(`MemTermica_${comuna.replace(/\s/g, "_")}_Zona${zonaOGUC}.pdf`);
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
              <span className="w-8 h-8 bg-yellow-500/20 rounded-lg flex items-center justify-center"><Thermometer size={18} className="text-yellow-400" /></span>
              Normativa Térmica
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">NCh 853:2021 · OGUC Art. 4.1.10 · NCh 1973:2014 (Condensación)</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* Config zona */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2"><Settings size={12} /> Parámetros de Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Comuna</label>
            <select value={comuna} onChange={e => setComuna(e.target.value)} className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none">
              {Object.keys(COMUNAS_ZONA).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3">
            <p className="text-[9px] font-bold text-yellow-400 uppercase">Zona OGUC {zonaOGUC}</p>
            <p className="text-sm font-black text-yellow-200">T_ext diseño: {tExt}°C</p>
            <p className="text-[9px] text-yellow-400/60">NCh 1079 / OGUC</p>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">HR Interior (%)</label>
            <input type="number" min={30} max={90} value={hrInterior * 100} onChange={e => setHrInterior(Number(e.target.value) / 100)} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-yellow-500/50" />
          </div>
          <div className="bg-slate-800/50 rounded-xl p-3">
            <p className="text-[9px] font-bold text-slate-500 uppercase">Exigencias OGUC</p>
            <p className="text-[10px] text-slate-300">Techo: {exig.techo} W/m²K</p>
            <p className="text-[10px] text-slate-300">Muro: {exig.muro} W/m²K</p>
            <p className="text-[10px] text-slate-300">Piso: {exig.piso} W/m²K</p>
          </div>
        </div>
      </div>

      {/* Vidriado */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
          <Wind size={12} /> Superficie Vidriada (OGUC Art. 4.1.10 — U_pvm)
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Área ventanas (m²)</label>
            <input type="number" value={ventanas.areaVentanaM2} onChange={e => setVentanas(v => ({ ...v, areaVentanaM2: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Área muro total (m²)</label>
            <input type="number" value={ventanas.areaMuroTotal} onChange={e => setVentanas(v => ({ ...v, areaMuroTotal: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">U Ventana (W/m²K)</label>
            <input type="number" step="0.1" value={ventanas.uVentana} onChange={e => setVentanas(v => ({ ...v, uVentana: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
          <div className={cn("rounded-xl p-3 border", cumpleVidriado ? "bg-emerald-500/10 border-emerald-500/20" : "bg-red-500/10 border-red-500/20")}>
            <p className="text-[9px] font-bold text-slate-500 uppercase">% Vidriado</p>
            <p className={cn("text-lg font-black", cumpleVidriado ? "text-emerald-300" : "text-red-400")}>{pctVidriado.toFixed(1)}%</p>
            <p className="text-[9px] text-slate-500">Máx. {exig.vidriado_max_pct}% — {cumpleVidriado ? "✓ OK" : "✗ EXCEDE"}</p>
            <p className="text-[9px] text-slate-600 mt-1">U_pvm: {uPvm.toFixed(3)} W/m²K</p>
          </div>
        </div>
      </div>

      {/* Botones para agregar elementos */}
      <div className="flex gap-3 mb-4">
        {(["muro", "techo", "piso"] as TipoElemento[]).map(tipo => (
          <button key={tipo} onClick={() => addElemento(tipo)} className="flex items-center gap-2 px-3 py-2 bg-yellow-600/20 border border-yellow-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-yellow-300 hover:bg-yellow-600/30 transition-colors">
            <Plus size={12} /> {tipo.charAt(0).toUpperCase() + tipo.slice(1)}
          </button>
        ))}
      </div>

      {/* Elementos constructivos */}
      {elementosCalc.map(elem => (
        <div key={elem.id} className={cn("bg-white/5 border rounded-2xl overflow-hidden mb-4", elem.cumpleOGUC ? "border-white/10" : "border-red-500/30")}>
          {/* Header del elemento */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div>
              <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-200 flex items-center gap-2">
                <Thermometer size={12} className="text-yellow-400" />
                {elem.nombre} — {elem.tipo.toUpperCase()}
              </h3>
              <p className="text-[9px] text-slate-600 mt-0.5">
                Rsi={RSI_DEFAULT[elem.tipo]} | Rse={RSE_DEFAULT} | Rt={elem.rtTotal.toFixed(4)} m²K/W
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* U calculado vs máx OGUC */}
              <div className={cn("text-center px-4 py-2 rounded-xl border", elem.cumpleOGUC ? "bg-emerald-500/10 border-emerald-500/20" : "bg-red-500/10 border-red-500/20")}>
                <p className="text-[8px] font-bold text-slate-500 uppercase">U calculado / U_max</p>
                <p className={cn("text-base font-black font-mono", elem.cumpleOGUC ? "text-emerald-300" : "text-red-400")}>
                  {elem.uValue.toFixed(3)} / {elem.uMaxOGUC.toFixed(3)} W/m²K
                </p>
                <p className={cn("text-[8px] font-black uppercase", elem.cumpleOGUC ? "text-emerald-400" : "text-red-400")}>
                  {elem.cumpleOGUC ? "✓ CUMPLE OGUC" : "✗ INCUMPLE"}
                </p>
              </div>
              <button
                onClick={() => { setElementoCondId(id => id === elem.id ? null : elem.id); setCondensacionVisible(true); }}
                className="flex items-center gap-1 px-3 py-2 bg-blue-600/20 border border-blue-500/20 rounded-xl text-[9px] font-black uppercase text-blue-300 hover:bg-blue-600/30 transition-colors"
              >
                <Droplets size={11} /> Condensación
              </button>
              <button onClick={() => removeElemento(elem.id)} className="text-slate-600 hover:text-red-400 transition-colors p-2"><Trash2 size={14} /></button>
            </div>
          </div>

          {/* Tabla de capas */}
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-black/20">
                {["Capa (int → ext)", "Espesor (m)", "λ (W/mK)", "R (m²K/W)", "Contribución %", "μ (difusión vapor)", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-white/5 bg-slate-900/30">
                <td className="px-4 py-2 text-slate-500 italic">Resistencia superficial interior (Rsi)</td>
                <td /><td /><td className="px-4 py-2 text-slate-600 font-mono">{RSI_DEFAULT[elem.tipo].toFixed(2)}</td><td /><td /><td />
              </tr>
              {elem.capas.map((c, ci) => {
                const rCapa = c.lambda > 0 ? c.espesorM / c.lambda : 0;
                const contrib = elem.rtTotal > 0 ? (rCapa / elem.rtTotal) * 100 : 0;
                return (
                  <tr key={c.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-2">
                      <select value={c.nombre} onChange={e => updateCapa(elem.id, c.id, { nombre: e.target.value })} className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-[9px] text-slate-200 focus:outline-none w-44">
                        {MATERIALES_CONDENSA.map(m => <option key={m.nombre} value={m.nombre}>{m.nombre}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <input type="number" step="0.005" value={c.espesorM} onChange={e => updateCapa(elem.id, c.id, { espesorM: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[9px] text-slate-200 w-20 focus:outline-none text-center" />
                    </td>
                    <td className="px-4 py-2 text-blue-300 font-mono">{c.lambda.toFixed(3)}</td>
                    <td className="px-4 py-2 text-yellow-300 font-mono font-black">{rCapa.toFixed(4)}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 bg-yellow-500/20 rounded-full w-20 overflow-hidden">
                          <div className="h-full bg-yellow-500 rounded-full" style={{ width: `${Math.min(contrib, 100)}%` }} />
                        </div>
                        <span className="text-yellow-400 font-mono text-[9px]">{contrib.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-slate-400 font-mono">{c.mu}</td>
                    <td className="px-4 py-2 flex items-center gap-2">
                      <button onClick={() => removeCapa(elem.id, c.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={10} /></button>
                    </td>
                  </tr>
                );
              })}
              <tr className="border-b border-white/5 bg-slate-900/30">
                <td className="px-4 py-2 text-slate-500 italic">Resistencia superficial exterior (Rse)</td>
                <td /><td /><td className="px-4 py-2 text-slate-600 font-mono">{RSE_DEFAULT.toFixed(2)}</td><td /><td /><td />
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-black/20">
                <td className="px-4 py-3 font-black text-slate-400 text-[9px] uppercase">TOTALES</td>
                <td className="px-4 py-3 text-slate-300 font-mono font-black">
                  {elem.capas.reduce((s, c) => s + c.espesorM, 0).toFixed(3)} m
                </td>
                <td />
                <td className="px-4 py-3 text-yellow-300 font-mono font-black">{elem.rtTotal.toFixed(4)} m²K/W</td>
                <td />
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
          <div className="px-5 py-3 border-t border-white/5">
            <button onClick={() => addCapa(elem.id)} className="text-[9px] font-black uppercase tracking-wider text-yellow-400 hover:text-yellow-300 flex items-center gap-1 transition-colors">
              <Plus size={10} /> Agregar Capa
            </button>
          </div>

          {/* Panel de Condensación Intersticial */}
          <AnimatePresence>
            {elementoCondId === elem.id && condAnalisis && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className={cn("border-t p-5", condAnalisis.hasCondensationRisk ? "border-red-500/30 bg-red-950/20" : "border-blue-500/20 bg-blue-950/10")}>
                  <h4 className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2 mb-4">
                    <Droplets size={12} className={condAnalisis.hasCondensationRisk ? "text-red-400" : "text-blue-400"} />
                    Análisis Condensación Intersticial — Método Glaser / Fórmula Magnus
                    <span className="text-[8px] text-slate-600 font-normal">NCh 1973:2014</span>
                  </h4>

                  {condAnalisis.requiresVaporBarrier && (
                    <div className="bg-red-500/15 border border-red-500/30 rounded-xl p-3 mb-4">
                      <p className="text-[10px] font-black text-red-300 flex items-center gap-2">
                        <AlertTriangle size={12} /> ⚠ BARRERA DE VAPOR REQUERIDA
                      </p>
                      <p className="text-[9px] text-red-400/80 mt-1">
                        Colocar polietileno 200μ (Sd ≥ 20m) en el lado caliente del punto crítico &ldquo;{condAnalisis.criticalLayerName}&rdquo;.
                        Ref: NCh 1973 Art. 6.2
                      </p>
                    </div>
                  )}

                  <div className="text-[9px] text-slate-500 mb-3 grid grid-cols-3 gap-3">
                    <div className="bg-white/5 rounded-lg p-2">
                      <p className="font-bold text-slate-400 uppercase">T interior</p>
                      <p className="text-slate-200 font-mono">{tInt}°C | HR {hrInterior * 100}%</p>
                      <p className="text-blue-300 font-mono">Pv = {(hrInterior * pvSaturacion(tInt)).toFixed(0)} Pa</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-2">
                      <p className="font-bold text-slate-400 uppercase">T exterior</p>
                      <p className="text-slate-200 font-mono">{tExt}°C | HR 80%</p>
                      <p className="text-blue-300 font-mono">Pv = {(0.80 * pvSaturacion(tExt)).toFixed(0)} Pa</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-2">
                      <p className="font-bold text-slate-400 uppercase">U calculado</p>
                      <p className="text-yellow-300 font-mono font-black">{condAnalisis.uValue.toFixed(3)} W/m²K</p>
                      <p className="text-slate-400 font-mono">Rt = {condAnalisis.rtTotal.toFixed(4)} m²K/W</p>
                    </div>
                  </div>

                  <table className="w-full text-[9px]">
                    <thead>
                      <tr className="bg-black/20">
                        {["Capa", "T°C", "Pv.sat (Pa)", "Pv.real (Pa)", "Condensación", "Sd (m)"].map(h => (
                          <th key={h} className="px-3 py-2 text-left font-black text-[8px] text-slate-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {condAnalisis.layerResults.map((lr, i) => (
                        <tr key={i} className={cn("border-b border-white/5", lr.hasCondensation && "bg-red-500/10")}>
                          <td className="px-3 py-2 text-slate-300">{lr.layerName}</td>
                          <td className="px-3 py-2 text-blue-300 font-mono">{lr.tempC.toFixed(1)}</td>
                          <td className="px-3 py-2 text-slate-400 font-mono">{lr.pvSat.toFixed(0)}</td>
                          <td className={cn("px-3 py-2 font-mono font-black", lr.hasCondensation ? "text-red-400" : "text-emerald-400")}>{lr.pvActual.toFixed(0)}</td>
                          <td className="px-3 py-2">
                            {lr.hasCondensation
                              ? <span className="bg-red-500/20 text-red-300 text-[8px] font-black px-2 py-0.5 rounded-full">⚠ CONDENSA</span>
                              : <span className="bg-emerald-500/20 text-emerald-300 text-[8px] font-black px-2 py-0.5 rounded-full">✓ OK</span>
                            }
                          </td>
                          <td className="px-3 py-2 text-slate-400 font-mono">{lr.sdThickness.toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {condAnalisis.warnings.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {condAnalisis.warnings.map((w, i) => (
                        <p key={i} className={cn("text-[9px]", w.includes("BARRERA") ? "text-red-400 font-bold" : "text-orange-400")}>{w}</p>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}

      {/* Memoria de Cálculo */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/8 transition-colors mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400"><Activity size={14} className="text-yellow-400" /> Memoria de Cálculo — Paso a Paso</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 space-y-5 font-mono text-[11px]">

              <div>
                <h3 className="text-yellow-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 1 — Resistencia Térmica Total (Rt) ══</h3>
                <p className="text-slate-400">Ref: NCh 853:2021 Art. 4 / ISO 6946</p>
                <p className="text-slate-300 mt-1 bg-black/30 px-3 py-2 rounded-lg">Rt = Rsi + Σ(ei / λi) + Rse</p>
                <p className="text-slate-400 mt-1 text-[9px]">Rsi: resistencia sup. interior (muro=0.13, techo=0.10, piso=0.17) | Rse: exterior = 0.04 m²K/W</p>
              </div>

              <div>
                <h3 className="text-amber-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 2 — Transmitancia Térmica U ══</h3>
                <p className="text-slate-400">Ref: NCh 853:2021 Art. 5</p>
                <p className="text-slate-300 mt-1 bg-black/30 px-3 py-2 rounded-lg">U = 1 / Rt  [W/(m²·K)]</p>
                {elementosCalc.map(elem => (
                  <p key={elem.id} className={cn("text-[10px] mt-1", elem.cumpleOGUC ? "text-emerald-400" : "text-red-400")}>
                    {elem.nombre}: U = 1/{elem.rtTotal.toFixed(4)} = {elem.uValue.toFixed(3)} W/m²K | U_max OGUC Z{zonaOGUC} = {elem.uMaxOGUC} → {elem.cumpleOGUC ? "✓" : "✗"}
                  </p>
                ))}
              </div>

              <div>
                <h3 className="text-blue-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 3 — Condensación Intersticial (Magnus) ══</h3>
                <p className="text-slate-400">Ref: NCh 1973:2014 / Método de Glaser simplificado</p>
                <p className="text-slate-300 mt-1 bg-black/30 px-3 py-2 rounded-lg">Pv_sat(T) = 610.5 · exp(17.27·T / (237.3 + T))  [Pa]</p>
                <p className="text-slate-300 mt-1">T en interfaz k: Tk = Ti − (Rk_acum / Rt) · (Ti − Te)</p>
                <p className="text-slate-300">Pv real en interfaz k: Pv_k = Pv_i − (Sd_acum / Sd_total) · (Pv_i − Pv_e)</p>
                <p className="text-red-400 font-black mt-1">Si Pv_real &gt; Pv_sat → CONDENSACIÓN → Requiere Barrera de Vapor</p>
              </div>

              <div>
                <h3 className="text-purple-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 4 — Superficie Vidriada (U_pvm) ══</h3>
                <p className="text-slate-400">Ref: OGUC Art. 4.1.10 / Res. Exenta MINVU N°1636</p>
                <p className="text-slate-300 mt-1">% vidriado = Área ventanas / Área muro × 100 = {pctVidriado.toFixed(1)}% (máx. {exig.vidriado_max_pct}%)</p>
                <p className="text-slate-300">U_pvm = (U_muro × A_muro + U_ventana × A_ventana) / A_total</p>
                <p className={cn("font-black", cumpleVidriado ? "text-emerald-300" : "text-red-400")}>U_pvm = {uPvm.toFixed(3)} W/m²K {cumpleVidriado ? "✓" : "✗"}</p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest">
                  Normativa: NCh 853:2021 · OGUC Art. 4.1.10 · NCh 1973:2014 · NCh 1079:2008 (Zonificación) · NCh 2251 (Higrotermia) · Res. Exenta MINVU N°1636 · Planes de Descontaminación Atmosférica (PDA) · ISO 6946
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
