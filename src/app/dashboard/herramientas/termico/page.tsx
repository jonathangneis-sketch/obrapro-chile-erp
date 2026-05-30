"use client";
import React, { useState, useMemo } from "react";
import { Thermometer, Download, Info, CheckCircle2, AlertTriangle, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// OGUC Art. 4.1.10 / NCh 853 / Reglamentación Térmica 2024
const ZONAS: Record<string, { techo: number; muro: number; piso: number; nombre: string; tempExt: number }> = {
  A: { techo: 0.84, muro: 2.10, piso: 3.60, nombre: "Zona A — Antofagasta / Norte árido", tempExt: 10 },
  B: { techo: 0.47, muro: 0.80, piso: 0.70, nombre: "Zona B — Atacama / Coquimbo", tempExt: 8 },
  C: { techo: 0.47, muro: 0.80, piso: 0.87, nombre: "Zona C — Valparaíso / Metropolitana", tempExt: 5 },
  D: { techo: 0.38, muro: 0.60, piso: 0.64, nombre: "Zona D — O'Higgins / Maule", tempExt: 2 },
  E: { techo: 0.25, muro: 0.40, piso: 0.50, nombre: "Zona E — Biobío / Araucanía", tempExt: 0 },
  F: { techo: 0.20, muro: 0.35, piso: 0.43, nombre: "Zona F — Los Ríos / Los Lagos", tempExt: -2 },
  G: { techo: 0.20, muro: 0.25, piso: 0.40, nombre: "Zona G — Aysén", tempExt: -5 },
  H: { techo: 0.20, muro: 0.25, piso: 0.37, nombre: "Zona H — Magallanes", tempExt: -8 },
};

interface ElementoTe { id: string; nombre: string; tipo: "techo"|"muro"|"piso"; capas: Capa[]; area: number; }
interface Capa { material: string; espesor: number; lambda: number; }

const MATERIALES_REF = [
  { nombre: "Hormigón armado", lambda: 1.63 },
  { nombre: "Ladrillo cerámico", lambda: 0.60 },
  { nombre: "Bloque hormigón", lambda: 0.79 },
  { nombre: "Madera pino", lambda: 0.14 },
  { nombre: "Lana mineral 50mm", lambda: 0.040 },
  { nombre: "Poliestireno EPS", lambda: 0.037 },
  { nombre: "Poliuretano PIR", lambda: 0.028 },
  { nombre: "Yeso-cartón", lambda: 0.25 },
  { nombre: "OSB 11mm", lambda: 0.13 },
  { nombre: "Aire (cámara 25mm)", lambda: 0.18 },
];

const RSI = { techo: 0.10, muro: 0.13, piso: 0.17 };
const RSE = 0.04;

// HDD (Grados-Día calefacción base 18°C) por zona OGUC — NCh 1079
const HDD_ZONA: Record<string, number> = {
  A: 150, B: 700, C: 1050, D: 1450, E: 1900, F: 2400, G: 3000, H: 3500,
};

// Etiqueta energética MINVU — Res. Exenta 140/2021 (kWh/m²·año)
const ETIQUETAS = [
  { label: "A++", max: 30,    color: "text-emerald-400", bg: "bg-emerald-500/20", border: "border-emerald-500/30" },
  { label: "A+",  max: 50,    color: "text-emerald-300", bg: "bg-emerald-500/15", border: "border-emerald-500/20" },
  { label: "A",   max: 70,    color: "text-green-400",   bg: "bg-green-500/20",   border: "border-green-500/30"   },
  { label: "B",   max: 100,   color: "text-lime-400",    bg: "bg-lime-500/20",    border: "border-lime-500/30"    },
  { label: "C",   max: 140,   color: "text-yellow-400",  bg: "bg-yellow-500/20",  border: "border-yellow-500/30"  },
  { label: "D",   max: 180,   color: "text-amber-400",   bg: "bg-amber-500/20",   border: "border-amber-500/30"   },
  { label: "E",   max: 240,   color: "text-orange-400",  bg: "bg-orange-500/20",  border: "border-orange-500/30"  },
  { label: "F",   max: 320,   color: "text-red-400",     bg: "bg-red-500/20",     border: "border-red-500/30"     },
  { label: "G",   max: 99999, color: "text-red-600",     bg: "bg-red-700/20",     border: "border-red-700/30"     },
];
function getEtiqueta(kwhM2: number) {
  return ETIQUETAS.find(e => kwhM2 <= e.max) ?? ETIQUETAS[ETIQUETAS.length - 1];
}

function calcU(tipo: string, capas: Capa[]): number {
  const rsi = RSI[tipo as keyof typeof RSI] ?? 0.13;
  const rCapas = capas.reduce((s, c) => s + (c.lambda > 0 ? (c.espesor / 1000) / c.lambda : 0), 0);
  return 1 / (rsi + rCapas + RSE);
}

let nid = 1;
const gid = () => `t${nid++}`;

const DEFAULT_ELEMENTOS: ElementoTe[] = [
  {
    id: gid(), nombre: "Techo habitado", tipo: "techo", area: 80,
    capas: [
      { material: "Hormigón armado", espesor: 120, lambda: 1.63 },
      { material: "Lana mineral 50mm", espesor: 50, lambda: 0.040 },
      { material: "Yeso-cartón", espesor: 12, lambda: 0.25 },
    ]
  },
  {
    id: gid(), nombre: "Muro exterior", tipo: "muro", area: 120,
    capas: [
      { material: "Yeso-cartón", espesor: 12, lambda: 0.25 },
      { material: "Lana mineral 50mm", espesor: 80, lambda: 0.040 },
      { material: "Bloque hormigón", espesor: 140, lambda: 0.79 },
    ]
  },
  {
    id: gid(), nombre: "Piso sobre terreno", tipo: "piso", area: 80,
    capas: [
      { material: "Hormigón armado", espesor: 100, lambda: 1.63 },
      { material: "Poliestireno EPS", espesor: 40, lambda: 0.037 },
    ]
  },
];

export default function TermicoPage() {
  const [zona, setZona] = useState("C");
  const [elementos, setElementos] = useState<ElementoTe[]>(DEFAULT_ELEMENTOS);
  const [expandedId, setExpandedId] = useState<string|null>(null);
  const [superficieHabM2, setSuperficieHabM2] = useState(80);
  const [tempInt] = useState(20);

  const zonaInfo = ZONAS[zona];
  const limites = { techo: zonaInfo.techo, muro: zonaInfo.muro, piso: zonaInfo.piso };
  const hdd = HDD_ZONA[zona] ?? 1050;

  const resultados = useMemo(() => {
    return elementos.map(el => {
      const U = calcU(el.tipo, el.capas);
      const Ulim = limites[el.tipo];
      const cumple = U <= Ulim;
      const R = 1 / U;
      const deltaT = tempInt - zonaInfo.tempExt;
      const qW = U * el.area * deltaT;
      // Demanda anual por elemento: U × A × HDD × 24h / 1000 [kWh/año]
      const kwhAnio = (U * el.area * hdd * 24) / 1000;
      return { ...el, U: U.toFixed(3), Ulim: Ulim.toFixed(3), R: R.toFixed(3), cumple, qW: qW.toFixed(0), kwhAnio };
    });
  }, [elementos, zona, limites, zonaInfo.tempExt, tempInt, hdd]);

  const totalQkW = resultados.reduce((s, r) => s + parseFloat(r.qW), 0) / 1000;
  const totalKwhAnio = resultados.reduce((s, r) => s + r.kwhAnio, 0);
  const demandaEspecifica = superficieHabM2 > 0 ? totalKwhAnio / superficieHabM2 : 0;
  const etiqueta = getEtiqueta(demandaEspecifica);
  const todosCumplen = resultados.every(r => r.cumple);

  // PDF Export
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(239, 68, 68); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("MEMORIA NORMATIVA TÉRMICA", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`OGUC Art. 4.1.10 · NCh 853 · Zona Climática ${zona} — ${zonaInfo.nombre}`, 105, 36, { align: "center" });
    doc.text(`T ext. diseño: ${zonaInfo.tempExt}°C · HDD: ${hdd}°C·día · Sup. habitable: ${superficieHabM2} m²`, 105, 43, { align: "center" });
    doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
    doc.text(`Etiqueta MINVU: ${etiqueta.label} — ${demandaEspecifica.toFixed(1)} kWh/m²·año`, 105, 52, { align: "center" });

    let y = 62;
    for (const el of resultados) {
      doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
      doc.text(`${el.nombre.toUpperCase()} (${el.tipo}) — ${el.area} m²`, 14, y); y += 5;
      autoTable(doc, {
        startY: y,
        head: [["Capa", "Esp. (mm)", "λ (W/mK)", "R (m²K/W)"]],
        body: [
          ...el.capas.map(c => [c.material, c.espesor, c.lambda.toFixed(3), c.lambda > 0 ? ((c.espesor/1000)/c.lambda).toFixed(4) : "—"]),
          ["TOTAL Rt", "—", "—", el.R],
        ],
        styles: { fontSize: 7, textColor: [30, 30, 40] },
        headStyles: { fillColor: [120, 20, 20], textColor: [255, 255, 255] },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 4;
      doc.setFontSize(8); doc.setFont("helvetica", "bold");
      doc.setTextColor(el.cumple ? 52 : 220, el.cumple ? 211 : 38, el.cumple ? 153 : 38);
      doc.text(`U = ${el.U} W/m²K | Límite = ${el.Ulim} | ${el.cumple ? "✓ CUMPLE" : "✗ INCUMPLE"} | Q = ${el.qW} W | ${el.kwhAnio.toFixed(0)} kWh/año`, 14, y);
      y += 10; if (y > 240) { doc.addPage(); y = 20; }
    }
    doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(200, 200, 200);
    doc.text(`Carga total: ${totalQkW.toFixed(2)} kW | Demanda anual: ${totalKwhAnio.toFixed(0)} kWh/año | ${demandaEspecifica.toFixed(1)} kWh/m²·año | Etiqueta: ${etiqueta.label}`, 14, y);
    doc.save(`MemTermica_Zona${zona}.pdf`);
  };

  const addElemento = (tipo: ElementoTe["tipo"]) => {
    setElementos(prev => [...prev, {
      id: gid(), nombre: `${tipo === "techo" ? "Techo" : tipo === "muro" ? "Muro" : "Piso"} nuevo`,
      tipo, area: 20,
      capas: [{ material: "Lana mineral 50mm", espesor: 80, lambda: 0.040 }]
    }]);
  };

  const addCapa = (elId: string) => {
    setElementos(prev => prev.map(el => el.id !== elId ? el : {
      ...el, capas: [...el.capas, { material: "Lana mineral 50mm", espesor: 50, lambda: 0.040 }]
    }));
  };

  const updateCapa = (elId: string, ci: number, field: keyof Capa, v: string|number) => {
    setElementos(prev => prev.map(el => el.id !== elId ? el : {
      ...el, capas: el.capas.map((c, i) => i !== ci ? c : { ...c, [field]: field === "material" ? v : +v })
    }));
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-red-900/20 rounded-lg flex items-center justify-center">
              <Thermometer size={16} className="text-red-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">OGUC Art. 4.1.10 · NCh 853 · RT 2024</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Análisis Térmico de Envolvente</h1>
          <p className="text-xs text-slate-400 mt-1">Transmitancia U · Verificación OGUC por zona climática · Pérdidas térmicas</p>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-600 text-white rounded-xl text-xs font-black transition-colors">
          <Download size={14} /> Exportar PDF
        </button>
      </div>

      {/* Zona climática */}
      <div className="bg-white/3 border border-white/10 rounded-2xl p-4">
        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3 block">Zona Climática OGUC</label>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ZONAS).map(([k, v]) => (
            <button key={k} onClick={() => setZona(k)}
              className={cn("px-3 py-2 rounded-xl text-xs font-black transition-all",
                zona === k ? "bg-red-700 text-white" : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10")}>
              Zona {k}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-3">{zonaInfo.nombre} — Text. ext. diseño: {zonaInfo.tempExt}°C</p>
        <div className="flex gap-6 mt-2 text-xs">
          {[["Techo", zonaInfo.techo], ["Muro", zonaInfo.muro], ["Piso", zonaInfo.piso]].map(([t, v]) => (
            <span key={t as string} className="text-slate-500">U máx. {t as string}: <strong className="text-red-300">{v} W/m²K</strong></span>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Carga Calef.</p>
          <p className="text-2xl font-black text-red-300 mt-1">{totalQkW.toFixed(2)} kW</p>
          <p className="text-[9px] text-slate-500 mt-0.5">ΔT = {tempInt - zonaInfo.tempExt}°C</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Demanda Anual</p>
          <p className="text-xl font-black text-slate-100 mt-1">{totalKwhAnio.toFixed(0)} kWh</p>
          <p className="text-[9px] text-slate-500 mt-0.5">HDD {hdd}°C·día — NCh 1079</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Demanda Espec.</p>
          <p className="text-xl font-black text-amber-300 mt-1">{demandaEspecifica.toFixed(1)}</p>
          <p className="text-[9px] text-slate-500 mt-0.5">kWh/m²·año · {superficieHabM2} m² hab.</p>
        </div>
        {/* Etiqueta MINVU */}
        <div className={cn("rounded-2xl p-4 border", etiqueta.bg, etiqueta.border)}>
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Etiqueta MINVU</p>
          <p className={cn("text-3xl font-black mt-1", etiqueta.color)}>{etiqueta.label}</p>
          <p className="text-[9px] text-slate-500 mt-0.5">Res. Exenta 140/2021</p>
        </div>
        <div className={cn("rounded-2xl p-4 border", todosCumplen ? "bg-white/5 border-white/10" : "bg-red-500/10 border-red-500/30")}>
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Cumplimiento</p>
          <p className={cn("text-xl font-black mt-1", todosCumplen ? "text-green-400" : "text-red-400")}>{todosCumplen ? "✓ OK" : "✗ Error"}</p>
          <p className="text-[9px] text-slate-500 mt-0.5">{todosCumplen ? "Todos cumplen OGUC" : `${resultados.filter(r=>!r.cumple).length} exceden límite`}</p>
        </div>
      </div>

      {/* Superficie habitable para etiqueta */}
      <div className="flex items-center gap-4 px-4 py-3 bg-white/5 border border-white/10 rounded-xl">
        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest shrink-0">Superficie habitable (m²)</p>
        <input type="number" min={10} value={superficieHabM2} onChange={e => setSuperficieHabM2(Number(e.target.value))}
          className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-red-500/50 w-24" />
        <p className="text-[9px] text-slate-600">Para calcular kWh/m²·año y determinar etiqueta MINVU</p>
      </div>

      {/* Elementos */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Elementos de Envolvente</h2>
          <div className="flex gap-2">
            {(["techo","muro","piso"] as const).map(t => (
              <button key={t} onClick={() => addElemento(t)}
                className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-black text-slate-300 hover:bg-white/10 transition-colors uppercase">
                + {t}
              </button>
            ))}
          </div>
        </div>

        {resultados.map(el => (
          <div key={el.id} className={cn("border rounded-2xl overflow-hidden", el.cumple ? "border-white/10" : "border-red-500/30")}>
            <button onClick={() => setExpandedId(id => id === el.id ? null : el.id)}
              className="w-full flex items-center gap-4 px-5 py-4 bg-white/3 hover:bg-white/5 transition-colors text-left">
              <div className={cn("w-2 h-2 rounded-full flex-shrink-0", el.cumple ? "bg-green-500" : "bg-red-500")} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-white">{el.nombre}</p>
                <p className="text-[9px] text-slate-500 uppercase">{el.tipo} · {el.area} m²</p>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div className="text-right">
                  <p className={cn("font-black", el.cumple ? "text-green-400" : "text-red-400")}>U = {el.U} W/m²K</p>
                  <p className="text-slate-500">Límite: {el.Ulim}</p>
                </div>
                <div className="text-right">
                  <p className="text-slate-300 font-bold">{el.qW} W</p>
                  <p className="text-slate-500">pérdida</p>
                </div>
                {el.cumple ? <CheckCircle2 size={16} className="text-green-400" /> : <AlertTriangle size={16} className="text-red-400" />}
                <ChevronDown size={14} className={cn("text-slate-500 transition-transform", expandedId === el.id && "rotate-180")} />
              </div>
            </button>

            {expandedId === el.id && (
              <div className="border-t border-white/10 p-5">
                <div className="flex items-center gap-4 mb-4">
                  <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Área (m²)</label>
                    <input type="number" value={el.area} step="0.5"
                      onChange={e => setElementos(prev => prev.map(x => x.id === el.id ? {...x, area: +e.target.value} : x))}
                      className="mt-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-red-500/50 w-24" />
                  </div>
                </div>
                <table className="w-full text-xs mb-3">
                  <thead>
                    <tr className="border-b border-white/10">
                      {["Capa","Espesor (mm)","λ (W/mK)","R (m²K/W)",""].map(h => (
                        <th key={h} className="px-3 py-2 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/5 bg-black/10">
                      <td className="px-3 py-2 text-slate-500 italic">Resistencia sup. interior</td>
                      <td colSpan={2} />
                      <td className="px-3 py-2 text-slate-500">{RSI[el.tipo as keyof typeof RSI] ?? 0.13}</td>
                      <td />
                    </tr>
                    {el.capas.map((capa, ci) => (
                      <tr key={ci} className="border-b border-white/5 hover:bg-white/3">
                        <td className="px-3 py-2">
                          <select value={capa.material}
                            onChange={e => updateCapa(el.id, ci, "material", e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-44">
                            {MATERIALES_REF.map(m => <option key={m.nombre} value={m.nombre}>{m.nombre}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" value={capa.espesor} step="5"
                            onChange={e => updateCapa(el.id, ci, "espesor", +e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" value={capa.lambda} step="0.001"
                            onChange={e => updateCapa(el.id, ci, "lambda", +e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right" />
                        </td>
                        <td className="px-3 py-2 text-slate-300 font-bold text-right">
                          {capa.lambda > 0 ? ((capa.espesor/1000)/capa.lambda).toFixed(3) : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <button onClick={() => setElementos(prev => prev.map(x => x.id !== el.id ? x : {...x, capas: x.capas.filter((_,i) => i !== ci)}))}
                            className="text-slate-600 hover:text-red-400 transition-colors text-xs">✕</button>
                        </td>
                      </tr>
                    ))}
                    <tr className="border-b border-white/5 bg-black/10">
                      <td className="px-3 py-2 text-slate-500 italic">Resistencia sup. exterior</td>
                      <td colSpan={2} />
                      <td className="px-3 py-2 text-slate-500">{RSE}</td>
                      <td />
                    </tr>
                    <tr className="bg-red-500/5">
                      <td className="px-3 py-2 text-[10px] font-black text-white uppercase">TOTAL</td>
                      <td colSpan={2} />
                      <td className="px-3 py-2 font-black text-red-300">R = {el.R} m²K/W</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
                <button onClick={() => addCapa(el.id)}
                  className="text-[10px] font-black text-red-400 hover:text-red-300 uppercase tracking-widest transition-colors">
                  + Agregar capa
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-red-900/10 border border-red-900/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-red-200/70 space-y-1">
            <p className="font-bold text-red-300">Normativa aplicada:</p>
            <p>• OGUC Art. 4.1.10 — Aislación térmica obligatoria (DS N°47 actualizado)</p>
            <p>• NCh 853:2007 — Acondicionamiento térmico: envolvente</p>
            <p>• Reglamentación Térmica 2024 — Tablas U máximos por zona climática A–H</p>
            <p>• Resistencias superficiales según ISO 6946 (Rsi/Rse)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
