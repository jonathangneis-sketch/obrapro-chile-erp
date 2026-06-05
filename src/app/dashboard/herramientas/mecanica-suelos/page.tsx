"use client";

/**
 * MECÁNICA DE SUELOS — Pre-dimensionamiento Geotécnico
 * Motor: soilMechanics.ts — NCh 1508 / NCh 2369 / DS N°61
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
import {
  SoilMechanicsEngine, type USCSInput, type TerzaghiInput,
} from "@/lib/engines/soilMechanics";

type ModuloActivo = "uscs" | "terzaghi" | "spt" | "asentamiento" | "percolacion";

export default function MecanicaSuelosPage() {
  const [modulo, setModulo] = useState<ModuloActivo>("uscs");
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // ─── USCS ─────────────────────────────────────────────────────────────────
  const [uscsInput, setUscsInput] = useState<USCSInput>({ liquidLimit: 35, plasticLimit: 18, finePct: 42, d10Mm: 0.2, d30Mm: 0.6, d60Mm: 2.0 });

  // ─── Terzaghi ─────────────────────────────────────────────────────────────
  const [terzInput, setTerzInput] = useState<TerzaghiInput>({ c: 15, phi: 25, gamma: 18, Df: 1.2, B: 1.5, tipo: "cuadrada", nivelFreatico: undefined });
  const [hasNF, setHasNF] = useState(false);
  const [nfDepth, setNfDepth] = useState(1.5);

  // ─── SPT ──────────────────────────────────────────────────────────────────
  const [sptN, setSptN] = useState(15);
  const [sptTipo, setSptTipo] = useState<"arena" | "arcilla">("arena");
  const [sptProfM, setSptProfM] = useState(3.0);
  const [sptGamma, setSptGamma] = useState(18);

  // ─── Asentamiento ──────────────────────────────────────────────────────────
  const [asentQ, setAsentQ] = useState(100);
  const [asentB, setAsentB] = useState(1.5);
  const [asentNu, setAsentNu] = useState(0.3);
  const [asentE, setAsentE] = useState(20);

  // ─── Percolación ──────────────────────────────────────────────────────────
  const [percTiempo, setPercTiempo] = useState(10);

  const resultUSCS = useMemo(() => SoilMechanicsEngine.clasificarUSCS(uscsInput), [uscsInput]);
  const resultTerz = useMemo(() => SoilMechanicsEngine.calcTerzaghi({ ...terzInput, nivelFreatico: hasNF ? nfDepth : undefined }), [terzInput, hasNF, nfDepth]);
  const resultSPT = useMemo(() => SoilMechanicsEngine.calcSPT(sptN, sptTipo, sptProfM, sptGamma), [sptN, sptTipo, sptProfM, sptGamma]);
  const resultAsent = useMemo(() => SoilMechanicsEngine.calcAsentamiento(asentQ, asentB, asentNu, asentE), [asentQ, asentB, asentNu, asentE]);
  const resultPerc = useMemo(() => SoilMechanicsEngine.calcPercolacion(percTiempo), [percTiempo]);

  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(139, 92, 246); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("MECÁNICA DE SUELOS — INFORME DE REFERENCIA", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 1508 · NCh 2369 · DS N°61 | REFERENCIA TÉCNICA — No reemplaza EMS certificado", 105, 36, { align: "center" });

    autoTable(doc, {
      startY: 48,
      head: [["Módulo", "Resultado", "Observaciones"]],
      body: [
        ["Clasificación USCS", `${resultUSCS.symbol} — ${resultUSCS.description} | IP=${resultUSCS.PI}`, resultUSCS.observations.join("; ") || "—"],
        ["Capacidad Portante", `q_ult = ${resultTerz.qUltKNm2} kN/m² | q_adm = ${resultTerz.qAdmKNm2} kN/m²`, resultTerz.observaciones.join("; ") || "—"],
        ["SPT", `N1(60) = ${resultSPT.N_corregido} | ${resultSPT.clasificacion} | q_adm ≈ ${resultSPT.capacidadPortante_kNm2} kN/m²`, resultSPT.observaciones.join("; ") || "—"],
        ["Asentamiento", `δ = ${resultAsent.deltasMm} mm (máx ${resultAsent.deltaMaxPermMm} mm) ${resultAsent.cumple ? "✓" : "✗"}`, resultAsent.observaciones.join("; ") || "—"],
        ["Percolación", `t = ${percTiempo} min | Coef = ${resultPerc.coefAbsorcion} L/m²/día | A_dren = ${resultPerc.areaDrenM2} m²`, resultPerc.observaciones.join("; ") || "—"],
      ],
      styles: { fontSize: 7, textColor: [30, 30, 40] },
      headStyles: { fillColor: [60, 20, 100], textColor: [255, 255, 255] },
      columnStyles: { 0: { fontStyle: "bold" } },
    });
    doc.save("MecanicaSuelos_Informe.pdf");
  };

  const MODULOS: { id: ModuloActivo; label: string }[] = [
    { id: "uscs",         label: "Clasificación USCS" },
    { id: "terzaghi",     label: "Capacidad Portante" },
    { id: "spt",          label: "Correlaciones SPT" },
    { id: "asentamiento", label: "Asentamiento" },
    { id: "percolacion",  label: "Percolación" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      {/* Disclaimer */}
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 mb-6 flex items-start gap-3">
        <AlertTriangle size={16} className="text-purple-500 shrink-0 mt-0.5" />
        <p className="text-[9px] text-purple-600 leading-relaxed">
          Resultados de referencia orientativa. El Estudio de Mecánica de Suelos (EMS) certificado es obligatorio para proyectos de edificación
          (NCh 1508 · NCh 2369 · DS N°61). Requiere ensayos in-situ y laboratorio certificados.
        </p>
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
                Mecánica de Suelos
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                NCh 1508 · NCh 2369 · USCS · Terzaghi · SPT · Referencia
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {MODULOS.map(m => (
          <button key={m.id} onClick={() => setModulo(m.id)} className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all", modulo === m.id ? "bg-purple-100 border-purple-200 text-purple-600" : "bg-white border-slate-200 text-slate-500 hover:text-slate-800")}>
            {m.label}
          </button>
        ))}
      </div>

      {/* ── USCS ── */}
      {modulo === "uscs" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Clasificación USCS — NCh 1508</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: "Límite Líquido LL (%)", val: uscsInput.liquidLimit, key: "liquidLimit" as const },
                { label: "Límite Plástico LP (%)", val: uscsInput.plasticLimit, key: "plasticLimit" as const },
                { label: "% Finos (malla N°200)", val: uscsInput.finePct, key: "finePct" as const },
                { label: "D10 (mm)", val: uscsInput.d10Mm ?? 0, key: "d10Mm" as const },
                { label: "D30 (mm)", val: uscsInput.d30Mm ?? 0, key: "d30Mm" as const },
                { label: "D60 (mm)", val: uscsInput.d60Mm ?? 0, key: "d60Mm" as const },
              ].map(({ label, val, key }) => (
                <div key={key} className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase">{label}</label>
                  <input type="number" step="0.1" value={val} onChange={e => setUscsInput(prev => ({ ...prev, [key]: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-purple-100 border border-purple-200 rounded-2xl p-4 col-span-2">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Clasificación USCS</p>
              <p className="text-3xl font-black text-purple-600">{resultUSCS.symbol}</p>
              <p className="text-sm text-slate-700 mt-1">{resultUSCS.description}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Índice Plasticidad IP</p>
              <p className="text-2xl font-black text-slate-900">{resultUSCS.PI}</p>
              <p className="text-[9px] text-slate-600">IP = LL − LP</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Cu / Cc</p>
              <p className="text-base font-black text-slate-900">{resultUSCS.Cu?.toFixed(1) ?? "—"} / {resultUSCS.Cc?.toFixed(2) ?? "—"}</p>
              <p className="text-[9px] text-slate-600">Uniformidad / Curvatura</p>
            </div>
          </div>
          {resultUSCS.observations.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* ── TERZAGHI ── */}
      {modulo === "terzaghi" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Capacidad Portante Terzaghi — NCh 2369</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">c — Cohesión (kN/m²)</label>
                <input type="number" value={terzInput.c} onChange={e => setTerzInput(p => ({ ...p, c: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">φ — Fricción (°)</label>
                <input type="number" value={terzInput.phi} onChange={e => setTerzInput(p => ({ ...p, phi: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">γ — Peso vol. (kN/m³)</label>
                <input type="number" value={terzInput.gamma} onChange={e => setTerzInput(p => ({ ...p, gamma: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Df — Prof. fund. (m)</label>
                <input type="number" step="0.1" value={terzInput.Df} onChange={e => setTerzInput(p => ({ ...p, Df: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">B — Ancho zapata (m)</label>
                <input type="number" step="0.1" value={terzInput.B} onChange={e => setTerzInput(p => ({ ...p, B: Number(e.target.value) }))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Tipo de zapata</label>
                <select value={terzInput.tipo} onChange={e => setTerzInput(p => ({ ...p, tipo: e.target.value as "corrida" | "cuadrada" | "circular" }))} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none">
                  <option value="corrida">Corrida (cimientos)</option>
                  <option value="cuadrada">Cuadrada (zapata aislada)</option>
                  <option value="circular">Circular</option>
                </select>
              </div>
              <div className="flex flex-col gap-1 col-span-2">
                <div className="flex items-center gap-3 mb-1">
                  <input type="checkbox" checked={hasNF} onChange={e => setHasNF(e.target.checked)} className="accent-purple-500" />
                  <label className="text-[9px] font-bold text-slate-500 uppercase">Nivel Freático (NF)</label>
                </div>
                {hasNF && (
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] text-slate-500">NF a</span>
                    <input type="number" step="0.1" value={nfDepth} onChange={e => setNfDepth(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 w-24 focus:outline-none" />
                    <span className="text-[9px] text-slate-500">m desde superficie</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Nc / Nq / Nγ", value: `${resultTerz.Nc} / ${resultTerz.Nq} / ${resultTerz.Ngamma}`, sub: "Factores capacidad portante" },
              { label: "q_última", value: `${resultTerz.qUltKNm2} kN/m²`, sub: "Capacidad última" },
              { label: "q_adm (FS=3)", value: `${resultTerz.qAdmKNm2} kN/m²`, sub: "q_ult / 3 — NCh 2369" },
              { label: "Estado", value: resultTerz.qAdmKNm2 >= 50 ? "✓ APTO" : "✗ POBRE", sub: resultTerz.qAdmKNm2 >= 50 ? "Capacidad mín. OK" : "Mejorar suelo", ok: resultTerz.qAdmKNm2 >= 50 },
            ].map(({ label, value, sub, ok }) => (
              <div key={label} className={cn("border rounded-2xl p-4", ok === false ? "bg-red-50 border-red-200" : "bg-white border-slate-200")}>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                <p className={cn("text-xl font-black", ok === false ? "text-red-500" : "text-slate-900")}>{value}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
          {resultTerz.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* ── SPT ── */}
      {modulo === "spt" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Correlaciones SPT — NCh 1508</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">N campo (golpes/30cm)</label>
                <input type="number" min={0} value={sptN} onChange={e => setSptN(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Tipo de suelo</label>
                <select value={sptTipo} onChange={e => setSptTipo(e.target.value as "arena" | "arcilla")} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none">
                  <option value="arena">Arena / Grava</option>
                  <option value="arcilla">Arcilla / Limo</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">Profundidad (m)</label>
                <input type="number" step="0.5" value={sptProfM} onChange={e => setSptProfM(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase">γ suelo (kN/m³)</label>
                <input type="number" value={sptGamma} onChange={e => setSptGamma(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">N1(60) corregido</p>
              <p className="text-2xl font-black text-purple-600">{resultSPT.N_corregido}</p>
              <p className="text-[9px] text-slate-600">Corrección por confinamiento y energía</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Clasificación</p>
              <p className="text-sm font-black text-slate-900">{resultSPT.clasificacion}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{sptTipo === "arena" ? "φ estimado" : "qu estimado"}</p>
              <p className="text-xl font-black text-amber-600">
                {sptTipo === "arena" ? `${resultSPT.phi_grados}°` : `${resultSPT.qu_kPa} kPa`}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">q_adm estimado</p>
              <p className="text-xl font-black text-emerald-600">{resultSPT.capacidadPortante_kNm2} kN/m²</p>
              <p className="text-[9px] text-slate-600">Correlación Peck / Terzaghi</p>
            </div>
          </div>
          {resultSPT.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* ── ASENTAMIENTO ── */}
      {modulo === "asentamiento" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Asentamiento Elástico Simplificado</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "q — Presión neta (kN/m²)", val: asentQ, set: setAsentQ },
                { label: "B — Ancho cimiento (m)", val: asentB, set: setAsentB, step: 0.1 },
                { label: "ν — Coef. Poisson", val: asentNu, set: setAsentNu, step: 0.05 },
                { label: "E — Módulo elást. (MPa)", val: asentE, set: setAsentE },
              ].map(({ label, val, set, step }) => (
                <div key={label} className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase">{label}</label>
                  <input type="number" step={step ?? 1} value={val} onChange={e => set(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800" />
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className={cn("border rounded-2xl p-4 col-span-1", resultAsent.cumple ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Asentamiento δ</p>
              <p className={cn("text-2xl font-black", resultAsent.cumple ? "text-emerald-600" : "text-red-500")}>{resultAsent.deltasMm} mm</p>
              <p className="text-[9px] text-slate-600">Máx. permitido: {resultAsent.deltaMaxPermMm} mm</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Estado</p>
              <p className={cn("text-xl font-black", resultAsent.cumple ? "text-emerald-600" : "text-red-500")}>
                {resultAsent.cumple ? "✓ CUMPLE" : "✗ EXCEDE"}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Fórmula aplicada</p>
              <p className="text-[10px] text-slate-500 font-mono">δ = q·B·(1−ν²)/E·Iz</p>
              <p className="text-[8px] text-slate-600">Schmertmann simplif. Iz=0.5</p>
            </div>
          </div>
          {resultAsent.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* ── PERCOLACIÓN ── */}
      {modulo === "percolacion" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-700 mb-4">Percolación — Ensayo in situ · DS MOP N°70</h2>
            <div className="flex flex-col gap-1 max-w-xs">
              <label className="text-[9px] font-bold text-slate-500 uppercase">Tiempo de descenso del agua (min)</label>
              <input type="number" min={1} value={percTiempo} onChange={e => setPercTiempo(Number(e.target.value))} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none" />
              <p className="text-[8px] text-slate-600">Tiempo de descenso de 25mm en pozo de ensayo de percolación</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Coef. Absorción</p>
              <p className="text-2xl font-black text-amber-600">{resultPerc.coefAbsorcion} L/m²/día</p>
              <p className="text-[9px] text-slate-600">Interpolado de tabla DS MOP N°70</p>
            </div>
            <div className={cn("border rounded-2xl p-4", resultPerc.areaDrenM2 > 0 ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Área dren requerida</p>
              <p className={cn("text-2xl font-black", resultPerc.areaDrenM2 > 0 ? "text-emerald-600" : "text-red-500")}>
                {resultPerc.areaDrenM2 > 0 ? `${resultPerc.areaDrenM2} m²` : "NO APTO"}
              </p>
              <p className="text-[9px] text-slate-600">Para 600 L/día (ref. 4 personas)</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Aptitud del suelo</p>
              <p className={cn("text-lg font-black", percTiempo <= 60 ? "text-emerald-600" : "text-red-500")}>
                {percTiempo <= 60 ? "✓ APTO" : "✗ NO APTO"}
              </p>
              <p className="text-[9px] text-slate-600">t ≤ 60 min = apto para dren</p>
            </div>
          </div>
          {resultPerc.observaciones.map((o, i) => <p key={i} className="text-[9px] text-orange-600 flex items-center gap-2"><AlertTriangle size={10} />{o}</p>)}
        </div>
      )}

      {/* Memoria */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-colors mt-6 mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-500"><Activity size={14} className="text-purple-500" /> Fórmulas y Normativa</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 space-y-2 font-mono text-[10px]">
              <p className="text-purple-500 font-black uppercase">USCS: IP = LL − LP | Cu = D60/D10 | Cc = D30²/(D10·D60) [NCh 1508]</p>
              <p className="text-cyan-500 font-black uppercase">Terzaghi: q_ult = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ | FS = 3 | Correc. NF: γ→γ' [NCh 2369]</p>
              <p className="text-amber-500 font-black uppercase">SPT: CN = min(2, √(100/σ'v)) | N1(60) = N·CN | Correlaciones Peck/Terzaghi</p>
              <p className="text-emerald-500 font-black uppercase">Asentam.: δ = q·B·(1−ν²)/E·Iz | Iz=0.5 | δ_máx = 25mm (edificios convenc.)</p>
              <p className="text-orange-500 font-black uppercase">Percolac.: tabla DS MOP N°70 | t≤60min → apto | A_dren = Q_dia/Coef</p>
              <p className="text-[8px] text-slate-600 mt-2">Normativa: NCh 1508 · NCh 2369 · DS N°61 · DS MOP N°70 · Terzaghi & Peck (1967) · Schmertmann (1970)</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
