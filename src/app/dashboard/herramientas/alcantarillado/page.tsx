"use client";

/**
 * ALCANTARILLADO DOMICILIARIO — RIDDA DS MOP N°50 / NCh 2702
 * Planilla completa: UEH, cámaras de inspección, Manning, fosa séptica.
 * Motor: sewer.ts (SewerEngine)
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, ChevronDown, ChevronUp, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { SewerEngine, type CamaraSewer, type SewerTramo } from "@/lib/engines/sewer";

// ─── Tipos ──────────────────────────────────────────────────────────────────

interface ArtefactoSewer {
  id: string;
  tipo: keyof typeof UEH_TABLE;
  cantidad: number;
  uehUnit: number;
  uehTotal: number;
}

// UEH por artefacto — RIDDA Anexo N°5 / NCh 2702
const UEH_TABLE = {
  "Inodoro (WC)":    { ueh: 6 },
  "Ducha":           { ueh: 2 },
  "Lavatorio":       { ueh: 1 },
  "Tina de Baño":    { ueh: 3 },
  "Lavaplatos":      { ueh: 3 },
  "Lavadero":        { ueh: 3 },
  "Bidet":           { ueh: 1 },
  "Urinario":        { ueh: 3 },
  "Lavarropa":       { ueh: 3 },
  "Sumidero Patio":  { ueh: 1 },
};

// Diámetros disponibles colector (mm)
const DIAMS_COLECTOR = [50, 75, 110, 160, 200];

const CLASES_SEWER = [
  "Clase 1: Domiciliaria Unifamiliar",
  "Clase 2: Comercial / Oficinas",
  "Clase 3: Hospital / Industria",
];

let _sewUidCtr = 0;
function uid(): string { return `sew_${++_sewUidCtr}`; }

// ─── Página ──────────────────────────────────────────────────────────────────

export default function AlcantarilladoPage() {
  const [nombre, setNombre] = useState("Proyecto Alcantarillado");
  const [personas, setPersonas] = useState(4);
  const [claseEdif, setClaseEdif] = useState(CLASES_SEWER[0]);
  const [cotaInicial, setCotaInicial] = useState(98.50);
  const [conFosaSeptica, setConFosaSeptica] = useState(false);
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  const [artefactos, setArtefactos] = useState<ArtefactoSewer[]>([
    crearArtefacto("Inodoro (WC)", 2),
    crearArtefacto("Ducha", 1),
    crearArtefacto("Lavatorio", 2),
    crearArtefacto("Lavaplatos", 1),
  ]);

  const [camaras, setCamaras] = useState<CamaraSewer[]>([
    { id: uid(), nombre: "CI-1", longitudM: 12, pendientePercent: 2, cotaTerreno: 98.50, diametroMm: 110 },
    { id: uid(), nombre: "CI-2", longitudM: 8,  pendientePercent: 2, cotaTerreno: 98.30, diametroMm: 110 },
  ]);

  function crearArtefacto(tipo: keyof typeof UEH_TABLE, cantidad = 1): ArtefactoSewer {
    const data = UEH_TABLE[tipo];
    return { id: uid(), tipo, cantidad, uehUnit: data.ueh, uehTotal: data.ueh * cantidad };
  }

  // ─── Cálculos ─────────────────────────────────────────────────────────────
  const resultados = useMemo(() => {
    const uehTotal = artefactos.reduce((s, a) => s + a.uehTotal, 0);
    const connectedIds = artefactos.map(a => a.tipo === "Inodoro (WC)" ? "wc" : a.tipo.toLowerCase().replace(/\s/g, "_"));

    // Cámaras de inspección
    const camarasResult = SewerEngine.auditChamberChain(
      camaras, cotaInicial, "downstream", uehTotal, claseEdif, connectedIds
    );

    // Tramos para auditTramos (mismos parámetros que cámaras)
    const tramos: SewerTramo[] = camaras.map((c, i) => ({
      id: c.id,
      nudoOrigen: c.nombre,
      nudoDestino: camaras[i + 1]?.nombre ?? "Descarga",
      longitudM: c.longitudM,
      pendientePercent: c.pendientePercent,
      diametroMm: c.diametroMm ?? 110,
      uehAcumuladas: uehTotal,
      cotaTerrenoOrigen: c.cotaTerreno,
      cotaTerrenoDestino: camaras[i + 1]?.cotaTerreno ?? c.cotaTerreno - (c.longitudM * c.pendientePercent / 100),
    }));

    const tramosResult = SewerEngine.auditTramos(tramos);

    // Fosa séptica
    const fosaSeptica = conFosaSeptica
      ? SewerEngine.calculateSepticTank(personas, 150)
      : null;

    const totalWarnings = camarasResult.flatMap(r => r.warnings).length
      + tramosResult.flatMap(r => r.warnings).length;

    return { uehTotal, camarasResult, tramosResult, fosaSeptica, totalWarnings };
  }, [artefactos, camaras, cotaInicial, claseEdif, personas, conFosaSeptica]);

  // ─── Handlers artefactos ──────────────────────────────────────────────────
  const addArtefacto = () => startTransition(() => setArtefactos(prev => [...prev, crearArtefacto("Lavatorio")]));
  const removeArtefacto = (id: string) => startTransition(() => setArtefactos(prev => prev.filter(a => a.id !== id)));
  const updateArtefacto = (id: string, patch: Partial<ArtefactoSewer>) => {
    startTransition(() => setArtefactos(prev => prev.map(a => {
      if (a.id !== id) return a;
      const merged = { ...a, ...patch };
      if (patch.tipo) {
        const data = UEH_TABLE[patch.tipo];
        return { ...merged, uehUnit: data.ueh, uehTotal: data.ueh * merged.cantidad };
      }
      if (patch.cantidad !== undefined) {
        return { ...merged, uehTotal: merged.uehUnit * patch.cantidad };
      }
      return merged;
    })));
  };

  // ─── Handlers cámaras ─────────────────────────────────────────────────────
  const addCamara = () => {
    const last = camaras[camaras.length - 1];
    const newCota = last ? last.cotaTerreno - 0.2 : cotaInicial - 0.2;
    startTransition(() => setCamaras(prev => [...prev, {
      id: uid(),
      nombre: `CI-${prev.length + 1}`,
      longitudM: 10,
      pendientePercent: 2,
      cotaTerreno: Number(newCota.toFixed(2)),
      diametroMm: 110,
    }]));
  };

  const removeCamara = (id: string) => startTransition(() => setCamaras(prev => prev.filter(c => c.id !== id)));

  const updateCamara = (id: string, patch: Partial<CamaraSewer>) => {
    startTransition(() => setCamaras(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c)));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(16, 185, 129); doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("MEMORIA CÁLCULO — ALCANTARILLADO", 105, 30, { align: "center" });
    doc.setTextColor(255, 255, 255); doc.setFontSize(10);
    doc.text(`Proyecto: ${nombre}`, 105, 42, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`Normativa: RIDDA DS MOP N°50 / DS N°70 / NCh 2702 / Anexo N°5`, 105, 50, { align: "center" });
    doc.text(`UEH Total: ${resultados.uehTotal} | Edificación: ${claseEdif}`, 105, 57, { align: "center" });

    autoTable(doc, {
      startY: 68,
      head: [["Artefacto", "Cant.", "UEH Unit.", "UEH Total"]],
      body: artefactos.map(a => [a.tipo, a.cantidad, a.uehUnit, a.uehTotal]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [4, 78, 44], textColor: [255, 255, 255] },
    });

    let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130) + 10;
    doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
    doc.text("TABLA DE CÁMARAS Y COTAS", 14, y);

    autoTable(doc, {
      startY: y + 5,
      head: [["Cámara", "L(m)", "Pend.%", "Ø(mm)", "Cota Terreno", "CRE (m)", "CRS (m)", "Altura (mm)", "Estado"]],
      body: resultados.camarasResult.map(r => [
        r.camara.nombre,
        r.camara.longitudM,
        r.camara.pendientePercent,
        r.camara.diametroMm ?? 110,
        r.camara.cotaTerreno.toFixed(3),
        r.cotaRadierEntrada.toFixed(3),
        r.cotaRadierSalida.toFixed(3),
        r.alturaMm,
        r.isValid ? "✓ OK" : "✗ VER ADV.",
      ]),
      styles: { fontSize: 7.5, textColor: [30, 30, 40] },
      headStyles: { fillColor: [4, 78, 44], textColor: [255, 255, 255] },
    });

    if (resultados.fosaSeptica) {
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200) + 10;
      doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text("FOSA SÉPTICA", 14, y);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(200, 200, 200);
      doc.text(`Volumen: ${resultados.fosaSeptica.volumenLiters} L`, 14, y + 8);
      doc.text(`Dimensiones: ${resultados.fosaSeptica.largoM}×${resultados.fosaSeptica.anchoM}×${resultados.fosaSeptica.profundidadUtilM} m`, 14, y + 15);
    }

    doc.save(`Alcantarillado_${nombre.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      {/* HEADER GLASS UI */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-transparent to-indigo-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link href="/dashboard/herramientas" className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-white/50 hover:bg-white border border-blue-200/50 hover:border-blue-500/50 rounded-xl text-slate-500 hover:text-blue-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm">
              <ChevronLeft size={14} /> Volver
            </Link>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shadow-lg shadow-blue-500/10">
                  <Activity size={18} className="text-blue-500" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-blue-600/70 uppercase tracking-[0.3em]">Cálculo Aislado</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    <span className="text-[9px] text-blue-600/70 font-semibold">Herramienta Activa</span>
                  </div>
                </div>
              </div>
              <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                Alcantarillado Domiciliario
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                RIDDA DS MOP N°50 / DS N°70 / NCh 2702 — Manning + Cotas Radier
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button onClick={exportarPDF} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 bg-gradient-to-r from-blue-600 to-blue-500 text-white">
              <FileDown size={14} /> Exportar PDF
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">UEH Total</p>
          <p className="text-2xl font-black text-emerald-500">{resultados.uehTotal}</p>
          <p className="text-[9px] text-slate-600 mt-0.5">Unidades Equivalentes de Descarga</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Cámaras CI</p>
          <p className="text-2xl font-black text-slate-900">{camaras.length}</p>
          <p className="text-[9px] text-slate-600 mt-0.5">Cámaras de inspección</p>
        </div>
        <div className={cn("border rounded-2xl p-4", resultados.totalWarnings === 0 ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Estado</p>
          <p className={cn("text-lg font-black", resultados.totalWarnings === 0 ? "text-emerald-500" : "text-red-500")}>
            {resultados.totalWarnings === 0 ? "✓ CUMPLE" : `✗ ${resultados.totalWarnings} advertencias`}
          </p>
          <p className="text-[9px] text-slate-600 mt-0.5">RIDDA Anexo N°5</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Cota inicial radier</p>
          <p className="text-xl font-black text-slate-900">{cotaInicial.toFixed(2)} m</p>
          <p className="text-[9px] text-slate-600 mt-0.5">Descarga hacia red pública</p>
        </div>
      </div>

      {/* Parámetros del proyecto */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-4">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2"><Settings size={12} /> Parámetros del Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Nombre</label>
            <input value={nombre} onChange={e => setNombre(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Clase Edificación</label>
            <select value={claseEdif} onChange={e => setClaseEdif(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none">
              {CLASES_SEWER.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Personas (para fosa)</label>
            <input type="number" min={1} value={personas} onChange={e => setPersonas(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Cota Radier Inicial (m)</label>
            <input type="number" step="0.01" value={cotaInicial} onChange={e => setCotaInicial(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={() => setConFosaSeptica(v => !v)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-colors", conFosaSeptica ? "bg-emerald-100 border-emerald-300 text-emerald-600" : "bg-white border-slate-200 text-slate-500")}
          >
            {conFosaSeptica ? <CheckCircle2 size={12} /> : <Plus size={12} />}
            {conFosaSeptica ? "Con Fosa Séptica" : "Sin Red Pública (Fosa)"}
          </button>
          <p className="text-[9px] text-slate-600">Activar si no hay conexión a red pública de alcantarillado</p>
        </div>
      </div>

      {/* Artefactos UEH */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700">Artefactos — Unidades Equivalentes de Descarga (UEH)</h2>
            <p className="text-[9px] text-slate-600">Ref: RIDDA Anexo N°5 / NCh 2702 — WC=6, Ducha=2, Lavatorio=1...</p>
          </div>
          <button onClick={addArtefacto} className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md">
            <Plus size={12} /> Agregar Artefacto
          </button>
        </div>
        <table className="w-full table-enterprise">
          <thead>
            <tr className="bg-slate-100">
              {["Artefacto", "Cantidad", "UEH Unit.", "UEH Total", ""].map(h => (
                <th key={h} className="px-4 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {artefactos.map(a => (
              <tr key={a.id} className="border-b border-slate-100 hover:bg-white">
                <td className="px-4 py-3">
                  <select value={a.tipo} onChange={e => updateArtefacto(a.id, { tipo: e.target.value as keyof typeof UEH_TABLE })} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-800 focus:outline-none">
                    {Object.keys(UEH_TABLE).map(k => <option key={k} value={k}>{k}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input type="number" min={1} value={a.cantidad} onChange={e => updateArtefacto(a.id, { cantidad: Number(e.target.value) })} className="bg-white border border-slate-200 rounded-lg px-2 py-1 w-16 text-[10px] text-slate-800 focus:outline-none text-center" />
                </td>
                <td className="px-4 py-3 text-emerald-600 font-mono font-black">{a.uehUnit}</td>
                <td className="px-4 py-3 text-emerald-700 font-mono font-black">{a.uehTotal}</td>
                <td className="px-4 py-3"><button onClick={() => removeArtefacto(a.id)} className="text-slate-600 hover:text-red-500 transition-colors"><Trash2 size={12} /></button></td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-black">
              <td className="px-4 py-3 text-slate-500 text-[9px] uppercase">TOTALES</td>
              <td className="px-4 py-3 text-slate-700">{artefactos.reduce((s, a) => s + a.cantidad, 0)}</td>
              <td className="px-4 py-3 text-emerald-600">—</td>
              <td className="px-4 py-3 text-emerald-700 text-sm">{resultados.uehTotal}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Cámaras de Inspección + Cotas */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700">Cámaras de Inspección y Cotas Radier</h2>
            <p className="text-[9px] text-slate-600">Algoritmo topográfico secuencial — CRE → Salto 2cm → CRS → Caída → siguiente</p>
          </div>
          <button onClick={addCamara} className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md">
            <Plus size={12} /> Agregar CI
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full table-enterprise">
            <thead>
              <tr className="bg-slate-100">
                {["CI", "L Tramo (m)", "Pend. (%)", "Diám. (mm)", "Cota Terreno (m)", "CRE (m)", "CRS (m)", "Altura CI (mm)", "V Manning (m/s)", "Estado", ""].map(h => (
                  <th key={h} className="px-3 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.camarasResult.map((r, i) => {
                const tramoR = resultados.tramosResult[i];
                return (
                  <tr key={r.camara.id} className={cn("border-b border-slate-100", !r.isValid && "bg-red-500/5")}>
                    <td className="px-3 py-3 text-slate-800 font-black">{r.camara.nombre}</td>
                    <td className="px-3 py-3">
                      <input type="number" min={1} step={0.5} value={r.camara.longitudM} onChange={e => updateCamara(r.camara.id, { longitudM: Number(e.target.value) })} className="bg-white border border-slate-200 rounded px-2 py-0.5 text-[9px] w-16 focus:outline-none text-center" />
                    </td>
                    <td className="px-3 py-3">
                      <input type="number" min={1} max={15} step={0.5} value={r.camara.pendientePercent} onChange={e => updateCamara(r.camara.id, { pendientePercent: Number(e.target.value) })} className="bg-white border border-slate-200 rounded px-2 py-0.5 text-[9px] w-14 focus:outline-none text-center" />
                    </td>
                    <td className="px-3 py-3">
                      <select value={r.camara.diametroMm ?? 110} onChange={e => updateCamara(r.camara.id, { diametroMm: Number(e.target.value) })} className="bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[9px] focus:outline-none">
                        {DIAMS_COLECTOR.map(d => <option key={d} value={d}>{d}mm</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <input type="number" step={0.01} value={r.camara.cotaTerreno} onChange={e => updateCamara(r.camara.id, { cotaTerreno: Number(e.target.value) })} className="bg-white border border-slate-200 rounded px-2 py-0.5 text-[9px] w-20 focus:outline-none text-center" />
                    </td>
                    <td className="px-3 py-3 text-cyan-600 font-mono font-black">{r.cotaRadierEntrada.toFixed(3)}</td>
                    <td className="px-3 py-3 text-blue-600 font-mono font-black">{r.cotaRadierSalida.toFixed(3)}</td>
                    <td className={cn("px-3 py-3 font-mono font-black", r.alturaMm < 600 ? "text-red-500" : "text-slate-700")}>{r.alturaMm}</td>
                    <td className={cn("px-3 py-3 font-mono font-black", tramoR && !tramoR.isValid ? "text-orange-500" : "text-emerald-500")}>{tramoR?.velocidadEstimada.toFixed(2) ?? "—"}</td>
                    <td className="px-3 py-3">
                      {r.isValid && (!tramoR || tramoR.isValid)
                        ? <span className="bg-emerald-100 text-emerald-600 text-[8px] font-black px-2 py-0.5 rounded-full">✓ OK</span>
                        : <span className="bg-red-500/20 text-red-600 text-[8px] font-black px-2 py-0.5 rounded-full">✗ VER</span>
                      }
                    </td>
                    <td className="px-3 py-3"><button onClick={() => removeCamara(r.camara.id)} className="text-slate-600 hover:text-red-500 transition-colors"><Trash2 size={11} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Advertencias */}
        {resultados.totalWarnings > 0 && (
          <div className="px-5 py-4 border-t border-red-200 bg-red-950/10 space-y-1">
            <p className="text-[9px] font-black uppercase text-red-500 mb-2">Advertencias Normativas</p>
            {resultados.camarasResult.flatMap((r) =>
              r.warnings.map((w, wi) => (
                <p key={`${r.camara.id}-${wi}`} className="text-[9px] text-red-600 flex items-center gap-2">
                  <AlertTriangle size={9} className="shrink-0" /> {r.camara.nombre}: {w}
                </p>
              ))
            )}
            {resultados.tramosResult.flatMap((r) =>
              r.warnings.map((w, wi) => (
                <p key={`${r.tramo.id}-${wi}`} className="text-[9px] text-orange-600 flex items-center gap-2">
                  <AlertTriangle size={9} className="shrink-0" /> Tramo {r.tramo.nudoOrigen}→{r.tramo.nudoDestino}: {w}
                </p>
              ))
            )}
          </div>
        )}
      </div>

      {/* Fosa Séptica */}
      {resultados.fosaSeptica && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-4">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-3">FOSA SÉPTICA — Sin Red Pública</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Volumen Total</p>
              <p className="text-xl font-black text-amber-700">{resultados.fosaSeptica.volumenLiters} L</p>
              <p className="text-[9px] text-slate-600">{personas} pers × 150 L/día × 1.5</p>
            </div>
            <div>
              <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Largo</p>
              <p className="text-xl font-black text-amber-700">{resultados.fosaSeptica.largoM} m</p>
            </div>
            <div>
              <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Ancho</p>
              <p className="text-xl font-black text-amber-700">{resultados.fosaSeptica.anchoM} m</p>
            </div>
            <div>
              <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Prof. Útil</p>
              <p className="text-xl font-black text-amber-700">{resultados.fosaSeptica.profundidadUtilM} m</p>
            </div>
          </div>
          <p className="text-[9px] text-amber-500/60 mt-2">Ref: RIDDA DS MOP N°70 — Volumen mínimo 2.000 L. Largo = 2× Ancho. Prof. útil = 1.50 m.</p>
        </div>
      )}

      {/* Memoria */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-colors mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-500"><Activity size={14} className="text-emerald-500" /> Memoria de Cálculo — Paso a Paso</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-6 space-y-5 font-mono text-[11px]">
              <div>
                <h3 className="text-emerald-500 font-black uppercase mb-2 text-xs">══ PASO 1 — Unidades Equivalentes de Descarga (UEH) ══</h3>
                <p className="text-slate-500">Ref: RIDDA Anexo N°5 / NCh 2702 Art. 5 — UEH por artefacto</p>
                <p className="text-slate-700">UEH total = {resultados.uehTotal} | Factor clase = ×{SewerEngine.getSewerClassFactor(claseEdif).toFixed(2)}</p>
                <p className="text-emerald-600 font-black">UEH mayorado = {resultados.uehTotal} × {SewerEngine.getSewerClassFactor(claseEdif).toFixed(2)} = {(resultados.uehTotal * SewerEngine.getSewerClassFactor(claseEdif)).toFixed(1)}</p>
              </div>
              <div>
                <h3 className="text-cyan-500 font-black uppercase mb-2 text-xs">══ PASO 2 — Cálculo Topográfico de Cotas ══</h3>
                <p className="text-slate-500">Algoritmo secuencial downstream: CRE → Salto 2cm → CRS → Caída = L × (pend/100) → CRE siguiente</p>
                {resultados.camarasResult.map(r => (
                  <p key={r.camara.id} className="text-slate-700 text-[10px]">
                    {r.camara.nombre}: CRE={r.cotaRadierEntrada.toFixed(3)} | CRS={r.cotaRadierSalida.toFixed(3)} | H={r.alturaMm}mm
                  </p>
                ))}
              </div>
              <div>
                <h3 className="text-amber-500 font-black uppercase mb-2 text-xs">══ PASO 3 — Velocidad Manning (colector PVC) ══</h3>
                <p className="text-slate-700">V = (1/n) × R^(2/3) × S^(1/2) | n=0.009 (PVC) | R = D/4 (tubería llena)</p>
                {resultados.tramosResult.map(r => (
                  <p key={r.tramo.id} className={cn("text-[10px]", r.isValid ? "text-slate-500" : "text-orange-500")}>
                    Tramo {r.tramo.nudoOrigen}→{r.tramo.nudoDestino}: Ø{r.tramo.diametroMm}mm S={r.tramo.pendientePercent}% → V={r.velocidadEstimada.toFixed(2)} m/s {r.isValid ? "✓" : "⚠"}
                  </p>
                ))}
              </div>
              <div className="border-t border-slate-200 pt-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest">Normativa: RIDDA DS MOP N°50 / DS N°70 / NCh 2702 / NCh 2485 Anexo N°5 — Velocidades 0.6–3.0 m/s · Pendiente mín. 1% · Altura CI mín. 600mm</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
