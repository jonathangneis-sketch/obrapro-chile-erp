"use client";
import React, { useState, useMemo, useCallback } from "react";
import { Thermometer, Download, Eye, Info, ChevronDown, CheckCircle2, AlertTriangle, Plus, Layers, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";

// ── OGUC Art.4.1.10 / NCh 853 / RT 2024 ────────────────────────────────────
const ZONAS: Record<string, { techo: number; muro: number; piso: number; nombre: string; tempExt: number }> = {
  A: { techo: 0.84, muro: 2.10, piso: 3.60, nombre: "Zona A — Norte árido",            tempExt: 10 },
  B: { techo: 0.47, muro: 0.80, piso: 0.70, nombre: "Zona B — Atacama/Coquimbo",        tempExt: 8  },
  C: { techo: 0.47, muro: 0.80, piso: 0.87, nombre: "Zona C — Valparaíso/Metropolitana",tempExt: 5  },
  D: { techo: 0.38, muro: 0.60, piso: 0.64, nombre: "Zona D — O'Higgins/Maule",         tempExt: 2  },
  E: { techo: 0.25, muro: 0.40, piso: 0.50, nombre: "Zona E — Biobío/Araucanía",        tempExt: 0  },
  F: { techo: 0.20, muro: 0.35, piso: 0.43, nombre: "Zona F — Los Ríos/Los Lagos",      tempExt: -2 },
  G: { techo: 0.20, muro: 0.25, piso: 0.40, nombre: "Zona G — Aysén",                   tempExt: -5 },
  H: { techo: 0.20, muro: 0.25, piso: 0.37, nombre: "Zona H — Magallanes",              tempExt: -8 },
};
const RSI: { techo: number; muro: number; piso: number } = { techo: 0.10, muro: 0.13, piso: 0.17 };
const RSE = 0.04;
const MATS = [
  { n: "Hormigón armado",    l: 1.63 }, { n: "Ladrillo cerámico",  l: 0.60 },
  { n: "Bloque hormigón",    l: 0.79 }, { n: "Madera pino",        l: 0.14 },
  { n: "Lana mineral 50mm",  l: 0.040 },{ n: "Poliestireno EPS",   l: 0.037 },
  { n: "Poliuretano PIR",    l: 0.028 },{ n: "Yeso-cartón",        l: 0.25 },
  { n: "OSB 11mm",           l: 0.13 }, { n: "Cámara aire 25mm",   l: 0.18 },
];
interface Capa { mat: string; e: number; lambda: number; }
interface Elem { id: string; nombre: string; tipo: "techo" | "muro" | "piso"; area: number; capas: Capa[]; }

function calcU(tipo: string, capas: Capa[]): number {
  const ri = RSI[tipo as keyof typeof RSI] ?? 0.13;
  const rc = capas.reduce((s, c) => s + (c.lambda > 0 ? (c.e / 1000) / c.lambda : 0), 0);
  return 1 / (ri + rc + RSE);
}

let n = 1; const gid = () => `te${n++}`;

const DEFAULTS: Elem[] = [
  { id: gid(), nombre: "Techo habitado",    tipo: "techo", area: 80,  capas: [
    { mat: "Hormigón armado",   e: 120, lambda: 1.63 },
    { mat: "Lana mineral 50mm", e: 80,  lambda: 0.040 },
    { mat: "Yeso-cartón",       e: 12,  lambda: 0.25 }]},
  { id: gid(), nombre: "Muro exterior",     tipo: "muro",  area: 120, capas: [
    { mat: "Yeso-cartón",       e: 12,  lambda: 0.25 },
    { mat: "Lana mineral 50mm", e: 80,  lambda: 0.040 },
    { mat: "Bloque hormigón",   e: 140, lambda: 0.79 }]},
  { id: gid(), nombre: "Piso sobre terreno",tipo: "piso",  area: 80,  capas: [
    { mat: "Hormigón armado",   e: 100, lambda: 1.63 },
    { mat: "Poliestireno EPS",  e: 40,  lambda: 0.037 }]},
];

const TIPO_CONFIG = {
  techo: { color: "text-red-400",    bg: "bg-red-500/10",    border: "border-red-500/20",    label: "Techo",   dot: "bg-red-400" },
  muro:  { color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", label: "Muro",    dot: "bg-orange-400" },
  piso:  { color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", label: "Piso",    dot: "bg-yellow-400" },
};

export default function TermicoHerramientaPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [zona,     setZona]    = useState("C");
  const [elems,    setElems]   = useState<Elem[]>(DEFAULTS);
  const [expanded, setExpanded]= useState<string | null>(null);
  const tempInt = 20;
  const zi = ZONAS[zona];

  const calcs = useMemo(() => elems.map(el => {
    const U    = calcU(el.tipo, el.capas);
    const Ulim = el.tipo === "techo" ? zi.techo : el.tipo === "muro" ? zi.muro : zi.piso;
    const R    = 1 / U;
    const q    = U * el.area * (tempInt - zi.tempExt);
    return { ...el, U: U.toFixed(3), Ulim: Ulim.toFixed(3), R: R.toFixed(3), cumple: U <= Ulim, q: q.toFixed(0) };
  }), [elems, zi, tempInt]);

  const totalQ = calcs.reduce((s, c) => s + parseFloat(c.q), 0);
  const allOk  = calcs.every(c => c.cumple);
  const errores= calcs.filter(c => !c.cumple).length;

  const addElem = (tipo: Elem["tipo"]) => setElems(p => [...p, {
    id: gid(), nombre: tipo === "techo" ? "Techo nuevo" : tipo === "muro" ? "Muro nuevo" : "Piso nuevo",
    tipo, area: 20, capas: [{ mat: "Lana mineral 50mm", e: 80, lambda: 0.040 }]
  }]);

  const addCapa  = (elId: string) => setElems(p => p.map(e => e.id !== elId ? e : { ...e, capas: [...e.capas, { mat: "Lana mineral 50mm", e: 50, lambda: 0.040 }] }));
  const updCapa  = (elId: string, ci: number, f: keyof Capa, v: string | number) => setElems(p => p.map(e => e.id !== elId ? e : { ...e, capas: e.capas.map((c, i) => i !== ci ? c : { ...c, [f]: f === "mat" ? v : +v }) }));
  const delCapa  = (elId: string, ci: number) => setElems(p => p.map(e => e.id !== elId ? e : { ...e, capas: e.capas.filter((_, i) => i !== ci) }));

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
        especialidad: "termico",
        normativaAplicable: ["OGUC Art. 4.1.10", "NCh 853", "RT 2024"],
        descripcionProyecto:
          `Análisis térmico de envolvente — ${zi.nombre}. ` +
          `Temperatura exterior diseño: ${zi.tempExt}°C, interior: ${tempInt}°C. ` +
          `Elementos analizados: ${elems.length}. Pérdida total: ${totalQ.toFixed(0)} W.`,
        parametrosDiseno: {
          "Zona climática": zona,
          "Descripción zona": zi.nombre,
          "Temperatura exterior diseño": `${zi.tempExt}°C`,
          "Temperatura interior diseño": `${tempInt}°C`,
          "U_lim techo": `${zi.techo} W/(m²K)`,
          "U_lim muro": `${zi.muro} W/(m²K)`,
          "U_lim piso": `${zi.piso} W/(m²K)`,
        },
        resultadosCalculo: [
          {
            descripcion: "Pérdida térmica total",
            valor: totalQ.toFixed(0),
            unidad: "W",
            limiteNormativo: "—",
            normativa: "NCh 853",
            cumple: allOk,
          },
          ...calcs.map(c => ({
            descripcion: `${c.nombre} (${c.tipo}) — ${c.area} m²`,
            valor: `U=${c.U}`,
            unidad: "W/(m²K)",
            limiteNormativo: `≤ ${c.Ulim}`,
            normativa: "OGUC Art. 4.1.10",
            cumple: c.cumple,
          })),
        ],
        conclusiones: allOk
          ? `Todos los elementos de la envolvente cumplen los requisitos de transmitancia U máxima para la ${zi.nombre}. Pérdida térmica total estimada: ${totalQ.toFixed(0)} W.`
          : `OBSERVACIÓN: ${errores} elemento(s) no cumplen la transmitancia límite para la ${zi.nombre}. Se requiere mejorar el aislamiento térmico antes de la presentación a la DOM.`,
      },
      `MemoriaCalculo_Termico_${fecha.replace(/\//g, "-")}`
    );
  }, [zi, zona, elems, calcs, totalQ, allOk, errores, tempInt]);

  const inputStyle = { background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" };

  return (
    <div className="space-y-6 pb-20">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/10 via-transparent to-orange-500/5 p-6">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-red-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center shadow-lg shadow-red-500/10">
                <Thermometer size={18} className="text-red-400" />
              </div>
              <div>
                <span className="text-[9px] font-black text-red-500/70 uppercase tracking-[0.3em]">OGUC Art.4.1.10 / NCh 853 / RT 2024</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                  <span className="text-[9px] text-red-400/60 font-semibold">Transmitancia U · Verificación por zona climática</span>
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Análisis Térmico de Envolvente
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              Cálculo de transmitancia U y pérdidas térmicas según normativa chilena
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all hover:scale-[1.02]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}>
              <Eye size={14} /> Preview
            </button>
            <button
              onClick={exportarWord}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 bg-gradient-to-r from-blue-700 to-blue-600 text-white">
              <FileText size={14} /> Exportar Word
            </button>
            <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-red-500/20 bg-gradient-to-r from-red-500 to-red-400 text-white">
              <Download size={14} /> Exportar PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── SELECTOR DE ZONA ───────────────────────────────────── */}
      <div className="rounded-2xl border p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <p className="text-[9px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>Zona Climática OGUC</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.keys(ZONAS).map(k => (
            <button key={k} onClick={() => setZona(k)}
              className={cn("px-4 py-2 rounded-xl text-xs font-black transition-all hover:scale-[1.02]",
                zona === k ? "bg-red-500 text-white shadow-lg shadow-red-500/20" : "border"
              )}
              style={zona !== k ? { background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" } : {}}>
              {k}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>{zi.nombre}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>T. exterior diseño: {zi.tempExt}°C · ΔT = {tempInt - zi.tempExt}°C</p>
          </div>
          <div className="flex gap-4">
            {[["Techo", zi.techo], ["Muro", zi.muro], ["Piso", zi.piso]].map(([t, v]) => (
              <div key={t as string} className="text-center">
                <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{t as string}</p>
                <p className="text-sm font-black text-red-400">U ≤ {v} W/m²K</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── KPI CARDS ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Elementos",    value: String(elems.length), sub: `${calcs.filter(c => c.cumple).length} cumplen OGUC`,
            icon: Layers,      gradient: "from-blue-500/20 to-blue-500/5",    border: "border-blue-500/25",    iconBg: "bg-blue-500/15",    iconColor: "text-blue-400",    ok: true },
          { label: "Pérdida Total",value: `${totalQ.toFixed(0)} W`, sub: `ΔT = ${tempInt - zi.tempExt}°C`,
            icon: Thermometer, gradient: "from-red-500/20 to-red-500/5",      border: "border-red-500/25",     iconBg: "bg-red-500/15",     iconColor: "text-red-400",     ok: true },
          { label: "Cumplimiento", value: allOk ? "✓ Cumple" : "⚠ Revisar",  sub: allOk ? "Todos OK" : `${errores} exceden límite`,
            icon: allOk ? CheckCircle2 : AlertTriangle,
            gradient: allOk ? "from-emerald-500/20 to-emerald-500/5" : "from-red-500/20 to-red-500/5",
            border:   allOk ? "border-emerald-500/25" : "border-red-500/25",
            iconBg:   allOk ? "bg-emerald-500/15" : "bg-red-500/15",
            iconColor:allOk ? "text-emerald-400" : "text-red-400", ok: allOk },
          { label: "Zona Climática",value: `Zona ${zona}`, sub: zi.nombre.split("—")[1]?.trim() ?? "",
            icon: Thermometer, gradient: "from-orange-500/20 to-orange-500/5", border: "border-orange-500/25", iconBg: "bg-orange-500/15", iconColor: "text-orange-400", ok: true },
        ].map((k, i) => (
          <motion.div key={k.label}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.3 }}
            className={cn("relative overflow-hidden rounded-2xl border p-5 transition-all hover:scale-[1.02]", k.border)}
            style={{ background: "var(--bg-surface)" }}>
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 pointer-events-none", k.gradient)} />
            <div className="relative">
              <div className="flex items-start justify-between mb-4">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", k.iconBg)}>
                  <k.icon size={16} className={k.iconColor} />
                </div>
                <div className={cn("text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full",
                  k.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>
                  {k.ok ? "OK" : "⚠ REV"}
                </div>
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>{k.label}</p>
              <p className={cn("text-2xl font-black tracking-tight leading-none mb-1", k.iconColor)}>{k.value}</p>
              <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── BOTONES AGREGAR ────────────────────────────────────── */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Agregar elemento:</span>
        {(["techo", "muro", "piso"] as const).map(t => {
          const tc = TIPO_CONFIG[t];
          return (
            <button key={t} onClick={() => addElem(t)}
              className={cn("flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all hover:scale-[1.03]", tc.bg, tc.border, tc.color)}>
              <Plus size={9} /> {tc.label}
            </button>
          );
        })}
      </div>

      {/* ── ELEMENTOS ──────────────────────────────────────────── */}
      <div className="space-y-3">
        {calcs.map(el => {
          const tc = TIPO_CONFIG[el.tipo];
          return (
            <div key={el.id} className={cn("rounded-2xl overflow-hidden border transition-all", el.cumple ? "" : "border-red-500/30")}
              style={{ borderColor: el.cumple ? "var(--border-subtle)" : undefined, background: "var(--bg-surface)" }}>

              {/* Cabecera del elemento */}
              <button
                onClick={() => setExpanded(id => id === el.id ? null : el.id)}
                className="w-full flex items-center gap-4 px-5 py-4 text-left transition-colors group"
                style={{ background: "var(--bg-elevated)" }}
                onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-overlay, var(--bg-elevated))")}
                onMouseLeave={e => (e.currentTarget.style.background = "var(--bg-elevated)")}>
                <div className={cn("w-2 h-2 rounded-full flex-shrink-0", el.cumple ? "bg-emerald-500" : "bg-red-500 animate-pulse")} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black" style={{ color: "var(--text-primary)" }}>{el.nombre}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-full border", tc.bg, tc.border, tc.color)}>{tc.label}</span>
                    <span className="text-[9px]" style={{ color: "var(--text-muted)" }}>{el.area} m²</span>
                    <span className="text-[9px]" style={{ color: "var(--text-muted)" }}>{el.capas.length} capas</span>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  <div className="text-right">
                    <p className={cn("text-sm font-black", el.cumple ? "text-emerald-400" : "text-red-400")}>U = {el.U} W/m²K</p>
                    <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>Lím: {el.Ulim} W/m²K</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-orange-400">{el.q} W</p>
                    <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>pérdida</p>
                  </div>
                  {el.cumple ? <CheckCircle2 size={16} className="text-emerald-400" /> : <AlertTriangle size={16} className="text-red-400" />}
                  <ChevronDown size={14} className={cn("transition-transform", expanded === el.id && "rotate-180")} style={{ color: "var(--text-muted)" }} />
                </div>
              </button>

              {/* Panel expandido */}
              <AnimatePresence>
                {expanded === el.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                    style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    <div className="p-5">
                      {/* Controls */}
                      <div className="flex items-end gap-4 mb-5">
                        <div>
                          <label className="text-[9px] font-black uppercase tracking-widest block mb-1" style={{ color: "var(--text-muted)" }}>Área (m²)</label>
                          <input type="number" value={el.area} step={0.5}
                            onChange={e => setElems(p => p.map(x => x.id === el.id ? { ...x, area: +e.target.value } : x))}
                            className="rounded-xl px-3 py-2 text-sm font-bold outline-none w-24 transition-all"
                            style={inputStyle}
                            onFocus={e => e.target.style.borderColor = "#ef4444"}
                            onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                        </div>
                        <div className="ml-auto flex gap-2">
                          <button onClick={() => addCapa(el.id)}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase border transition-all hover:scale-[1.02] bg-red-500/10 border-red-500/20 text-red-400">
                            <Plus size={9} /> Agregar capa
                          </button>
                          <button onClick={() => setElems(p => p.filter(x => x.id !== el.id))}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase border transition-all hover:scale-[1.02] bg-red-500/10 border-red-500/20 text-red-400">
                            Eliminar elemento
                          </button>
                        </div>
                      </div>

                      {/* Tabla de capas */}
                      <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--border-subtle)" }}>
                        <table className="w-full">
                          <thead>
                            <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-subtle)" }}>
                              {["Capa", "Espesor (mm)", "λ (W/mK)", "R (m²K/W)", ""].map(h => (
                                <th key={h} className="px-3 py-2.5 text-left text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {/* Rsi */}
                            <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                              <td className="px-3 py-2 text-xs italic" style={{ color: "var(--text-muted)" }}>Rsi interior</td>
                              <td colSpan={2} />
                              <td className="px-3 py-2 text-xs font-bold" style={{ color: "var(--text-muted)" }}>{RSI[el.tipo]}</td>
                              <td />
                            </tr>
                            {el.capas.map((c, ci) => (
                              <tr key={ci} style={{ borderBottom: "1px solid var(--border-subtle)" }}
                                onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-subtle)")}
                                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                                <td className="px-3 py-2">
                                  <select value={c.mat}
                                    onChange={e => { const m = MATS.find(x => x.n === e.target.value); updCapa(el.id, ci, "mat", e.target.value); if (m) updCapa(el.id, ci, "lambda", m.l); }}
                                    className="rounded-lg px-2 py-1.5 text-xs font-bold outline-none w-48 transition-all"
                                    style={inputStyle}
                                    onFocus={e => e.target.style.borderColor = "#ef4444"}
                                    onBlur={e => e.target.style.borderColor = "var(--border-default)"}>
                                    {MATS.map(m => <option key={m.n} value={m.n}>{m.n}</option>)}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={c.e} step={5}
                                    onChange={e => updCapa(el.id, ci, "e", +e.target.value)}
                                    className="rounded-lg px-2 py-1.5 text-xs font-bold outline-none text-right w-20 transition-all"
                                    style={inputStyle}
                                    onFocus={e => e.target.style.borderColor = "#ef4444"}
                                    onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={c.lambda} step={0.001}
                                    onChange={e => updCapa(el.id, ci, "lambda", +e.target.value)}
                                    className="rounded-lg px-2 py-1.5 text-xs font-bold outline-none text-right w-20 transition-all"
                                    style={inputStyle}
                                    onFocus={e => e.target.style.borderColor = "#ef4444"}
                                    onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                                </td>
                                <td className="px-3 py-2 text-xs font-black text-red-400">
                                  {c.lambda > 0 ? ((c.e / 1000) / c.lambda).toFixed(3) : "—"}
                                </td>
                                <td className="px-3 py-2">
                                  <button onClick={() => delCapa(el.id, ci)}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-500/10 hover:text-red-400 transition-all"
                                    style={{ color: "var(--text-muted)" }}>✕</button>
                                </td>
                              </tr>
                            ))}
                            {/* Rse */}
                            <tr style={{ background: "var(--bg-elevated)", borderTop: "1px solid var(--border-subtle)" }}>
                              <td className="px-3 py-2 text-xs italic" style={{ color: "var(--text-muted)" }}>Rse exterior</td>
                              <td colSpan={2} />
                              <td className="px-3 py-2 text-xs font-bold" style={{ color: "var(--text-muted)" }}>{RSE}</td>
                              <td />
                            </tr>
                            {/* Total */}
                            <tr style={{ background: "rgba(239,68,68,0.04)", borderTop: "2px solid rgba(239,68,68,0.3)" }}>
                              <td className="px-3 py-2 text-[10px] font-black uppercase" style={{ color: "var(--text-primary)" }}>TOTAL</td>
                              <td colSpan={2} />
                              <td className="px-3 py-2 text-sm font-black text-red-400">R = {el.R} m²K/W</td>
                              <td />
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* ── PANEL NORMATIVA ────────────────────────────────────── */}
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-500/15 border border-red-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-red-400" />
          </div>
          <div>
            <p className="text-xs font-black text-red-300 mb-2 uppercase tracking-wider">Normativa Aplicada</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1">
              {[
                "OGUC Art. 4.1.10 — Aislación térmica obligatoria (DS N°47 actualizado)",
                "NCh 853:2007 — Acondicionamiento térmico de la envolvente",
                `RT 2024 — Zona ${zona}: Techo U≤${zi.techo}, Muro U≤${zi.muro}, Piso U≤${zi.piso} W/m²K`,
                "Resistencias superficiales según ISO 6946",
              ].map(txt => (
                <p key={txt} className="text-[11px] text-red-200/70 flex items-start gap-1.5">
                  <span className="text-red-400 mt-0.5 shrink-0">•</span>{txt}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Termica"
        normativa="OGUC Art. 4.1.10 / NCh 853 / RT 2024"
        proyecto={{ nombre: "Proyecto", mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificacion", superficie: 0 }}
        secciones={[
          { titulo: "1. Objetivo y Alcance", contenido: `Análisis térmico de envolvente edilicia. Verificación de transmitancias U según OGUC y RT 2024 para ${ZONAS[zona].nombre}.` },
          { titulo: "2. Normativa Aplicada", contenido: `OGUC Art. 4.1.10. NCh 853:2007. RT 2024 Zona ${zona}: Techo U≤${ZONAS[zona].techo}, Muro U≤${ZONAS[zona].muro}, Piso U≤${ZONAS[zona].piso} W/m²K.` },
          { titulo: "3. Análisis por Elemento", contenido: calcs.map(el => `${el.nombre} (${el.tipo}) | U=${el.U} W/m²K | Lím=${el.Ulim} | ${el.cumple ? "CUMPLE" : "NO CUMPLE"} | Pérdida=${el.q} W`).join("\n") },
          { titulo: "4. Pérdida Térmica Total", contenido: `Pérdida total: ${totalQ.toFixed(0)} W | ΔT diseño: ${tempInt - zi.tempExt}°C | Cumplimiento: ${allOk ? "TODOS OK" : `${errores} elementos no cumplen`}` },
          { titulo: "5. Conclusiones", contenido: allOk ? `La envolvente cumple con los requisitos de aislación térmica para Zona ${zona} según OGUC y RT 2024.` : "Se detectan elementos que no cumplen los límites de transmitancia. Se recomienda aumentar el espesor de aislación." },
        ]}
      />
    </div>
  );
}
