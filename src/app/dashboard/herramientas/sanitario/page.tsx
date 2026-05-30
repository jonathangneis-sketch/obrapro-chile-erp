"use client";

/**
 * INSTALACIÓN DE AGUA POTABLE — Método Cinético
 * NCh 2485 / RIDDA DS MOP N°50 / NCh 691
 * QMP = 1.73912 · (ΣQI)^0.68909
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Droplets, Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, ChevronDown, ChevronUp, Info, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ─── Tipos ──────────────────────────────────────────────────────────────────

interface Artefacto {
  id: string;
  nombre: string;
  tipo: keyof typeof ARTEFACTOS_QI;
  cantidad: number;
  // calculado
  qiUnit: number;
  qiTotal: number;
  uehUnit: number;
  uehTotal: number;
}

interface TramoRed {
  id: string;
  nombre: string;
  material: "Cobre Tipo L" | "PPR PN16" | "PEX" | "PVC";
  diametroNominal: string;
  diametroInteriorMm: number;
  longitudFisicaM: number;
  longitudEquivM: number; // piezas especiales (factor 1.3)
  qmpTramo: number;
  velocidadMs: number;
  perdidaHf: number;
  presionInicio: number;
  presionFin: number;
  cumple: boolean;
}

interface ProyectoAP {
  nombre: string;
  tipoEdificacion: string;
  personas: number;
  dotacion: number;
  presionRed: number;  // mca presión de red pública
  material: "Cobre Tipo L" | "PPR PN16" | "PEX" | "PVC";
}

// ─── Datos normativos ────────────────────────────────────────────────────────
// Gastos de instalación QI (L/min) y UEH — RIDDA Anexo 1 / NCh 2485 Art. 5.2.1

const ARTEFACTOS_QI = {
  "Inodoro (WC)":          { qi: 10, ueh: 3 },
  "Lavatorio":             { qi: 8,  ueh: 1 },
  "Ducha":                 { qi: 10, ueh: 2 },
  "Tina de Baño":          { qi: 15, ueh: 3 },
  "Lavaplatos":            { qi: 12, ueh: 3 },
  "Lavadero":              { qi: 15, ueh: 3 },
  "Bidet":                 { qi: 6,  ueh: 1 },
  "Urinario":              { qi: 10, ueh: 3 },
  "Llave de Jardín 1/2\"": { qi: 15, ueh: 3 },
  "Llave de Jardín 3/4\"": { qi: 25, ueh: 4 },
  "Lavarropa":             { qi: 12, ueh: 3 },
};

// Coeficiente de Hazen-Williams por material
const C_HW: Record<string, number> = {
  "Cobre Tipo L": 140,
  "PPR PN16":     150,
  "PEX":          150,
  "PVC":          150,
};

// Diámetros interiores comerciales (mm)
const DIAMETROS: Record<string, Record<string, number>> = {
  "Cobre Tipo L": {
    '1/2"': 13.84, '3/4"': 19.94, '1"': 26.04, '1-1/4"': 32.13, '1-1/2"': 38.22, '2"': 50.42,
  },
  "PPR PN16": {
    "20mm": 13.20, "25mm": 16.60, "32mm": 21.20, "40mm": 26.60, "50mm": 33.30, "63mm": 41.90,
  },
  "PEX": {
    "16mm": 10.60, "20mm": 13.40, "25mm": 17.00, "32mm": 21.90, "40mm": 27.40, "50mm": 34.60,
  },
  "PVC": {
    '1/2"': 14.80, '3/4"': 20.40, '1"': 26.60, '1-1/4"': 33.80, '1-1/2"': 38.80, '2"': 50.60,
  },
};

// Medidores JMAP — RIDDA Art. 3.2
const MEDIDORES = [
  { diam: 13, nombre: '13 mm (1/2")', capM3dia: 3.0 },
  { diam: 19, nombre: '19 mm (3/4")', capM3dia: 5.0 },
  { diam: 25, nombre: '25 mm (1")',   capM3dia: 7.0 },
  { diam: 32, nombre: '32 mm (1-1/4")', capM3dia: 10.0 },
  { diam: 40, nombre: '40 mm (1-1/2")', capM3dia: 20.0 },
  { diam: 50, nombre: '50 mm (2")',   capM3dia: 30.0 },
];

const PRESION_RESIDUAL_MIN = 7.0; // mca — RIDDA Art. 3.3
const VELOCIDAD_MAX_INT = 2.0;    // m/s interior — NCh 2485 Art. 5.1
const VELOCIDAD_MAX_EXT = 2.5;    // m/s exterior

function uid() { return Math.random().toString(36).slice(2, 9); }

// ─── Motor de Cálculo ─────────────────────────────────────────────────────────

function calcQMP(artefactos: Artefacto[]): number {
  const sumQI = artefactos.reduce((s, a) => s + a.qiTotal, 0);
  if (sumQI <= 0) return 0;
  // NCh 2485 Art. 5.2.1 / RIDDA fórmula determinística
  if (artefactos.length === 1) return artefactos[0].qiUnit;
  return 1.73912 * Math.pow(sumQI, 0.68909);
}

function calcJMAP(qmp: number, consumoDiarioM3: number): { medidor: typeof MEDIDORES[0]; jmap: number } {
  const medidor = MEDIDORES.find(m => m.capM3dia >= consumoDiarioM3) ?? MEDIDORES[MEDIDORES.length - 1];
  // J-MAP = 0.036 × (QMP / C)² — RIDDA Fórmula 3.1
  const jmap = 0.036 * Math.pow(qmp / medidor.capM3dia, 2);
  return { medidor, jmap };
}

function calcPerdidaHW(qmp: number, L: number, Leq: number, C: number, dInt: number): number {
  // Hazen-Williams: hf = 10.67 · L_total · Q^1.85 / (C^1.85 · D^4.87)
  // Q en m³/s, D en m
  const Q = (qmp / 60) / 1000;
  const D = dInt / 1000;
  if (Q <= 0 || D <= 0) return 0;
  return 10.67 * (L + Leq) * Math.pow(Q, 1.85) / (Math.pow(C, 1.85) * Math.pow(D, 4.87));
}

function calcVelocidad(qmp: number, dInt: number): number {
  const Q = (qmp / 60) / 1000; // m³/s
  const A = Math.PI * (dInt / 1000 / 2) ** 2;
  return A > 0 ? Q / A : 0;
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function AguaPotablePage() {
  const [proyecto, setProyecto] = useState<ProyectoAP>({
    nombre: "Vivienda Unifamiliar",
    tipoEdificacion: "Vivienda Unifamiliar",
    personas: 4,
    dotacion: 150,
    presionRed: 25,
    material: "Cobre Tipo L",
  });

  const [artefactos, setArtefactos] = useState<Artefacto[]>([
    crearArtefacto("Inodoro (WC)", 2),
    crearArtefacto("Lavatorio", 2),
    crearArtefacto("Ducha", 1),
    crearArtefacto("Lavaplatos", 1),
    crearArtefacto("Llave de Jardín 1/2\"", 1),
  ]);

  const [tramos, setTramos] = useState<TramoRed[]>([]);
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  function crearArtefacto(tipo: keyof typeof ARTEFACTOS_QI, cantidad = 1): Artefacto {
    const data = ARTEFACTOS_QI[tipo];
    return {
      id: uid(),
      nombre: tipo,
      tipo,
      cantidad,
      qiUnit: data.qi,
      qiTotal: data.qi * cantidad,
      uehUnit: data.ueh,
      uehTotal: data.ueh * cantidad,
    };
  }

  function recalcArtefacto(a: Artefacto): Artefacto {
    const data = ARTEFACTOS_QI[a.tipo];
    return { ...a, qiUnit: data.qi, qiTotal: data.qi * a.cantidad, uehUnit: data.ueh, uehTotal: data.ueh * a.cantidad };
  }

  // ─── Resultados principales ───────────────────────────────────────────────
  const resultados = useMemo(() => {
    const qmp = calcQMP(artefactos);
    const consumoDiarioM3 = (proyecto.personas * proyecto.dotacion) / 1000;
    const { medidor, jmap } = calcJMAP(qmp, consumoDiarioM3);
    const cumpleJMAP = jmap <= 5.0;

    // Pérdida en arranque (asumimos 5m de arranque en diám. medidor)
    const dArranque = medidor.diam;
    const C = C_HW[proyecto.material];
    const perdidaArranque = calcPerdidaHW(qmp, 5, 2, C, dArranque);
    const presionUtil = proyecto.presionRed - jmap - perdidaArranque;

    return { qmp, consumoDiarioM3, medidor, jmap, cumpleJMAP, perdidaArranque, presionUtil };
  }, [artefactos, proyecto]);

  // ─── Handlers ─────────────────────────────────────────────────────────────
  const addArtefacto = () => {
    startTransition(() => setArtefactos(prev => [...prev, crearArtefacto("Lavatorio")]));
  };

  const removeArtefacto = (id: string) => {
    startTransition(() => setArtefactos(prev => prev.filter(a => a.id !== id)));
  };

  const updateArtefacto = (id: string, patch: Partial<Artefacto>) => {
    startTransition(() => setArtefactos(prev => prev.map(a => {
      if (a.id !== id) return a;
      const merged = { ...a, ...patch };
      if (patch.tipo) return recalcArtefacto({ ...merged, tipo: patch.tipo });
      if (patch.cantidad !== undefined) return recalcArtefacto(merged);
      return merged;
    })));
  };

  const addTramo = () => {
    const diams = Object.entries(DIAMETROS[proyecto.material]);
    const defaultDiam = diams[1];
    const dInt = defaultDiam[1];
    const Leq = 15 * 1.3;
    const C = C_HW[proyecto.material];
    const qmpT = resultados.qmp;
    const hf = calcPerdidaHW(qmpT, 15, 15 * 0.3, C, dInt);
    const v = calcVelocidad(qmpT, dInt);
    startTransition(() => setTramos(prev => [...prev, {
      id: uid(),
      nombre: `T-${prev.length + 1}`,
      material: proyecto.material,
      diametroNominal: defaultDiam[0],
      diametroInteriorMm: dInt,
      longitudFisicaM: 15,
      longitudEquivM: 15 * 0.3,
      qmpTramo: qmpT,
      velocidadMs: v,
      perdidaHf: hf,
      presionInicio: resultados.presionUtil,
      presionFin: resultados.presionUtil - hf,
      cumple: v <= VELOCIDAD_MAX_INT && resultados.presionUtil - hf >= PRESION_RESIDUAL_MIN,
    }]));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(6, 182, 212);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("MEMORIA CÁLCULO — AGUA POTABLE", 105, 30, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text(`Proyecto: ${proyecto.nombre}`, 105, 42, { align: "center" });
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("Normativa: NCh 2485 · RIDDA DS MOP N°50 · Método Cinético", 105, 50, { align: "center" });
    doc.text(`Material: ${proyecto.material} · Presión red: ${proyecto.presionRed} mca`, 105, 56, { align: "center" });

    // Tabla artefactos
    autoTable(doc, {
      startY: 68,
      head: [["Artefacto", "Cantidad", "QI Unit (L/min)", "QI Total (L/min)", "UEH Unit", "UEH Total"]],
      body: artefactos.map(a => [a.tipo, a.cantidad, a.qiUnit, a.qiTotal, a.uehUnit, a.uehTotal]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255] },
    });

    const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 10;
    doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
    doc.text("RESULTADOS DE CÁLCULO", 14, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(200, 200, 200);
    doc.text(`QMP = 1.73912 × (${artefactos.reduce((s, a) => s + a.qiTotal, 0).toFixed(2)})^0.68909 = ${resultados.qmp.toFixed(3)} L/min`, 14, y + 8);
    doc.text(`Consumo Diario = ${proyecto.personas} hab × ${proyecto.dotacion} L/hab = ${(resultados.consumoDiarioM3 * 1000).toFixed(0)} L/día = ${resultados.consumoDiarioM3.toFixed(3)} m³/día`, 14, y + 15);
    doc.text(`Medidor seleccionado: ${resultados.medidor.nombre} (Cap. ${resultados.medidor.capM3dia} m³/día)`, 14, y + 22);
    doc.text(`J-MAP = 0.036 × (${resultados.qmp.toFixed(2)} / ${resultados.medidor.capM3dia})² = ${resultados.jmap.toFixed(3)} mca  ${resultados.cumpleJMAP ? "✓ (≤ 5 mca)" : "✗ (> 5 mca — sobredimensionar)"}`, 14, y + 29);
    doc.text(`Presión Útil Inicial = ${proyecto.presionRed} − ${resultados.jmap.toFixed(2)} − ${resultados.perdidaArranque.toFixed(2)} = ${resultados.presionUtil.toFixed(2)} mca`, 14, y + 36);

    doc.save(`MemAP_${proyecto.nombre.replace(/\s/g, "_")}.pdf`);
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
              <span className="w-8 h-8 bg-cyan-500/20 rounded-lg flex items-center justify-center"><Droplets size={18} className="text-cyan-400" /></span>
              Agua Potable — Método Cinético
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">NCh 2485 · RIDDA DS MOP N°50 · Método QMP Cinético</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: "QMP Total", value: `${resultados.qmp.toFixed(3)} L/min`, ok: true, sub: "Gasto Máx. Probable — NCh 2485" },
          { label: "Medidor AP", value: resultados.medidor.nombre, ok: true, sub: `Cap. ${resultados.medidor.capM3dia} m³/día` },
          { label: "J-MAP", value: `${resultados.jmap.toFixed(3)} mca`, ok: resultados.cumpleJMAP, sub: "Pérdida en medidor (máx. 5 mca)" },
          { label: "Presión Útil", value: `${resultados.presionUtil.toFixed(2)} mca`, ok: resultados.presionUtil >= PRESION_RESIDUAL_MIN, sub: `Mín. ${PRESION_RESIDUAL_MIN} mca — RIDDA Art. 3.3` },
        ].map(({ label, value, ok, sub }) => (
          <div key={label} className={cn("bg-white/5 border rounded-2xl p-4", ok ? "border-white/10" : "border-red-500/30 bg-red-500/5")}>
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
            <p className={cn("text-lg font-black", ok ? "text-slate-100" : "text-red-400")}>{value}</p>
            <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
            {!ok && <AlertTriangle size={10} className="text-red-400 mt-1" />}
          </div>
        ))}
      </div>

      {/* Configuración del Proyecto */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2"><Settings size={12} /> Datos del Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Nombre del Proyecto</label>
            <input value={proyecto.nombre} onChange={e => setProyecto(p => ({ ...p, nombre: e.target.value }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Nº Personas (hab.)</label>
            <input type="number" value={proyecto.personas} onChange={e => setProyecto(p => ({ ...p, personas: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Dotación (L/hab/día)</label>
            <input type="number" value={proyecto.dotacion} onChange={e => setProyecto(p => ({ ...p, dotacion: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Presión Red Pública (mca)</label>
            <input type="number" value={proyecto.presionRed} onChange={e => setProyecto(p => ({ ...p, presionRed: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Material Tubería</label>
            <select value={proyecto.material} onChange={e => setProyecto(p => ({ ...p, material: e.target.value as typeof proyecto.material }))} className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none">
              {Object.keys(DIAMETROS).map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Tabla de Artefactos */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
              <Droplets size={13} className="text-cyan-400" /> Artefactos Sanitarios
            </h2>
            <p className="text-[9px] text-slate-600">QI según RIDDA Anexo 1 / NCh 2485 Art. 5.2.1</p>
          </div>
          <button onClick={addArtefacto} className="flex items-center gap-2 px-3 py-2 bg-cyan-600/20 border border-cyan-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-cyan-300 hover:bg-cyan-600/30 transition-colors">
            <Plus size={12} /> Agregar Artefacto
          </button>
        </div>
        <table className="w-full text-[10px]">
          <thead>
            <tr className="bg-black/20">
              {["Artefacto", "Cantidad", "QI Unit (L/min)", "QI Total (L/min)", "UEH Unit", "UEH Total", ""].map(h => (
                <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {artefactos.map(a => (
              <tr key={a.id} className="border-b border-white/5 hover:bg-white/5">
                <td className="px-4 py-3">
                  <select value={a.tipo} onChange={e => updateArtefacto(a.id, { tipo: e.target.value as keyof typeof ARTEFACTOS_QI })} className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-200 focus:outline-none">
                    {Object.keys(ARTEFACTOS_QI).map(k => <option key={k} value={k}>{k}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input type="number" min={1} value={a.cantidad} onChange={e => updateArtefacto(a.id, { cantidad: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-200 w-16 focus:outline-none text-center" />
                </td>
                <td className="px-4 py-3 text-cyan-300 font-mono font-black">{a.qiUnit}</td>
                <td className="px-4 py-3 text-cyan-200 font-mono font-black">{a.qiTotal}</td>
                <td className="px-4 py-3 text-slate-400 font-mono">{a.uehUnit}</td>
                <td className="px-4 py-3 text-slate-400 font-mono">{a.uehTotal}</td>
                <td className="px-4 py-3">
                  <button onClick={() => removeArtefacto(a.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
            <tr className="bg-black/20 font-black">
              <td className="px-4 py-3 text-slate-400 text-[9px] uppercase">TOTALES</td>
              <td className="px-4 py-3 text-slate-300">{artefactos.reduce((s, a) => s + a.cantidad, 0)}</td>
              <td className="px-4 py-3 text-cyan-300">—</td>
              <td className="px-4 py-3 text-cyan-300">{artefactos.reduce((s, a) => s + a.qiTotal, 0).toFixed(1)}</td>
              <td className="px-4 py-3 text-slate-400">—</td>
              <td className="px-4 py-3 text-slate-400">{artefactos.reduce((s, a) => s + a.uehTotal, 0)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Red de Distribución */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300">Tramos de Red</h2>
            <p className="text-[9px] text-slate-600">Hazen-Williams: hf = 10.67·L·Q^1.85 / (C^1.85·D^4.87)</p>
          </div>
          <button onClick={addTramo} className="flex items-center gap-2 px-3 py-2 bg-cyan-600/20 border border-cyan-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-cyan-300 hover:bg-cyan-600/30 transition-colors">
            <Plus size={12} /> Agregar Tramo
          </button>
        </div>
        {tramos.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-600 text-xs">
            Agrega tramos para calcular la red de distribución con pérdidas de carga acumuladas
          </div>
        ) : (
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-black/20">
                {["Tramo", "Diám.", "L Fís.(m)", "QMP(L/min)", "V(m/s)", "hf(mca)", "P.Ini(mca)", "P.Fin(mca)", "Estado"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tramos.map(t => (
                <tr key={t.id} className={cn("border-b border-white/5", !t.cumple && "bg-red-500/5")}>
                  <td className="px-4 py-3 text-slate-200 font-black">{t.nombre}</td>
                  <td className="px-4 py-3 text-cyan-300 font-mono">{t.diametroNominal}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono">{t.longitudFisicaM}</td>
                  <td className="px-4 py-3 text-cyan-200 font-mono font-black">{t.qmpTramo.toFixed(2)}</td>
                  <td className={cn("px-4 py-3 font-mono font-black", t.velocidadMs > VELOCIDAD_MAX_INT ? "text-red-400" : "text-emerald-400")}>{t.velocidadMs.toFixed(3)}</td>
                  <td className="px-4 py-3 text-amber-300 font-mono">{t.perdidaHf.toFixed(3)}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono">{t.presionInicio.toFixed(2)}</td>
                  <td className={cn("px-4 py-3 font-mono font-black", t.presionFin < PRESION_RESIDUAL_MIN ? "text-red-400" : "text-emerald-400")}>{t.presionFin.toFixed(2)}</td>
                  <td className="px-4 py-3"><span className={cn("text-[8px] font-black uppercase px-2 py-0.5 rounded-full", t.cumple ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300")}>{t.cumple ? "OK" : "REVISAR"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Memoria de cálculo */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/8 transition-colors mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400"><Activity size={14} className="text-cyan-400" /> Memoria de Cálculo — Paso a Paso</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 space-y-5 font-mono text-[11px]">

              <div>
                <h3 className="text-cyan-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 1 — Gastos de Instalación QI ══</h3>
                <p className="text-slate-400">Ref: RIDDA Anexo 1 / NCh 2485 Art. 5.2.1 — QI = gasto instalación por artefacto (L/min)</p>
                <p className="text-slate-300 mt-1">ΣQI = {artefactos.reduce((s, a) => s + a.qiTotal, 0).toFixed(2)} L/min</p>
              </div>

              <div>
                <h3 className="text-emerald-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 2 — QMP (Gasto Máximo Probable) ══</h3>
                <p className="text-slate-400">Ref: NCh 2485 Art. 5.2.1 / RIDDA Fórmula determinística</p>
                <p className="text-slate-300 mt-1">QMP = 1.73912 × (ΣQI)^0.68909</p>
                <p className="text-slate-300">QMP = 1.73912 × ({artefactos.reduce((s, a) => s + a.qiTotal, 0).toFixed(2)})^0.68909 = <span className="text-cyan-300 font-black">{resultados.qmp.toFixed(3)} L/min</span></p>
              </div>

              <div>
                <h3 className="text-amber-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 3 — Dimensionamiento del Medidor ══</h3>
                <p className="text-slate-400">Ref: RIDDA Art. 3.2 / Fórmula J-MAP = 0.036 × (QMP/C)²</p>
                <p className="text-slate-300 mt-1">Consumo diario = {proyecto.personas} × {proyecto.dotacion} = {(resultados.consumoDiarioM3 * 1000).toFixed(0)} L/día = {resultados.consumoDiarioM3.toFixed(3)} m³/día</p>
                <p className="text-slate-300">Medidor seleccionado: {resultados.medidor.nombre} (C = {resultados.medidor.capM3dia} m³/día)</p>
                <p className="text-slate-300">J-MAP = 0.036 × ({resultados.qmp.toFixed(2)} / {resultados.medidor.capM3dia})² = <span className={cn("font-black", resultados.cumpleJMAP ? "text-emerald-300" : "text-red-400")}>{resultados.jmap.toFixed(3)} mca {resultados.cumpleJMAP ? "✓" : "✗ (máx. 5 mca)"}</span></p>
              </div>

              <div>
                <h3 className="text-purple-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 4 — Presión Útil Inicial ══</h3>
                <p className="text-slate-400">Ref: RIDDA Art. 3.3 — Presión residual mínima en artefacto: {PRESION_RESIDUAL_MIN} mca</p>
                <p className="text-slate-300 mt-1">P_útil = P_red − J-MAP − P_arranque</p>
                <p className="text-slate-300">P_útil = {proyecto.presionRed} − {resultados.jmap.toFixed(2)} − {resultados.perdidaArranque.toFixed(2)} = <span className={cn("font-black", resultados.presionUtil >= PRESION_RESIDUAL_MIN ? "text-emerald-300" : "text-red-400")}>{resultados.presionUtil.toFixed(2)} mca</span></p>
              </div>

              <div>
                <h3 className="text-blue-400 font-black uppercase tracking-wider mb-2 text-xs">══ PASO 5 — Pérdida de Carga Hazen-Williams ══</h3>
                <p className="text-slate-400">Ref: NCh 2485 / hf = 10.67·L·Q^1.85 / (C^1.85·D^4.87)</p>
                <p className="text-slate-300 mt-1">C (Hazen-Williams) = {C_HW[proyecto.material]} — Material: {proyecto.material}</p>
                <p className="text-slate-300">Velocidad máxima interior: {VELOCIDAD_MAX_INT} m/s / exterior: {VELOCIDAD_MAX_EXT} m/s</p>
                <p className="text-slate-300">Fórmula velocidad: V = Q(m³/s) / (π·(D/2)²)</p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest">
                  Normativa aplicada: NCh 2485 (Agua Potable) · RIDDA DS MOP N°50 · NCh 691 (Tubería cobre) · NCh 2794 (PPR) · RIDDA Anexo 1 (Gastos instalación) · RIDDA Art. 3.2 (Medidores) · RIDDA Art. 3.3 (Presiones mínimas)
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
