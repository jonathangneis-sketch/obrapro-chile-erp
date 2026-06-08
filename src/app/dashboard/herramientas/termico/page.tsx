"use client";

/**
 * ANÁLISIS TÉRMICO DE ENVOLVENTE — OGUC Art.4.1.10 / NCh 853 / RT 2024
 * Motor: calcU (resistencias superficiales ISO 6946) · tabla ZONAS A-H
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass: Zona A-H + Tipo (muro/techo/piso) + badge U_límite
 * — Acordeón por elemento: thead #0F172A, spreadsheet inputs espesor/lambda
 * — flashIds Set<string>: flash verde (#16A34A, 420ms) en U calculado al editar capas
 * — Badge U vs U_lim: ✓ verde cumple / ⚠ rojo excede
 * — Bottom RESUMEN: U calculado grande (hero metric) + Q total + Estado RT 2024
 */

import React, { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import {
  Thermometer, Download, Eye, Info, ChevronLeft,
  CheckCircle2, AlertTriangle, Plus, Layers, FileText,
  TrendingUp, ChevronDown, Trash2, Activity,
} from "lucide-react";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── OGUC Art.4.1.10 / NCh 853 / RT 2024 ─────────────────────────────────────
// PRESERVADO INTACTO: ZONAS, RSI, RSE, MATS y calcU son el motor normativo.

const ZONAS: Record<string, { techo: number; muro: number; piso: number; nombre: string; tempExt: number }> = {
  A: { techo: 0.84, muro: 2.10, piso: 3.60, nombre: "Zona A — Norte árido",             tempExt: 10 },
  B: { techo: 0.47, muro: 0.80, piso: 0.70, nombre: "Zona B — Atacama/Coquimbo",         tempExt: 8  },
  C: { techo: 0.47, muro: 0.80, piso: 0.87, nombre: "Zona C — Valparaíso/Metropolitana", tempExt: 5  },
  D: { techo: 0.38, muro: 0.60, piso: 0.64, nombre: "Zona D — O'Higgins/Maule",          tempExt: 2  },
  E: { techo: 0.25, muro: 0.40, piso: 0.50, nombre: "Zona E — Biobío/Araucanía",         tempExt: 0  },
  F: { techo: 0.20, muro: 0.35, piso: 0.43, nombre: "Zona F — Los Ríos/Los Lagos",       tempExt: -2 },
  G: { techo: 0.20, muro: 0.25, piso: 0.40, nombre: "Zona G — Aysén",                    tempExt: -5 },
  H: { techo: 0.20, muro: 0.25, piso: 0.37, nombre: "Zona H — Magallanes",               tempExt: -8 },
};

const RSI: { techo: number; muro: number; piso: number } = { techo: 0.10, muro: 0.13, piso: 0.17 };
const RSE = 0.04;

const MATS = [
  { n: "Hormigón armado",    l: 1.63  },
  { n: "Ladrillo cerámico",  l: 0.60  },
  { n: "Bloque hormigón",    l: 0.79  },
  { n: "Madera pino",        l: 0.14  },
  { n: "Lana mineral 50mm",  l: 0.040 },
  { n: "Poliestireno EPS",   l: 0.037 },
  { n: "Poliuretano PIR",    l: 0.028 },
  { n: "Yeso-cartón",        l: 0.25  },
  { n: "OSB 11mm",           l: 0.13  },
  { n: "Cámara aire 25mm",   l: 0.18  },
];

type TipoElem = "techo" | "muro" | "piso";
interface Capa { mat: string; e: number; lambda: number; }
interface Elem { id: string; nombre: string; tipo: TipoElem; area: number; capas: Capa[]; }

/** calcU: transmitancia total [W/m²K] — ISO 6946 + tabla RSI/RSE normativa */
function calcU(tipo: string, capas: Capa[]): number {
  const ri = RSI[tipo as keyof typeof RSI] ?? 0.13;
  const rc = capas.reduce((s, c) => s + (c.lambda > 0 ? (c.e / 1000) / c.lambda : 0), 0);
  return 1 / (ri + rc + RSE);
}

let _n = 1;
const gid = () => `te${_n++}`;

const DEFAULTS: Elem[] = [
  {
    id: gid(), nombre: "Muro exterior principal", tipo: "muro", area: 80,
    capas: [
      { mat: "Yeso-cartón",       e: 12,  lambda: 0.25  },
      { mat: "Lana mineral 50mm", e: 80,  lambda: 0.040 },
      { mat: "Bloque hormigón",   e: 140, lambda: 0.79  },
    ],
  },
  {
    id: gid(), nombre: "Techo habitado", tipo: "techo", area: 65,
    capas: [
      { mat: "Hormigón armado",   e: 120, lambda: 1.63  },
      { mat: "Lana mineral 50mm", e: 80,  lambda: 0.040 },
      { mat: "Yeso-cartón",       e: 12,  lambda: 0.25  },
    ],
  },
  {
    id: gid(), nombre: "Piso sobre terreno", tipo: "piso", area: 65,
    capas: [
      { mat: "Hormigón armado",   e: 100, lambda: 1.63  },
      { mat: "Poliestireno EPS",  e: 40,  lambda: 0.037 },
    ],
  },
];

// Color map por tipo de elemento
const TIPO_COLOR: Record<TipoElem, { accent: string; bg: string; border: string; label: string }> = {
  techo: { accent: "#EF4444", bg: "rgba(239,68,68,0.08)",  border: "rgba(239,68,68,0.20)",  label: "Techo" },
  muro:  { accent: "#F97316", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.20)", label: "Muro"  },
  piso:  { accent: "#EAB308", bg: "rgba(234,179,8,0.08)",  border: "rgba(234,179,8,0.20)",  label: "Piso"  },
};

// ── Estilos compartidos ───────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "#1E3A5F",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
};

function fmt(n: number) {
  return n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// ════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

export default function TermicoHerramientaPage() {
  const [previewOpen, setPreviewOpen] = useState(false);

  // ── Estado global ──────────────────────────────────────────────────────────
  const [zona,       setZona]       = useState<string>("C");
  const [tipoActivo, setTipoActivo] = useState<TipoElem>("muro");
  const [elems,      setElems]      = useState<Elem[]>(DEFAULTS);
  const [expanded,   setExpanded]   = useState<string | null>(DEFAULTS[0].id);
  const [flashIds,   setFlashIds]   = useState<Set<string>>(new Set());

  // ── Persistencia por proyecto activo ─────────────────────────────────────
  const { proyectoId } = useProyectoActivo();

  useEffect(() => {
    if (!proyectoId) return;
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_termico`);
      if (!raw) return;
      const s = JSON.parse(raw) as { elems?: Elem[]; zona?: string };
      if (Array.isArray(s.elems) && s.elems.length > 0) setElems(s.elems);
      if (s.zona) setZona(s.zona);
    } catch { /* ignore */ }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(`proyecto_${proyectoId}_termico`,
        JSON.stringify({ elems, zona, savedAt: Date.now() }));
    } catch { /* quota */ }
  }, [elems, zona, proyectoId]);

  const tempInt = 20; // °C interior diseño (fijo NCh 853)
  const zi      = ZONAS[zona];

  // U_límite de la zona para el tipo activo seleccionado en topbar
  const ulimActivo = zi[tipoActivo];

  // ── Cálculos (MOTOR INTACTO) ───────────────────────────────────────────────
  const calcs = useMemo(() => elems.map(el => {
    const U    = calcU(el.tipo, el.capas);
    const Ulim = zi[el.tipo];
    const R    = 1 / U;
    const q    = U * el.area * (tempInt - zi.tempExt);
    return { ...el, U, Ulim, R, cumple: U <= Ulim, q };
  }), [elems, zi]);

  const totalQ  = calcs.reduce((s, c) => s + c.q, 0);
  const allOk   = calcs.every(c => c.cumple);
  const errores = calcs.filter(c => !c.cumple).length;

  // El elemento expandido actualmente (para el hero U en el bottom-line)
  const activoCalc = calcs.find(c => c.id === expanded) ?? calcs[0];

  // ── Flash helper ──────────────────────────────────────────────────────────
  function triggerFlash(id: string) {
    setFlashIds(prev => new Set(prev).add(id));
    setTimeout(() => {
      setFlashIds(prev => { const n = new Set(prev); n.delete(id); return n; });
    }, 420);
  }

  // ── Acciones (INTACTO) ────────────────────────────────────────────────────
  const addElem = () => {
    const id = gid();
    const labels: Record<TipoElem, string> = { techo: "Techo nuevo", muro: "Muro nuevo", piso: "Piso nuevo" };
    setElems(p => [...p, {
      id, nombre: labels[tipoActivo], tipo: tipoActivo, area: 20,
      capas: [{ mat: "Lana mineral 50mm", e: 80, lambda: 0.040 }],
    }]);
    setExpanded(id);
  };

  const addElemTipo = (tipo: TipoElem) => {
    const id = gid();
    const labels: Record<TipoElem, string> = { techo: "Techo nuevo", muro: "Muro nuevo", piso: "Piso nuevo" };
    setElems(p => [...p, {
      id, nombre: labels[tipo], tipo, area: 20,
      capas: [{ mat: "Lana mineral 50mm", e: 80, lambda: 0.040 }],
    }]);
    setExpanded(id);
  };

  const addCapa = (elId: string) =>
    setElems(p => p.map(e => e.id !== elId ? e : {
      ...e, capas: [...e.capas, { mat: "Lana mineral 50mm", e: 50, lambda: 0.040 }],
    }));

  const updCapa = (elId: string, ci: number, f: keyof Capa, v: string | number) => {
    setElems(p => p.map(e => e.id !== elId ? e : {
      ...e, capas: e.capas.map((c, i) => i !== ci ? c : { ...c, [f]: f === "mat" ? v : +v }),
    }));
    triggerFlash(elId);
  };

  const updArea = (elId: string, area: number) => {
    setElems(p => p.map(e => e.id !== elId ? e : { ...e, area }));
    triggerFlash(elId);
  };

  const delCapa = (elId: string, ci: number) =>
    setElems(p => p.map(e => e.id !== elId ? e : { ...e, capas: e.capas.filter((_, i) => i !== ci) }));

  const delElem = (elId: string) => {
    setElems(p => p.filter(e => e.id !== elId));
    if (expanded === elId) setExpanded(null);
  };

  // ── Exportar Word (INTACTO) ───────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre: "Proyecto", ubicacion: "Sin especificar",
          propietario: "Propietario", proyectista: "Profesional Responsable",
          fecha, revision: "0", destinoEdificacion: "Edificación",
        },
        especialidad: "termico",
        normativaAplicable: ["OGUC Art. 4.1.10", "NCh 853", "RT 2024"],
        descripcionProyecto:
          `Análisis térmico de envolvente — ${zi.nombre}. ` +
          `Temperatura exterior diseño: ${zi.tempExt}°C, interior: ${tempInt}°C. ` +
          `Elementos analizados: ${elems.length}. Pérdida total: ${totalQ.toFixed(0)} W.`,
        parametrosDiseno: {
          "Zona climática":              zona,
          "Descripción zona":            zi.nombre,
          "Temperatura exterior diseño": `${zi.tempExt}°C`,
          "Temperatura interior diseño": `${tempInt}°C`,
          "U_lim techo":                 `${zi.techo} W/(m²K)`,
          "U_lim muro":                  `${zi.muro} W/(m²K)`,
          "U_lim piso":                  `${zi.piso} W/(m²K)`,
        },
        resultadosCalculo: [
          { descripcion: "Pérdida térmica total", valor: totalQ.toFixed(0), unidad: "W", limiteNormativo: "—", normativa: "NCh 853", cumple: allOk },
          ...calcs.map(c => ({
            descripcion: `${c.nombre} (${c.tipo}) — ${c.area} m²`,
            valor: `U=${c.U.toFixed(3)}`, unidad: "W/(m²K)",
            limiteNormativo: `≤ ${c.Ulim.toFixed(3)}`,
            normativa: "OGUC Art. 4.1.10", cumple: c.cumple,
          })),
        ],
        conclusiones: allOk
          ? `Todos los elementos cumplen transmitancia U máxima — ${zi.nombre}. Pérdida total: ${totalQ.toFixed(0)} W.`
          : `OBSERVACIÓN: ${errores} elemento(s) no cumplen límite U para ${zi.nombre}. Mejorar aislamiento antes de presentar a DOM.`,
      },
      `MemoriaCalculo_Termico_${fecha.replace(/\//g, "-")}`
    );
  }, [zi, zona, elems, calcs, totalQ, allOk, errores]);

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen pb-40" style={{ background: "#F4F6F9", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ══ TOPBAR — sticky Blueprint Glass ══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-3"
        style={{
          height: "52px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "#1E3A5F" }}>
            <ChevronLeft size={11} /> Herramientas
          </Link>
          <span style={{ color: "#CBD5E1", fontSize: "9px" }}>/</span>
          <div className="flex items-center gap-1.5">
            <Thermometer size={11} style={{ color: "#EF4444" }} />
            <span className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>Térmico</span>
            <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{ background: "rgba(239,68,68,0.10)", color: "#B91C1C" }}>
              OGUC · NCh 853
            </span>
          </div>
        </div>

        {/* ── ZONA A-H ── */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-[8px] font-black uppercase tracking-widest hidden md:block" style={{ color: "#94A3B8" }}>Zona:</span>
          <div className="flex gap-0.5 p-0.5 rounded-lg" style={{ background: "#F1F5F9", border: "1px solid #E2E8F0" }}>
            {Object.keys(ZONAS).map(k => (
              <button key={k} onClick={() => setZona(k)} title={ZONAS[k].nombre}
                className="w-6 h-6 rounded-md text-[9px] font-black transition-all"
                style={{
                  background: zona === k ? "#EF4444" : "transparent",
                  color: zona === k ? "#fff" : "#64748B",
                  boxShadow: zona === k ? "0 1px 4px rgba(239,68,68,0.3)" : "none",
                }}>
                {k}
              </button>
            ))}
          </div>
        </div>

        {/* ── TIPO muro/techo/piso ── */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-[8px] font-black uppercase tracking-widest hidden md:block" style={{ color: "#94A3B8" }}>Tipo:</span>
          <div className="flex gap-0.5 p-0.5 rounded-lg" style={{ background: "#F1F5F9", border: "1px solid #E2E8F0" }}>
            {(["muro", "techo", "piso"] as const).map(t => {
              const tc = TIPO_COLOR[t];
              const active = tipoActivo === t;
              return (
                <button key={t} onClick={() => setTipoActivo(t)}
                  className="px-2.5 h-6 rounded-md text-[9px] font-black transition-all capitalize"
                  style={{
                    background: active ? tc.accent : "transparent",
                    color: active ? "#fff" : "#64748B",
                    boxShadow: active ? `0 1px 4px ${tc.accent}55` : "none",
                  }}>
                  {tc.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── BADGE U_límite ── */}
        <div className="flex items-center gap-2 flex-shrink-0 px-3 py-1 rounded-lg"
          style={{ background: "rgba(45,107,228,0.08)", border: "1px solid rgba(45,107,228,0.20)" }}>
          <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#2D6BE4" }}>
            Zona {zona} · U_lím {TIPO_COLOR[tipoActivo].label}:
          </span>
          <span className="text-[11px] font-black" style={{ color: "#1E3A5F", fontFamily: MONO }}>
            {ulimActivo.toFixed(2)} W/m²K
          </span>
        </div>

        {/* ΔT inline */}
        <span className="text-[9px] font-bold flex-shrink-0 hidden lg:block" style={{ color: "#94A3B8" }}>
          ΔT <b style={{ color: "#1E3A5F", fontFamily: MONO }}>{tempInt - zi.tempExt}°C</b>
          <span style={{ color: "#CBD5E1" }}> · </span>Te <b style={{ fontFamily: MONO }}>{zi.tempExt}°C</b>
        </span>

        {/* Acciones */}
        <div className="flex items-center gap-1.5 flex-shrink-0 ml-auto">
          <button onClick={() => setPreviewOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
            style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#64748B" }}>
            <Eye size={10} /> <span className="hidden sm:inline">Preview</span>
          </button>
          <button onClick={exportarWord}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}>
            <FileText size={10} /> Word
          </button>
          <button
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#1E3A5F", color: "#fff" }}>
            <Download size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ═══════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {([
            {
              label: "Elementos",
              value: String(elems.length),
              sub: `${calcs.filter(c => c.cumple).length}/${elems.length} cumplen OGUC`,
              icon: Layers,
              accent: "#2D6BE4",
              ok: true,
            },
            {
              label: "Pérdida Total",
              value: `${fmt(totalQ)} W`,
              sub: `ΔT=${tempInt - zi.tempExt}°C · Ti=${tempInt}°C Te=${zi.tempExt}°C`,
              icon: Thermometer,
              accent: "#EF4444",
              ok: true,
            },
            {
              label: "Cumplimiento RT 2024",
              value: allOk ? "✓ Cumple" : `✗ ${errores} rev.`,
              sub: allOk ? `Zona ${zona} — todos OK` : `${errores} elemento(s) exceden U_lim`,
              icon: allOk ? CheckCircle2 : AlertTriangle,
              accent: allOk ? "#16A34A" : "#DC2626",
              ok: allOk,
            },
            {
              label: `Zona ${zona}`,
              value: `Te = ${zi.tempExt}°C`,
              sub: zi.nombre.split("—")[1]?.trim() ?? zi.nombre,
              icon: Activity,
              accent: "#F97316",
              ok: true,
            },
          ] as const).map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "#fff", borderColor: "#E2E8F0", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                  style={{
                    background: k.ok ? "rgba(22,163,74,0.10)" : "rgba(220,38,38,0.10)",
                    color: k.ok ? "#16A34A" : "#DC2626",
                  }}>
                  {k.ok ? "OK" : "REV"}
                </span>
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "#94A3B8" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ BANNER ZONA — U_lim por tipo ════════════════════════════════════ */}
        <div className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1"
          style={{ background: "#FFF5F5", borderColor: "#FECACA" }}>
          <div className="flex items-center gap-2">
            <Thermometer size={11} style={{ color: "#EF4444" }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#B91C1C" }}>
              {zi.nombre}
            </span>
          </div>
          {([
            { k: "U_lim Techo",  v: `≤ ${zi.techo} W/m²K`, ok: calcs.filter(c => c.tipo === "techo").every(c => c.cumple) },
            { k: "U_lim Muro",   v: `≤ ${zi.muro} W/m²K`,  ok: calcs.filter(c => c.tipo === "muro").every(c => c.cumple)  },
            { k: "U_lim Piso",   v: `≤ ${zi.piso} W/m²K`,  ok: calcs.filter(c => c.tipo === "piso").every(c => c.cumple)  },
            { k: "T.ext diseño", v: `${zi.tempExt}°C`,      ok: true },
            { k: "ΔT diseño",    v: `${tempInt - zi.tempExt}°C`, ok: true },
          ] as const).map(({ k, v, ok }) => (
            <div key={k}>
              <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>{k} </span>
              <span className="text-[10px] font-black" style={{ color: ok ? "#16A34A" : "#DC2626", fontFamily: MONO }}>{v}</span>
            </div>
          ))}
        </div>

        {/* ══ BOTONES AGREGAR ══════════════════════════════════════════════════ */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>Nuevo elemento:</span>
          {(["techo", "muro", "piso"] as const).map(t => {
            const tc = TIPO_COLOR[t];
            return (
              <button key={t} onClick={() => addElemTipo(t)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-all hover:scale-105"
                style={{ background: tc.bg, borderColor: tc.border, color: tc.accent }}>
                <Plus size={8} /> {tc.label}
              </button>
            );
          })}
          <button onClick={addElem}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all hover:scale-105"
            style={{ background: TIPO_COLOR[tipoActivo].bg, border: `1px solid ${TIPO_COLOR[tipoActivo].border}`, color: TIPO_COLOR[tipoActivo].accent }}>
            <Plus size={8} /> + {TIPO_COLOR[tipoActivo].label} (activo)
          </button>
        </div>

        {/* ══ ELEMENTOS — acordeón técnico ════════════════════════════════════ */}
        <div className="space-y-2">
          {calcs.map(el => {
            const tc      = TIPO_COLOR[el.tipo];
            const isOpen  = expanded === el.id;
            const isFlash = flashIds.has(el.id);
            const Uval    = el.U;
            const Ulimval = el.Ulim;

            return (
              <div key={el.id} className="rounded-xl overflow-hidden"
                style={{
                  background: "#fff",
                  border: `1px solid ${el.cumple ? "#E2E8F0" : "#FECACA"}`,
                  borderLeft: `3px solid ${tc.accent}`,
                }}>

                {/* ── Cabecera del elemento ── */}
                <button
                  onClick={() => setExpanded(id => id === el.id ? null : el.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
                  style={{ background: isOpen ? "#FAFBFC" : "#fff" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "#F8FAFC")}
                  onMouseLeave={e => (e.currentTarget.style.background = isOpen ? "#FAFBFC" : "#fff")}>

                  {/* Status dot */}
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${el.cumple ? "" : "animate-pulse"}`}
                    style={{ background: el.cumple ? "#16A34A" : "#DC2626" }} />

                  {/* Nombre + tipo */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-black truncate" style={{ color: "#1E3A5F" }}>{el.nombre}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full border"
                        style={{ background: tc.bg, borderColor: tc.border, color: tc.accent }}>
                        {tc.label}
                      </span>
                      <span className="text-[9px]" style={{ color: "#94A3B8" }}>
                        {el.area} m² · {el.capas.length} capa{el.capas.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  {/* U calculado — FLASH verde al editar */}
                  <div className="text-right flex-shrink-0 w-36">
                    <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>U calculada</p>
                    <p style={{
                      fontFamily: MONO, fontSize: "13px", fontWeight: 900,
                      color: isFlash ? "#16A34A" : el.cumple ? "#16A34A" : "#DC2626",
                      transition: "color 350ms ease",
                    }}>
                      {Uval.toFixed(3)} <span style={{ fontSize: "8px", fontWeight: 700, opacity: 0.6 }}>W/m²K</span>
                    </p>
                    <p className="text-[8px]" style={{ color: "#94A3B8" }}>lím: {Ulimval.toFixed(3)} W/m²K</p>
                  </div>

                  {/* Pérdida q */}
                  <div className="text-right flex-shrink-0 w-24">
                    <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>Pérdida</p>
                    <p style={{
                      fontFamily: MONO, fontSize: "13px", fontWeight: 900,
                      color: isFlash ? "#16A34A" : "#F97316",
                      transition: "color 350ms ease",
                    }}>
                      {fmt(el.q)} <span style={{ fontSize: "8px", fontWeight: 700, opacity: 0.6 }}>W</span>
                    </p>
                  </div>

                  {/* Badge cumple / excede */}
                  <div className="flex-shrink-0">
                    {el.cumple ? (
                      <span className="flex items-center gap-1 text-[8px] font-black px-2 py-1 rounded-lg"
                        style={{ background: "#DCFCE7", color: "#16A34A" }}>
                        <CheckCircle2 size={9} /> Cumple
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[8px] font-black px-2 py-1 rounded-lg"
                        style={{ background: "#FEE2E2", color: "#DC2626" }}>
                        <AlertTriangle size={9} /> ⚠ Supera U_lím
                      </span>
                    )}
                  </div>

                  <ChevronDown size={13} style={{
                    color: "#94A3B8",
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 200ms",
                    flexShrink: 0,
                  }} />
                </button>

                {/* ── Panel expandido — tabla de capas ── */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                      style={{ borderTop: "1px solid #F1F5F9" }}>

                      <div className="p-4">
                        {/* Controles de cabecera */}
                        <div className="flex items-center gap-4 mb-3 flex-wrap">
                          <div className="flex items-center gap-2">
                            <label className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>Nombre</label>
                            <input value={el.nombre}
                              onChange={e => setElems(p => p.map(x => x.id === el.id ? { ...x, nombre: e.target.value } : x))}
                              style={{ ...cellInput, width: "180px", textAlign: "left", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px" }}
                              onFocus={e => (e.target.style.borderColor = tc.accent)}
                              onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>Área</label>
                            <input type="number" value={el.area} step={0.5}
                              onChange={e => updArea(el.id, +e.target.value)}
                              style={{ ...cellInput, width: "60px", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px" }}
                              onFocus={e => (e.target.style.borderColor = tc.accent)}
                              onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
                            <span className="text-[9px]" style={{ color: "#94A3B8" }}>m²</span>
                          </div>
                          <div className="ml-auto flex items-center gap-2">
                            <button onClick={() => addCapa(el.id)}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all hover:scale-105"
                              style={{ background: tc.bg, border: `1px solid ${tc.border}`, color: tc.accent }}>
                              <Plus size={8} /> Capa
                            </button>
                            <button onClick={() => delElem(el.id)}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all hover:scale-105"
                              style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}>
                              <Trash2 size={8} /> Eliminar
                            </button>
                          </div>
                        </div>

                        {/* ── Tabla de capas ── */}
                        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                          <table className="w-full border-collapse">
                            <thead>
                              <tr style={{ background: "#0F172A" }}>
                                {[
                                  { h: "Material / Capa",   w: "auto", a: "left"   },
                                  { h: "e (mm)",            w: "80px", a: "right"  },
                                  { h: "λ (W/mK)",          w: "84px", a: "right"  },
                                  { h: "R capa (m²K/W)",    w: "100px", a: "right"  },
                                  { h: "",                  w: "32px", a: "center" },
                                ].map(({ h, w, a }) => (
                                  <th key={h || "del"} style={{
                                    width: w === "auto" ? undefined : w,
                                    minWidth: w === "auto" ? "180px" : w,
                                    padding: "5px 8px",
                                    textAlign: a as React.CSSProperties["textAlign"],
                                    fontSize: "7.5px", fontWeight: 900,
                                    letterSpacing: "0.10em", textTransform: "uppercase",
                                    color: "#64748B",
                                    borderRight: "1px solid rgba(255,255,255,0.04)",
                                  }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>

                              {/* Rsi fijo */}
                              <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #F1F5F9" }}>
                                <td style={{ padding: "4px 8px" }}>
                                  <span style={{ fontSize: "9px", fontStyle: "italic", color: "#94A3B8" }}>
                                    Rsi — resistencia sup. interior (ISO 6946)
                                  </span>
                                </td>
                                <td /><td />
                                <td style={{ padding: "4px 8px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "10px", color: "#94A3B8" }}>{RSI[el.tipo]}</span>
                                </td>
                                <td />
                              </tr>

                              {/* Capas constructivas */}
                              {el.capas.map((c, ci) => {
                                const Rc = c.lambda > 0 ? (c.e / 1000) / c.lambda : 0;
                                return (
                                  <tr key={ci}
                                    style={{ borderBottom: "1px solid #F1F5F9", background: ci % 2 === 0 ? "#FAFBFC" : "#FFFFFF" }}
                                    onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                                    onMouseLeave={e => (e.currentTarget.style.background = ci % 2 === 0 ? "#FAFBFC" : "#FFFFFF")}>

                                    {/* Material */}
                                    <td style={{ padding: "3px 6px" }}>
                                      <select value={c.mat}
                                        onChange={e => {
                                          const m = MATS.find(x => x.n === e.target.value);
                                          if (m) {
                                            setElems(p => p.map(elem => elem.id !== el.id ? elem : {
                                              ...elem,
                                              capas: elem.capas.map((cap, i) => i !== ci
                                                ? cap
                                                : { ...cap, mat: e.target.value, lambda: m.l }),
                                            }));
                                            triggerFlash(el.id);
                                          } else {
                                            updCapa(el.id, ci, "mat", e.target.value);
                                          }
                                        }}
                                        style={{
                                          background: "#F8FAFC", border: "1px solid #E2E8F0",
                                          borderRadius: "6px", padding: "2px 6px",
                                          fontSize: "10px", color: "#1E3A5F", width: "100%",
                                          transition: "border-color 120ms",
                                        }}
                                        onFocus={e => (e.target.style.borderColor = tc.accent)}
                                        onBlur={e  => (e.target.style.borderColor = "#E2E8F0")}>
                                        {MATS.map(m => (
                                          <option key={m.n} value={m.n}>{m.n} (λ={m.l})</option>
                                        ))}
                                      </select>
                                    </td>

                                    {/* Espesor — spreadsheet input */}
                                    <td style={{ padding: "3px 6px" }}>
                                      <input type="number" value={c.e} step={5}
                                        onChange={e => updCapa(el.id, ci, "e", +e.target.value)}
                                        style={{ ...cellInput, width: "70px" }}
                                        onFocus={e => (e.target.style.borderBottomColor = tc.accent)}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                                    </td>

                                    {/* Lambda — spreadsheet input */}
                                    <td style={{ padding: "3px 6px" }}>
                                      <input type="number" value={c.lambda} step={0.001}
                                        onChange={e => updCapa(el.id, ci, "lambda", +e.target.value)}
                                        style={{ ...cellInput, width: "70px" }}
                                        onFocus={e => (e.target.style.borderBottomColor = tc.accent)}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                                    </td>

                                    {/* R capa calculado */}
                                    <td style={{ padding: "3px 8px", textAlign: "right" }}>
                                      <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: tc.accent }}>
                                        {Rc.toFixed(3)}
                                      </span>
                                    </td>

                                    {/* Eliminar capa */}
                                    <td style={{ padding: "3px 4px", textAlign: "center" }}>
                                      <button onClick={() => delCapa(el.id, ci)}
                                        style={{ color: "#CBD5E1", display: "flex", margin: "0 auto" }}
                                        onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                        onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                                        <Trash2 size={9} />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}

                              {/* Rse fijo */}
                              <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #F1F5F9" }}>
                                <td style={{ padding: "4px 8px" }}>
                                  <span style={{ fontSize: "9px", fontStyle: "italic", color: "#94A3B8" }}>
                                    Rse — resistencia sup. exterior (ISO 6946)
                                  </span>
                                </td>
                                <td /><td />
                                <td style={{ padding: "4px 8px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "10px", color: "#94A3B8" }}>{RSE}</span>
                                </td>
                                <td />
                              </tr>

                              {/* Fila total */}
                              <tr style={{ background: "#0F172A", borderTop: `2px solid ${tc.accent}` }}>
                                <td style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase", color: tc.accent }}>
                                  TOTAL — U = 1 / (Rsi + ΣR + Rse)
                                </td>
                                <td /><td />
                                <td style={{ padding: "5px 8px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: tc.accent }}>
                                    R = {el.R.toFixed(3)} m²K/W
                                  </span>
                                </td>
                                <td style={{ padding: "5px 8px", textAlign: "center" }}>
                                  <span style={{
                                    fontFamily: MONO, fontSize: "10px", fontWeight: 900,
                                    color: isFlash ? "#16A34A" : el.cumple ? "#16A34A" : "#DC2626",
                                    transition: "color 350ms ease",
                                  }}>
                                    U={Uval.toFixed(3)}
                                  </span>
                                </td>
                              </tr>

                            </tbody>
                          </table>
                        </div>

                        {/* Barra visual U vs U_lim */}
                        <div className="mt-2">
                          <div className="flex justify-between text-[8px] font-bold mb-1" style={{ color: "#94A3B8" }}>
                            <span>
                              U calculada:&nbsp;
                              <b style={{ color: el.cumple ? "#16A34A" : "#DC2626", fontFamily: MONO }}>
                                {Uval.toFixed(3)} W/m²K
                              </b>
                            </span>
                            <span>U límite: <b style={{ fontFamily: MONO }}>{Ulimval.toFixed(3)} W/m²K</b></span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#E2E8F0" }}>
                            <div className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.min((Uval / Ulimval) * 100, 100)}%`,
                                background: el.cumple ? "#16A34A" : "#DC2626",
                              }} />
                          </div>
                          {!el.cumple && (
                            <p className="text-[8px] font-black mt-1" style={{ color: "#DC2626" }}>
                              ⚠ U={Uval.toFixed(3)} excede U_lím={Ulimval.toFixed(3)} · Aumente espesor (lana mineral, EPS o PIR) antes de presentar a DOM.
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}

          {elems.length === 0 && (
            <div className="rounded-xl border py-12 text-center" style={{ background: "#fff", borderColor: "#E2E8F0" }}>
              <Layers size={24} style={{ color: "#E2E8F0", margin: "0 auto 8px" }} />
              <p className="text-[11px] font-bold" style={{ color: "#94A3B8" }}>
                Sin elementos. Usa los botones de arriba para agregar Techo, Muro o Piso.
              </p>
            </div>
          )}
        </div>

        {/* ══ NOTA NORMATIVA ═══════════════════════════════════════════════════ */}
        <div className="rounded-xl border px-5 py-4" style={{ background: "#FFF5F5", borderColor: "#FECACA" }}>
          <div className="flex items-start gap-3">
            <Info size={13} style={{ color: "#EF4444", flexShrink: 0, marginTop: 1 }} />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider mb-2" style={{ color: "#B91C1C" }}>
                OGUC Art.4.1.10 / NCh 853 / RT 2024 — Criterios normativos aplicados
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                {[
                  `Zona ${zona}: Techo U≤${zi.techo} · Muro U≤${zi.muro} · Piso U≤${zi.piso} W/m²K`,
                  "U = 1 / (Rsi + ΣR_capas + Rse) — ISO 6946",
                  `Rsi: Techo=${RSI.techo} · Muro=${RSI.muro} · Piso=${RSI.piso} m²K/W`,
                  `Rse = ${RSE} m²K/W (exterior) — ISO 6946`,
                  "q = U × A × ΔT — pérdida por transmisión [W]",
                  "Error típico Excel: confundir λ=0.040 (lana) vs 0.40 (cerámica) → U 10× error",
                ].map(txt => (
                  <p key={txt} className="text-[9px] font-medium flex items-start gap-1.5" style={{ color: "#991B1B" }}>
                    <span className="flex-shrink-0 mt-0.5">•</span>{txt}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            RESUMEN TÉRMICO — Bottom-Line Autoritario
            Hero: U calculado del elemento activo (o peor caso si ninguno abierto)
            + Q total pérdida + Estado ✓/✗ RT 2024
        ══════════════════════════════════════════════════════════════════════ */}
        {activoCalc && (() => {
          // El elemento "activo" para el hero U es el expandido (si existe) o el peor caso
          const heroElem   = calcs.find(c => c.id === expanded) ?? calcs.reduce((w, c) => c.U > w.U ? c : w, calcs[0]);
          const heroFlash  = flashIds.has(heroElem.id);
          const heroCumple = heroElem.cumple;

          return (
            <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#1E3A5F" }}>

              {/* Barra de título */}
              <div className="flex items-center justify-between px-5 py-3" style={{ background: "#0F172A" }}>
                <div className="flex items-center gap-2">
                  <TrendingUp size={13} style={{ color: "#EF4444" }} />
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#64748B" }}>
                    Resumen Térmico · OGUC / NCh 853 / RT 2024
                  </span>
                </div>
                <span className="text-[9px] font-bold" style={{ color: "#475569" }}>
                  Zona {zona} · {zi.nombre.split("—")[0].trim()} · ΔT={tempInt - zi.tempExt}°C
                </span>
              </div>

              {/* Tabla oscura de datos */}
              <table className="w-full" style={{ background: "#1A2540" }}>
                <tbody>
                  {[
                    {
                      label: "Elemento analizado",
                      val: `${heroElem.nombre} (${TIPO_COLOR[heroElem.tipo].label})`,
                      sub: `${heroElem.area} m² · ${heroElem.capas.length} capas`,
                      color: "#E2E8F0",
                    },
                    {
                      label: "U_límite normativo",
                      val: `≤ ${heroElem.Ulim.toFixed(3)} W/m²K`,
                      sub: `OGUC Art.4.1.10 · ${zi.nombre}`,
                      color: "#94A3B8",
                    },
                    {
                      label: "Pérdida elemento activo",
                      val: `${fmt(heroElem.q)} W`,
                      sub: `q = U × A × ΔT = ${heroElem.U.toFixed(3)} × ${heroElem.area} × ${tempInt - zi.tempExt}`,
                      color: "#F97316",
                    },
                    {
                      label: "Elementos totales",
                      val: `${elems.length} · ${calcs.filter(c => c.cumple).length} cumplen · ${errores} exceden`,
                      sub: `Pérdida total: ${fmt(totalQ)} W`,
                      color: errores > 0 ? "#FCA5A5" : "#94A3B8",
                    },
                  ].map(({ label, val, sub, color }) => (
                    <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                      <td style={{ padding: "6px 20px", fontSize: "10px", color: "#94A3B8", fontWeight: 400 }}>{label}</td>
                      <td style={{ padding: "6px 20px", textAlign: "right", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color }}>{val}</td>
                      <td style={{ padding: "6px 16px", fontSize: "9px", color: "#475569" }}>{sub}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* ── BOTTOM-LINE HERO ── */}
              <div
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-5"
                style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>

                {/* Izquierda: descripción */}
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                    ANÁLISIS TÉRMICO DE ENVOLVENTE
                  </p>
                  <p className="text-[9px] font-semibold" style={{ color: "#374151" }}>
                    {heroElem.nombre} · Zona {zona} · OGUC Art.4.1.10
                  </p>
                </div>

                {/* Centro: Q total + elementos */}
                <div className="flex items-center gap-6">
                  <div className="text-center">
                    <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                      Q Total Envolvente
                    </p>
                    <p style={{
                      fontFamily: MONO,
                      fontSize: "clamp(14px, 1.6vw, 18px)",
                      fontWeight: 900,
                      color: "#F97316",
                      textShadow: "0 0 16px rgba(249,115,22,0.25)",
                    }}>
                      {fmt(totalQ)} W
                    </p>
                  </div>
                  <div style={{ width: "1px", height: "40px", background: "#2D3A5A" }} />
                  <div className="text-center">
                    <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                      Estado RT 2024
                    </p>
                    <p style={{
                      fontFamily: MONO,
                      fontSize: "clamp(14px, 1.6vw, 18px)",
                      fontWeight: 900,
                      color: allOk ? "#16A34A" : "#DC2626",
                      textShadow: `0 0 16px ${allOk ? "rgba(22,163,74,0.25)" : "rgba(220,38,38,0.25)"}`,
                    }}>
                      {allOk ? `✓ Cumple` : `✗ ${errores} rev.`}
                    </p>
                  </div>
                </div>

                {/* Derecha: U calculado HERO — grande, flash, verde/rojo */}
                <div className="text-right">
                  <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                    U CALCULADO
                  </p>
                  <p style={{
                    fontFamily: MONO,
                    fontSize: "clamp(20px, 2.5vw, 28px)",
                    fontWeight: 900,
                    letterSpacing: "-0.01em",
                    color: heroFlash ? "#16A34A" : heroCumple ? "#16A34A" : "#DC2626",
                    transition: "color 350ms ease",
                    textShadow: `0 0 20px ${heroCumple ? "rgba(22,163,74,0.30)" : "rgba(220,38,38,0.30)"}`,
                  }}>
                    {heroElem.U.toFixed(3)} W/m²K
                  </p>
                  <p className="text-[9px] mt-1 font-black" style={{
                    color: heroCumple ? "#16A34A" : "#DC2626",
                    fontFamily: MONO,
                  }}>
                    {heroCumple ? `✓ Cumple RT 2024` : `✗ No Cumple RT 2024`}
                  </p>
                  <p className="text-[8px] mt-0.5" style={{ color: "#475569", fontFamily: MONO }}>
                    lím {heroElem.Ulim.toFixed(3)} W/m²K · {TIPO_COLOR[heroElem.tipo].label} Zona {zona}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

      </div>{/* fin px-4 */}

      {/* ══ MEMORIA PREVIEW ════════════════════════════════════════════════════ */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Térmica"
        normativa="OGUC Art. 4.1.10 / NCh 853 / RT 2024"
        proyecto={{
          nombre: "Proyecto", mandante: "Propietario",
          direccion: "Sin especificar", region: "Metropolitana",
          tipo: "Edificación", superficie: 0,
        }}
        secciones={[
          {
            titulo: "1. Objetivo y Alcance",
            contenido: `Análisis térmico de envolvente edilicia. Verificación de transmitancias U máximas según OGUC Art.4.1.10 y RT 2024 para ${ZONAS[zona].nombre}.`,
          },
          {
            titulo: "2. Normativa Aplicada",
            contenido:
              `OGUC Art. 4.1.10. NCh 853:2007. RT 2024.\n` +
              `Zona ${zona}: Techo U≤${ZONAS[zona].techo}, Muro U≤${ZONAS[zona].muro}, Piso U≤${ZONAS[zona].piso} W/m²K.\n` +
              `Resistencias superficiales ISO 6946: Rsi techo=${RSI.techo}, muro=${RSI.muro}, piso=${RSI.piso} · Rse=${RSE} m²K/W.`,
          },
          {
            titulo: "3. Análisis por Elemento",
            contenido: calcs.map(el =>
              `${el.nombre} (${el.tipo}) | A=${el.area}m² | ` +
              `U=${el.U.toFixed(3)} W/m²K | Lím=${el.Ulim.toFixed(3)} | ` +
              `${el.cumple ? "✓ CUMPLE" : "✗ NO CUMPLE"} | q=${fmt(el.q)} W`
            ).join("\n"),
          },
          {
            titulo: "4. Pérdida Térmica Total",
            contenido:
              `Pérdida total: ${fmt(totalQ)} W\n` +
              `ΔT diseño: ${tempInt - zi.tempExt}°C | Zona ${zona}\n` +
              `Cumplimiento: ${allOk ? "TODOS OK" : `${errores} elemento(s) no cumplen`}`,
          },
          {
            titulo: "5. Conclusiones",
            contenido: allOk
              ? `La envolvente cumple con todos los requisitos de aislación térmica para ${ZONAS[zona].nombre} según OGUC Art.4.1.10 y RT 2024. Pérdida térmica total de la envolvente: ${fmt(totalQ)} W.`
              : `OBSERVACIÓN: ${errores} elemento(s) superan los límites de transmitancia U para ${ZONAS[zona].nombre}. Se requiere aumentar el espesor o densidad de la aislación antes de presentar a la Dirección de Obras Municipales.`,
          },
        ]}
      />
    </div>
  );
}
