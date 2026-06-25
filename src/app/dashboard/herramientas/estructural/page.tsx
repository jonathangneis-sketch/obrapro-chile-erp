"use client";

/**
 * ESTRUCTURAL — Pre-dimensionamiento de Referencia
 * Motor: structural.ts — NCh 430 / NCh 427 / NCh 433 / DS N°61
 *
 * ⚠️ AVISO LEGAL: Este módulo entrega pre-dimensionamiento orientativo.
 * El proyecto ejecutivo requiere firma de Ingeniero Civil Estructural habilitado.
 * DS N°10/2018 + Ley General de Urbanismo y Construcciones Art. 17.
 */

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, FileDown, AlertTriangle, ChevronDown, ChevronUp, Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { StructuralEngine } from "@/lib/engines/structural";

type ModuloActivo = "losa" | "viga" | "pilar" | "zapata" | "sismo";

export default function EstructuralPage() {
  const [modulo, setModulo] = useState<ModuloActivo>("losa");
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // ─── Losa ─────────────────────────────────────────────────────────────────
  const [losaLuceM, setLosaLuceM] = useState(5.0);
  const [losaW, setLosaW] = useState(7.0); // kN/m²

  // ─── Viga ─────────────────────────────────────────────────────────────────
  const [vigaLuceM, setVigaLuceM] = useState(6.0);
  const [vigaW, setVigaW] = useState(15.0); // kN/m

  // ─── Pilar ─────────────────────────────────────────────────────────────────
  const [pilarLargoCm, setPilarLargoCm] = useState(35);
  const [pilarAnchoCm, setPilarAnchoCm] = useState(35);
  const [pilarAltoM, setPilarAltoM] = useState(3.0);
  const [pilarP, setPilarP] = useState(500); // kN

  // ─── Zapata ───────────────────────────────────────────────────────────────
  const [zapataP, setZapataP] = useState(400); // kN
  const [zapataQadm, setZapataQadm] = useState(120); // kN/m²

  // ─── Sismo ────────────────────────────────────────────────────────────────
  const [sismoRegion, setSismoRegion] = useState("Metropolitana");
  const [sismoUso, setSismoUso] = useState("Uso Normal (I=1.0)");
  const [sismoPeso, setSismoPeso] = useState(2000); // kN

  const resultLosa = useMemo(() => StructuralEngine.calcLosa(losaLuceM, losaW), [losaLuceM, losaW]);
  const resultViga = useMemo(() => StructuralEngine.calcViga(vigaLuceM, vigaW), [vigaLuceM, vigaW]);
  const resultPilar = useMemo(() => StructuralEngine.calcPilar(pilarLargoCm, pilarAnchoCm, pilarAltoM, pilarP), [pilarLargoCm, pilarAnchoCm, pilarAltoM, pilarP]);
  const resultZapata = useMemo(() => StructuralEngine.calcZapata(zapataP, zapataQadm), [zapataP, zapataQadm]);
  const resultSismo = useMemo(() => StructuralEngine.calcSismo(sismoRegion, sismoUso, sismoPeso), [sismoRegion, sismoUso, sismoPeso]);

  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(251, 146, 60); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("PRE-DIMENSIONAMIENTO ESTRUCTURAL", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 430 (Hormigón) · NCh 427 (Acero) · NCh 433 (Diseño Sísmico) · DS N°61", 105, 36, { align: "center" });
    doc.setFontSize(7); doc.setTextColor(251, 113, 133);
    doc.text("⚠ REFERENCIA TÉCNICA — No reemplaza proyecto ejecutivo firmado por I.C. Estructural (DS N°10/2018)", 105, 43, { align: "center" });

    const rows: string[][] = [
      ["LOSA", `Luz = ${losaLuceM}m | w = ${losaW} kN/m²`, `e_mín = ${resultLosa.espesorMinMm}mm | M = ${resultLosa.momentoKNm} kN·m | V = ${resultLosa.cortanteKN} kN`, resultLosa.cumpleFlechaMin ? "✓ OK" : "✗ Revisar"],
      ["VIGA", `Luz = ${vigaLuceM}m | w = ${vigaW} kN/m`, `h_mín = ${resultViga.alturaMinMm}mm | b = ${resultViga.baseRecomMm}mm | As+ = ${resultViga.armaduraPositiva_cm2} cm²`, "NCh 430"],
      ["PILAR", `${pilarLargoCm}×${pilarAnchoCm}cm | H = ${pilarAltoM}m | P = ${pilarP} kN`, `λ = ${resultPilar.esbeltez} | P_cr = ${resultPilar.cargaCriticaEulerKN} kN`, resultPilar.cumpleEsbeltez ? "✓ OK" : "✗ Pandeo"],
      ["ZAPATA", `P = ${zapataP} kN | σ_adm = ${zapataQadm} kN/m²`, `Lado = ${resultZapata.ladoMm}mm | h_mín = ${resultZapata.alturaMinMm}mm`, "NCh 2369"],
      ["SISMO", `${sismoRegion} | Z = ${resultSismo.Z}`, `F_basal = ${resultSismo.fuerzaBasalKN} kN | ${resultSismo.zona}`, "NCh 433"],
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
  };

  const MODULOS: { id: ModuloActivo; label: string; color: string }[] = [
    { id: "losa",   label: "Losa Maciza",     color: "text-blue-600" },
    { id: "viga",   label: "Viga Rectangular", color: "text-cyan-600" },
    { id: "pilar",  label: "Pilar",            color: "text-orange-600" },
    { id: "zapata", label: "Zapata Aislada",   color: "text-amber-600" },
    { id: "sismo",  label: "Fuerza Sísmica",   color: "text-red-600" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      {/* Disclaimer legal */}
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-6 flex items-start gap-3">
        <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
        <div>
          <p className="text-[10px] font-black text-red-600 uppercase tracking-wider">Aviso Legal — Uso Limitado a Referencia Técnica</p>
          <p className="text-[9px] text-red-600 mt-1 leading-relaxed">
            Este módulo entrega pre-dimensionamiento de referencia (NCh 430/NCh 433). En Chile, el proyecto ejecutivo estructural
            requiere la firma de un Ingeniero Civil Estructural habilitado ante el MOP (DS N°10/2018 + LGUC Art. 17).
            Los resultados no reemplazan el cálculo estructural certificado ni el software ETABS/SAP2000.
          </p>
        </div>
      </div>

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
                Pre-dim. Estructural
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                NCh 430 · NCh 433 · DS N°61 — Referencia Orientativa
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

      {/* Tabs módulos */}
      <div className="flex flex-wrap gap-2 mb-6">
        {MODULOS.map(m => (
          <button key={m.id} onClick={() => setModulo(m.id)} className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all", modulo === m.id ? "bg-orange-50 border-orange-200 text-orange-600" : "bg-white border-slate-200 text-slate-500 hover:text-slate-800")}>
            {m.label}
          </button>
        ))}
      </div>

      {/* ── LOSA ── */}
      {modulo === "losa" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Losa Maciza — NCh 430 Art. 9.5</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Luz libre (m)</label>
                <input type="number" step="0.5" value={losaLuceM} onChange={e => setLosaLuceM(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-orange-500/50" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Carga total w (kN/m²)</label>
                <input type="number" step="0.5" value={losaW} onChange={e => setLosaW(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-orange-500/50" />
                <p className="text-[8px] text-slate-600">PP + CM + CV (ej: 2.5+2+2.5 = 7 kN/m²)</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Espesor mínimo", value: `${resultLosa.espesorMinMm} mm`, sub: "e = L/30 · NCh 430", ok: true },
              { label: "Flecha máx. L/250", value: `${resultLosa.flechaMaxMm.toFixed(1)} mm`, sub: "Límite OGUC", ok: resultLosa.cumpleFlechaMin },
              { label: "Momento M_max", value: `${resultLosa.momentoKNm} kN·m`, sub: "M = w·L²/8 (losa simple)", ok: true },
              { label: "Cortante V_max", value: `${resultLosa.cortanteKN} kN`, sub: "V = w·L/2", ok: true },
            ].map(({ label, value, sub, ok }) => (
              <div key={label} className={cn("border rounded-2xl p-4", ok ? "bg-white border-slate-200" : "bg-red-50 border-red-200")}>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className={cn("text-xl font-black", ok ? "text-slate-900" : "text-red-500")}>{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          {resultLosa.observaciones.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-1">
              {resultLosa.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
            </div>
          )}
        </div>
      )}

      {/* ── VIGA ── */}
      {modulo === "viga" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Viga Rectangular — NCh 430</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Luz libre (m)</label>
                <input type="number" step="0.5" value={vigaLuceM} onChange={e => setVigaLuceM(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Carga lineal w (kN/m)</label>
                <input type="number" step="1" value={vigaW} onChange={e => setVigaW(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { label: "Altura mínima", value: `${resultViga.alturaMinMm} mm`, sub: "h = L/12 · NCh 430" },
              { label: "Base recomendada", value: `${resultViga.baseRecomMm} mm`, sub: "b ≈ h/2" },
              { label: "Momento M_max", value: `${resultViga.momentoKNm} kN·m`, sub: "M = w·L²/8" },
              { label: "Cortante V_max", value: `${resultViga.cortanteKN} kN`, sub: "V = w·L/2" },
              { label: "Armadura positiva As+", value: `${resultViga.armaduraPositiva_cm2} cm²`, sub: "M/(0.9·d·fy) ≥ ρ_mín" },
              { label: "Armadura negativa As-", value: `${resultViga.armaduraNeg_cm2} cm²`, sub: "≈50% As+ (apoyo simple)" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className="text-xl font-black text-slate-900">{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          {resultViga.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* ── PILAR ── */}
      {modulo === "pilar" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Pilar — NCh 430 Art. 21</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Largo b (cm)</label>
                <input type="number" value={pilarLargoCm} onChange={e => setPilarLargoCm(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Ancho h (cm)</label>
                <input type="number" value={pilarAnchoCm} onChange={e => setPilarAnchoCm(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Altura libre (m)</label>
                <input type="number" step="0.1" value={pilarAltoM} onChange={e => setPilarAltoM(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Carga axial P (kN)</label>
                <input type="number" value={pilarP} onChange={e => setPilarP(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Esbeltez λ", value: String(resultPilar.esbeltez), sub: "λ = L_ef/r (máx 22 — NCh 430)", ok: resultPilar.cumpleEsbeltez },
              { label: "P_cr Euler", value: `${resultPilar.cargaCriticaEulerKN} kN`, sub: "P_cr = π²EI/L_ef²", ok: pilarP < resultPilar.cargaCriticaEulerKN },
              { label: "Armadura mín.", value: `${resultPilar.pAreaMinCm2} cm²`, sub: "ρ_mín = 1% Ag · NCh 430", ok: true },
              { label: "Cumple esbeltez", value: resultPilar.cumpleEsbeltez ? "✓ SÍ" : "✗ NO", sub: resultPilar.cumpleEsbeltez ? "λ ≤ 22" : "Aumentar sección", ok: resultPilar.cumpleEsbeltez },
            ].map(({ label, value, sub, ok }) => (
              <div key={label} className={cn("border rounded-2xl p-4", ok ? "bg-white border-slate-200" : "bg-red-50 border-red-200")}>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className={cn("text-xl font-black", ok ? "text-slate-900" : "text-red-500")}>{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            {resultPilar.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
          </div>
        </div>
      )}

      {/* ── ZAPATA ── */}
      {modulo === "zapata" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Zapata Aislada — NCh 2369</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Carga de servicio P (kN)</label>
                <input type="number" value={zapataP} onChange={e => setZapataP(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">σ_adm suelo (kN/m²)</label>
                <input type="number" value={zapataQadm} onChange={e => setZapataQadm(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
                <p className="text-[8px] text-slate-600">Del informe de mecánica de suelos (EMS)</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Área mínima", value: `${resultZapata.areaMinM2.toFixed(2)} m²`, sub: "A = P / σ_adm" },
              { label: "Lado zapata cuadrada", value: `${resultZapata.ladoMm} mm`, sub: `√(${resultZapata.areaMinM2.toFixed(2)}) m → ceil` },
              { label: "Altura mínima", value: `${resultZapata.alturaMinMm} mm`, sub: "h ≥ 40% lado · mín 300mm" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className="text-2xl font-black text-amber-600">{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            {resultZapata.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
          </div>
        </div>
      )}

      {/* ── SISMO ── */}
      {modulo === "sismo" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Fuerza Sísmica Basal — NCh 433 / DS N°61</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Región</label>
                <select value={sismoRegion} onChange={e => setSismoRegion(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none">
                  {StructuralEngine.getZonasSismicas().map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Uso / Categoría</label>
                <select value={sismoUso} onChange={e => setSismoUso(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none">
                  {StructuralEngine.getUsoEdificios().map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Peso total edificio (kN)</label>
                <input type="number" value={sismoPeso} onChange={e => setSismoPeso(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Zona Sísmica", value: resultSismo.zona, sub: `DS N°61 · Región: ${sismoRegion}` },
              { label: "Factor Z", value: String(resultSismo.Z), sub: "Factor de zona" },
              { label: "Factor I", value: String(resultSismo.I), sub: "Importancia" },
              { label: "F. Basal (simplificada)", value: `${resultSismo.fuerzaBasalKN} kN`, sub: "F = Z·I·C·P (C=0.25)" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-red-50 border border-red-200 rounded-2xl p-4">
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className="text-xl font-black text-red-600">{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            {resultSismo.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
          </div>
        </div>
      )}

      {/* Memoria */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-colors mt-6 mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-500"><Activity size={14} className="text-orange-500" /> Fórmulas y Referencias Normativas</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 space-y-3 font-mono text-[10px]">
              <p className="text-orange-500 font-black uppercase">Losa: e_mín = L/30 · M = w·L²/8 · V = w·L/2 · Flecha L/250 [NCh 430 Art. 9.5]</p>
              <p className="text-cyan-500 font-black uppercase">Viga: h_mín = L/12 · As = M/(0.9·d·fy) · ρ_mín = 0.18% · ρ_máx = 2.0% [NCh 430]</p>
              <p className="text-amber-500 font-black uppercase">Pilar: λ = L_ef/r ≤ 22 · P_cr = π²EI/L_ef² · ρ_long 1-2% [NCh 430 Art. 21]</p>
              <p className="text-emerald-500 font-black uppercase">Zapata: A = P/σ_adm · h_mín = 300mm [NCh 2369]</p>
              <p className="text-red-500 font-black uppercase">Sismo: F = Z·I·C·P (simplif.) · distribuir por altura [NCh 433 / DS N°61]</p>
              <p className="text-[8px] text-slate-600 mt-2 leading-relaxed">Materiales: fc' = 25 MPa (G25 NCh 170) | fy = 420 MPa (A630-420H) | E_H = 23500 MPa | E_A = 200000 MPa</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
