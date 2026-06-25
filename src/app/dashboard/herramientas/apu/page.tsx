"use client";

/**
 * APU DETALLADO — Análisis de Precios Unitarios
 * NCh 1156 (Estructuración presupuesto) / NCh 353 (Leyes Sociales 20%)
 * Motor: APUEngine.calcularAPUDetallado() — PRESERVADO INTACTO
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass h:52px
 * — Tabs MAT / MO+LS / HERR por partida (Blueprint #2D6BE4 activo)
 * — Spreadsheet inputs: transparente, borderBottom foco #2D6BE4, JetBrains Mono
 * — Flash-on-change Set<string>: rendimiento/sueldo → costo MO + PU total flash #16A34A
 * — Fila error #FFF8F8 si rendimiento ≤ 0 (división por cero)
 * — Bottom RESUMEN: barras % MAT/MO/HERR + PU Total clamp(24px,3vw,32px) #16A34A
 */

import React, {
  useState, useMemo, startTransition, useEffect, useCallback,
} from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Calculator,
  BookOpen, ChevronDown, ChevronUp, Activity, TrendingUp,
  AlertTriangle, CheckCircle2, Wrench, Users, Package,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  APUEngine, LEYES_SOCIALES_PCT,
  type APUDetallado, type MaterialAPU, type ManoObraAPU, type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── Utilidades ────────────────────────────────────────────────────────────────

let _uidCtr = 0;
function uid() { return `item_${++_uidCtr}`; }

function newMaterial(): MaterialAPU {
  return { id: uid(), descripcion: "Material", unidad: "m2", precioComercial: 5000, rendimiento: 1 };
}
function newManoObra(): ManoObraAPU {
  return { id: uid(), cargo: "Maestro 1ª Categoría", sueldoDiarioCLP: 45000, rendimientoDiario: 10 };
}
function newHerramienta(): HerramientaAPU {
  return { id: uid(), descripcion: "Herramienta", precioHerramienta: 50000, factorDesgaste: 0.01 };
}

function partidaVacia(n: number): APUDetallado {
  return {
    id: uid(),
    codigo: `1.${n}`,
    descripcion: `Partida ${n}`,
    unidad: "m2",
    cantidad: 100,
    materiales:   [newMaterial()],
    manoObra:     [newManoObra()],
    herramientas: [newHerramienta()],
  };
}

const MONO = "'JetBrains Mono', ui-monospace, monospace";

function pesos(n: number) {
  return `$ ${n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

// Spreadsheet input style compartido
const si: React.CSSProperties = {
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
  width: "100%",
};

// Tab config
type APUTab = "mat" | "mo" | "herr";
const TABS: { id: APUTab; label: string; icon: typeof Package; color: string; bg: string; border: string }[] = [
  { id: "mat",  label: "Materiales",      icon: Package, color: "#0EA5E9", bg: "rgba(14,165,233,0.08)", border: "rgba(14,165,233,0.25)" },
  { id: "mo",   label: "MO + LS",         icon: Users,   color: "#F97316", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)" },
  { id: "herr", label: "Herramientas",    icon: Wrench,  color: "#A855F7", bg: "rgba(168,85,247,0.08)", border: "rgba(168,85,247,0.25)" },
];

// ════════════════════════════════════════════════════════════════════════════
//  PartidaCard — acordeón técnico por partida APU
// ════════════════════════════════════════════════════════════════════════════

function PartidaCard({
  partida,
  onUpdate,
  onRemove,
}: {
  partida: APUDetallado;
  onUpdate: (p: APUDetallado) => void;
  onRemove: () => void;
}) {
  const [expanded,  setExpanded]  = useState(true);
  const [activeTab, setActiveTab] = useState<APUTab>("mat");
  const [flashIds,  setFlashIds]  = useState<Set<string>>(new Set());

  const calc = useMemo(() => APUEngine.calcularAPUDetallado(partida), [partida]);

  const matCost  = calc.costoMateriales  ?? 0;
  const moCost   = calc.costoManoObra    ?? 0;
  const herrCost = calc.costoHerramientas ?? 0;
  const pu       = calc.precioUnitario   ?? 0;
  const total    = calc.totalNeto        ?? 0;
  const pctMat   = pu > 0 ? (matCost  / pu) * 100 : 0;
  const pctMO    = pu > 0 ? (moCost   / pu) * 100 : 0;
  const pctHerr  = pu > 0 ? (herrCost / pu) * 100 : 0;

  function flash(id: string) {
    setFlashIds(p => new Set(p).add(id));
    setTimeout(() => setFlashIds(p => { const n = new Set(p); n.delete(id); return n; }), 420);
  }

  // ── CAMPO FLASH KEY — usado para flash del PU total ──────────────────────
  const PU_KEY = `pu_${partida.id}`;

  function flashPU() { flash(PU_KEY); }

  // ── Helpers de update ────────────────────────────────────────────────────
  function updateField(key: keyof APUDetallado, val: string | number) {
    onUpdate({ ...partida, [key]: val });
  }

  function updateMat(id: string, patch: Partial<MaterialAPU>) {
    onUpdate({ ...partida, materiales: partida.materiales.map(m => m.id === id ? { ...m, ...patch } : m) });
    flash(id);
    flashPU();
  }
  function removeMat(id: string) {
    onUpdate({ ...partida, materiales: partida.materiales.filter(m => m.id !== id) });
    flashPU();
  }
  function addMat() {
    onUpdate({ ...partida, materiales: [...partida.materiales, newMaterial()] });
  }

  function updateMO(id: string, patch: Partial<ManoObraAPU>) {
    onUpdate({ ...partida, manoObra: partida.manoObra.map(m => m.id === id ? { ...m, ...patch } : m) });
    flash(id);
    flashPU();
  }
  function removeMO(id: string) {
    onUpdate({ ...partida, manoObra: partida.manoObra.filter(m => m.id !== id) });
    flashPU();
  }
  function addMO() {
    onUpdate({ ...partida, manoObra: [...partida.manoObra, newManoObra()] });
  }

  function updateHerr(id: string, patch: Partial<HerramientaAPU>) {
    onUpdate({ ...partida, herramientas: partida.herramientas.map(h => h.id === id ? { ...h, ...patch } : h) });
    flash(id);
    flashPU();
  }
  function removeHerr(id: string) {
    onUpdate({ ...partida, herramientas: partida.herramientas.filter(h => h.id !== id) });
    flashPU();
  }
  function addHerr() {
    onUpdate({ ...partida, herramientas: [...partida.herramientas, newHerramienta()] });
  }

  const isPuFlash = flashIds.has(PU_KEY);

  return (
    <div className="rounded-xl overflow-hidden"
      style={{
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderLeft: "3px solid #2D6BE4",
        marginBottom: "8px",
      }}>

      {/* ── Cabecera de la partida ── */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none transition-colors"
        style={{ background: expanded ? "#FAFBFC" : "#fff" }}
        onClick={() => setExpanded(v => !v)}
        onMouseEnter={e => (e.currentTarget.style.background = "#F8FAFC")}
        onMouseLeave={e => (e.currentTarget.style.background = expanded ? "#FAFBFC" : "#fff")}>

        {/* Código + descripción */}
        <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
          <input value={partida.codigo}
            onChange={e => updateField("codigo", e.target.value)}
            className="rounded px-2 py-0.5 text-[9px] font-black focus:outline-none"
            style={{ background: "#EEF4FF", border: "1px solid #DBEAFE", color: "#2D6BE4", width: "52px" }}
            placeholder="Código" />
        </div>

        <div className="flex-1 min-w-0" onClick={e => e.stopPropagation()}>
          <input value={partida.descripcion}
            onChange={e => updateField("descripcion", e.target.value)}
            className="text-[11px] font-black focus:outline-none bg-transparent w-full truncate"
            style={{ color: "#1E3A5F", maxWidth: "260px" }}
            placeholder="Descripción de la partida" />
          <div className="flex items-center gap-2 mt-0.5">
            <select value={partida.unidad} onChange={e => updateField("unidad", e.target.value)}
              className="text-[9px] focus:outline-none rounded px-1 py-0.5"
              style={{ background: "#F1F5F9", border: "1px solid #E2E8F0", color: "#64748B" }}>
              {UNIDADES_MEDIDA.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
            <span className="text-[8px]" style={{ color: "#94A3B8" }}>Cant:</span>
            <input type="number" value={partida.cantidad}
              onChange={e => updateField("cantidad", Number(e.target.value))}
              className="text-[9px] text-center rounded px-2 py-0.5 focus:outline-none"
              style={{ background: "#F1F5F9", border: "1px solid #E2E8F0", color: "#1E3A5F", width: "60px", fontFamily: MONO }}
            />
          </div>
        </div>

        {/* Barra distribución mini */}
        <div className="hidden lg:flex flex-col gap-1 flex-shrink-0 w-28">
          <div className="flex gap-0 h-1.5 rounded-full overflow-hidden w-full" style={{ background: "#F1F5F9" }}>
            <div style={{ width: `${pctMat}%`,  background: "#0EA5E9", transition: "width 400ms" }} />
            <div style={{ width: `${pctMO}%`,   background: "#F97316", transition: "width 400ms" }} />
            <div style={{ width: `${pctHerr}%`, background: "#A855F7", transition: "width 400ms" }} />
          </div>
          <div className="flex gap-2 text-[7px]" style={{ color: "#94A3B8" }}>
            <span style={{ color: "#0EA5E9" }}>{pctMat.toFixed(0)}%</span>
            <span style={{ color: "#F97316" }}>{pctMO.toFixed(0)}%</span>
            <span style={{ color: "#A855F7" }}>{pctHerr.toFixed(0)}%</span>
          </div>
        </div>

        {/* PU — FLASH */}
        <div className="text-right flex-shrink-0 w-32">
          <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>P. Unitario</p>
          <p style={{
            fontFamily: MONO, fontSize: "14px", fontWeight: 900,
            color: isPuFlash ? "#16A34A" : "#16A34A",
            transition: "color 350ms ease",
            textShadow: isPuFlash ? "0 0 12px rgba(22,163,74,0.4)" : "none",
          }}>
            {pesos(pu)}
          </p>
          <p className="text-[8px]" style={{ color: "#94A3B8" }}>{partida.unidad}</p>
        </div>

        {/* Total */}
        <div className="text-right flex-shrink-0 w-28">
          <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>Total Neto</p>
          <p style={{ fontFamily: MONO, fontSize: "12px", fontWeight: 900, color: "#D97706" }}>
            {pesos(total)}
          </p>
          <p className="text-[8px]" style={{ color: "#94A3B8" }}>{partida.cantidad} {partida.unidad}</p>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
          <button onClick={onRemove}
            className="p-1.5 rounded-lg transition-colors hover:bg-red-50"
            style={{ color: "#CBD5E1" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
            onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
            <Trash2 size={12} />
          </button>
        </div>

        {expanded
          ? <ChevronUp size={13} style={{ color: "#94A3B8", flexShrink: 0 }} />
          : <ChevronDown size={13} style={{ color: "#94A3B8", flexShrink: 0 }} />}
      </div>

      {/* ── Acordeón expandido ── */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
            style={{ borderTop: "1px solid #F1F5F9" }}>

            <div className="p-4 space-y-3">

              {/* ── TABS MAT / MO+LS / HERR ── */}
              <div className="flex items-center gap-1">
                {TABS.map(tab => {
                  const active = activeTab === tab.id;
                  const Icon   = tab.icon;
                  // Totales por tab para badge
                  const total  = tab.id === "mat" ? matCost : tab.id === "mo" ? moCost : herrCost;
                  return (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                      style={{
                        background: active ? tab.bg : "transparent",
                        border: `1px solid ${active ? tab.border : "#E2E8F0"}`,
                        color: active ? tab.color : "#94A3B8",
                        boxShadow: active ? `0 1px 8px ${tab.bg}` : "none",
                      }}>
                      <Icon size={9} />
                      {tab.label}
                      <span className="text-[8px] font-black px-1 py-0.5 rounded"
                        style={{ background: active ? tab.border : "#F1F5F9", color: active ? tab.color : "#94A3B8", fontFamily: MONO }}>
                        {pesos(total).replace("$ ", "")}
                      </span>
                    </button>
                  );
                })}
                <div className="ml-auto flex items-center gap-1">
                  {/* Botón agregar contextual */}
                  {activeTab === "mat" && (
                    <button onClick={addMat}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all hover:scale-105"
                      style={{ background: "rgba(14,165,233,0.08)", border: "1px solid rgba(14,165,233,0.25)", color: "#0EA5E9" }}>
                      <Plus size={8} /> Material
                    </button>
                  )}
                  {activeTab === "mo" && (
                    <button onClick={addMO}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all hover:scale-105"
                      style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.25)", color: "#F97316" }}>
                      <Plus size={8} /> MO
                    </button>
                  )}
                  {activeTab === "herr" && (
                    <button onClick={addHerr}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all hover:scale-105"
                      style={{ background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.25)", color: "#A855F7" }}>
                      <Plus size={8} /> Herramienta
                    </button>
                  )}
                </div>
              </div>

              {/* ── TABLA MATERIALES ── */}
              {activeTab === "mat" && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Descripción",          w: "auto", a: "left"   },
                          { h: "Unidad",               w: "60px", a: "center" },
                          { h: "Precio Comercial ($)", w: "120px", a: "right" },
                          { h: "Rendimiento",          w: "90px",  a: "right" },
                          { h: "Costo Unit. ($/UO)",   w: "110px", a: "right" },
                          { h: "",                     w: "30px",  a: "center" },
                        ].map(({ h, w, a }) => (
                          <th key={h || "x"} style={{
                            width: w === "auto" ? undefined : w, minWidth: w === "auto" ? "180px" : w,
                            padding: "5px 8px", textAlign: a as React.CSSProperties["textAlign"],
                            fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.10em",
                            textTransform: "uppercase", color: "#64748B",
                            borderRight: "1px solid rgba(255,255,255,0.04)",
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.materiales ?? partida.materiales).map((m, ri) => {
                        const isError = m.rendimiento <= 0;
                        const isFlash = flashIds.has(m.id);
                        return (
                          <tr key={m.id}
                            style={{
                              background: isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                            onMouseEnter={e => !isError && (e.currentTarget.style.background = "#EEF4FF")}
                            onMouseLeave={e => (e.currentTarget.style.background = isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff")}>
                            <td style={{ padding: "3px 6px" }}>
                              <div className="flex items-center gap-1">
                                {isError && <AlertTriangle size={8} style={{ color: "#DC2626", flexShrink: 0 }} />}
                                <input value={m.descripcion}
                                  onChange={e => updateMat(m.id, { descripcion: e.target.value })}
                                  style={{ ...si, textAlign: "left", color: isError ? "#DC2626" : "#1E3A5F" }}
                                  onFocus={e => (e.target.style.borderBottomColor = "#0EA5E9")}
                                  onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                              </div>
                            </td>
                            <td style={{ padding: "3px 6px", textAlign: "center" }}>
                              <input value={m.unidad}
                                onChange={e => updateMat(m.id, { unidad: e.target.value })}
                                style={{ ...si, textAlign: "center", width: "48px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#0EA5E9")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" value={m.precioComercial}
                                onChange={e => updateMat(m.id, { precioComercial: Number(e.target.value) })}
                                style={{ ...si, width: "100px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#0EA5E9")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" step="0.01" value={m.rendimiento}
                                onChange={e => updateMat(m.id, { rendimiento: Number(e.target.value) })}
                                style={{ ...si, width: "76px", color: isError ? "#DC2626" : "#1E3A5F" }}
                                onFocus={e => (e.target.style.borderBottomColor = isError ? "#DC2626" : "#0EA5E9")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 8px", textAlign: "right" }}>
                              <span style={{
                                fontFamily: MONO, fontSize: "11px", fontWeight: 700,
                                color: isFlash ? "#16A34A" : "#0EA5E9",
                                transition: "color 350ms ease",
                              }}>
                                {pesos(m.costoUnitario ?? 0)}
                              </span>
                            </td>
                            <td style={{ padding: "3px 4px", textAlign: "center" }}>
                              <button onClick={() => removeMat(m.id)} style={{ color: "#CBD5E1", display: "flex", margin: "0 auto" }}
                                onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                                <Trash2 size={9} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Total materiales */}
                      <tr style={{ background: "#0F172A", borderTop: "2px solid #0EA5E9" }}>
                        <td colSpan={4} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase", color: "#0EA5E9" }}>
                          TOTAL MATERIALES
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#0EA5E9" }}>
                            {pesos(matCost)}/{partida.unidad}
                          </span>
                        </td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── TABLA MANO DE OBRA + LEYES SOCIALES ── */}
              {activeTab === "mo" && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                  <div className="flex items-center gap-2 px-3 py-2"
                    style={{ background: "rgba(249,115,22,0.06)", borderBottom: "1px solid rgba(249,115,22,0.15)" }}>
                    <AlertTriangle size={10} style={{ color: "#F97316" }} />
                    <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#F97316" }}>
                      Leyes Sociales incluidas: {(LEYES_SOCIALES_PCT * 100).toFixed(0)}% sobre sueldo diario (NCh 353)
                    </span>
                  </div>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Cargo",                    w: "auto",  a: "left"  },
                          { h: "Sueldo Diario ($)",        w: "120px", a: "right" },
                          { h: "Rendim. (UO/día)",         w: "110px", a: "right" },
                          { h: `Costo+LS ${(LEYES_SOCIALES_PCT*100).toFixed(0)}% ($/UO)`, w: "120px", a: "right" },
                          { h: "",                         w: "30px",  a: "center"},
                        ].map(({ h, w, a }) => (
                          <th key={h || "x"} style={{
                            width: w === "auto" ? undefined : w, minWidth: w === "auto" ? "180px" : w,
                            padding: "5px 8px", textAlign: a as React.CSSProperties["textAlign"],
                            fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.10em",
                            textTransform: "uppercase", color: "#64748B",
                            borderRight: "1px solid rgba(255,255,255,0.04)",
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.manoObra ?? partida.manoObra).map((m, ri) => {
                        const isError = m.rendimientoDiario <= 0;
                        const isFlash = flashIds.has(m.id);
                        return (
                          <tr key={m.id}
                            style={{
                              background: isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                            onMouseEnter={e => !isError && (e.currentTarget.style.background = "#FFF5ED")}
                            onMouseLeave={e => (e.currentTarget.style.background = isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff")}>
                            <td style={{ padding: "3px 6px" }}>
                              <div className="flex items-center gap-1">
                                {isError && <AlertTriangle size={8} style={{ color: "#DC2626", flexShrink: 0 }} />}
                                <input value={m.cargo}
                                  onChange={e => updateMO(m.id, { cargo: e.target.value })}
                                  style={{ ...si, textAlign: "left", color: isError ? "#DC2626" : "#1E3A5F" }}
                                  onFocus={e => (e.target.style.borderBottomColor = "#F97316")}
                                  onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                              </div>
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" value={m.sueldoDiarioCLP}
                                onChange={e => updateMO(m.id, { sueldoDiarioCLP: Number(e.target.value) })}
                                style={{ ...si, width: "100px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#F97316")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" step="0.1" value={m.rendimientoDiario}
                                onChange={e => updateMO(m.id, { rendimientoDiario: Number(e.target.value) })}
                                style={{ ...si, width: "90px", color: isError ? "#DC2626" : "#1E3A5F" }}
                                onFocus={e => (e.target.style.borderBottomColor = isError ? "#DC2626" : "#F97316")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 8px", textAlign: "right" }}>
                              <span style={{
                                fontFamily: MONO, fontSize: "11px", fontWeight: 700,
                                color: isFlash ? "#16A34A" : "#F97316",
                                transition: "color 350ms ease",
                              }}>
                                {pesos(m.costoUnitario ?? 0)}
                              </span>
                            </td>
                            <td style={{ padding: "3px 4px", textAlign: "center" }}>
                              <button onClick={() => removeMO(m.id)} style={{ color: "#CBD5E1", display: "flex", margin: "0 auto" }}
                                onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                                <Trash2 size={9} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Total MO */}
                      <tr style={{ background: "#0F172A", borderTop: "2px solid #F97316" }}>
                        <td colSpan={3} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase", color: "#F97316" }}>
                          TOTAL MO + LEYES SOCIALES ({(LEYES_SOCIALES_PCT * 100).toFixed(0)}%)
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#F97316" }}>
                            {pesos(moCost)}/{partida.unidad}
                          </span>
                        </td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── TABLA HERRAMIENTAS / EQUIPOS ── */}
              {activeTab === "herr" && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Descripción",            w: "auto",  a: "left"  },
                          { h: "Precio Herramienta ($)", w: "130px", a: "right" },
                          { h: "Factor Desgaste",        w: "110px", a: "right" },
                          { h: "Costo Unit. ($/UO)",     w: "110px", a: "right" },
                          { h: "",                       w: "30px",  a: "center"},
                        ].map(({ h, w, a }) => (
                          <th key={h || "x"} style={{
                            width: w === "auto" ? undefined : w, minWidth: w === "auto" ? "180px" : w,
                            padding: "5px 8px", textAlign: a as React.CSSProperties["textAlign"],
                            fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.10em",
                            textTransform: "uppercase", color: "#64748B",
                            borderRight: "1px solid rgba(255,255,255,0.04)",
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.herramientas ?? partida.herramientas).map((h, ri) => {
                        const isError = h.factorDesgaste <= 0;
                        const isFlash = flashIds.has(h.id);
                        return (
                          <tr key={h.id}
                            style={{
                              background: isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                            onMouseEnter={e => !isError && (e.currentTarget.style.background = "#F5F0FF")}
                            onMouseLeave={e => (e.currentTarget.style.background = isError ? "#FFF8F8" : ri % 2 === 0 ? "#FAFBFC" : "#fff")}>
                            <td style={{ padding: "3px 6px" }}>
                              <input value={h.descripcion}
                                onChange={e => updateHerr(h.id, { descripcion: e.target.value })}
                                style={{ ...si, textAlign: "left" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#A855F7")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" value={h.precioHerramienta}
                                onChange={e => updateHerr(h.id, { precioHerramienta: Number(e.target.value) })}
                                style={{ ...si, width: "110px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#A855F7")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input type="number" step="0.001" value={h.factorDesgaste}
                                onChange={e => updateHerr(h.id, { factorDesgaste: Number(e.target.value) })}
                                style={{ ...si, width: "90px", color: isError ? "#DC2626" : "#1E3A5F" }}
                                onFocus={e => (e.target.style.borderBottomColor = isError ? "#DC2626" : "#A855F7")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>
                            <td style={{ padding: "3px 8px", textAlign: "right" }}>
                              <span style={{
                                fontFamily: MONO, fontSize: "11px", fontWeight: 700,
                                color: isFlash ? "#16A34A" : "#A855F7",
                                transition: "color 350ms ease",
                              }}>
                                {pesos(h.costoUnitario ?? 0)}
                              </span>
                            </td>
                            <td style={{ padding: "3px 4px", textAlign: "center" }}>
                              <button onClick={() => removeHerr(h.id)} style={{ color: "#CBD5E1", display: "flex", margin: "0 auto" }}
                                onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                onMouseLeave={e => (e.currentTarget.style.color = "#CBD5E1")}>
                                <Trash2 size={9} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Total herramientas */}
                      <tr style={{ background: "#0F172A", borderTop: "2px solid #A855F7" }}>
                        <td colSpan={3} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase", color: "#A855F7" }}>
                          TOTAL HERRAMIENTAS / EQUIPOS
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#A855F7" }}>
                            {pesos(herrCost)}/{partida.unidad}
                          </span>
                        </td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── Resumen de la partida (siempre visible debajo del tab) ── */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { label: "Materiales",   val: pesos(matCost),  pct: pctMat,  color: "#0EA5E9" },
                  { label: "MO + LS",      val: pesos(moCost),   pct: pctMO,   color: "#F97316" },
                  { label: "Herramientas", val: pesos(herrCost), pct: pctHerr, color: "#A855F7" },
                ].map(({ label, val, pct, color }) => (
                  <div key={label} className="rounded-xl p-3"
                    style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                    <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>{label}</p>
                    <p className="text-[12px] font-black" style={{ color, fontFamily: MONO }}>{val}</p>
                    <div className="h-1 rounded-full mt-1.5 overflow-hidden" style={{ background: "#E2E8F0" }}>
                      <div style={{ width: `${pct}%`, background: color, height: "100%", transition: "width 400ms" }} />
                    </div>
                    <p className="text-[8px] mt-0.5 font-bold" style={{ color: "#94A3B8" }}>{pct.toFixed(0)}% del PU</p>
                  </div>
                ))}
                {/* PU Total — hero de la partida */}
                <div className="rounded-xl p-3 md:col-span-1"
                  style={{ background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.20)" }}>
                  <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>P. Unitario</p>
                  <p style={{
                    fontFamily: MONO, fontSize: "clamp(13px, 1.5vw, 15px)", fontWeight: 900,
                    color: isPuFlash ? "#16A34A" : "#16A34A",
                    transition: "color 350ms ease",
                    textShadow: isPuFlash ? "0 0 12px rgba(22,163,74,0.4)" : "none",
                  }}>
                    {pesos(pu)}/{partida.unidad}
                  </p>
                  <p className="text-[8px] mt-0.5" style={{ color: "#94A3B8", fontFamily: MONO }}>
                    Total: {pesos(total)}
                  </p>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  PÁGINA PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

export default function APUPage() {
  const [partidas,      setPartidas]      = useState<APUDetallado[]>([partidaVacia(1)]);
  const [capituloFiltro, setCapituloFiltro] = useState("1");
  const [pickerOpen,    setPickerOpen]    = useState(false);
  const [flashGlobal,   setFlashGlobal]   = useState(false);

  // ── Persistencia por proyecto activo (INTACTO) ────────────────────────────
  const { proyectoId } = useProyectoActivo();

  useEffect(() => {
    if (!proyectoId) return;
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_apu`);
      if (!raw) return;
      const { partidas: saved } = JSON.parse(raw) as { partidas?: APUDetallado[] };
      if (Array.isArray(saved) && saved.length > 0)
        startTransition(() => setPartidas(saved));
    } catch { /* ignore */ }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(
        `proyecto_${proyectoId}_apu`,
        JSON.stringify({ partidas, savedAt: Date.now() })
      );
    } catch { /* quota exceeded */ }
  }, [partidas, proyectoId]);

  // ── Totales globales (MOTOR INTACTO) ──────────────────────────────────────
  const totales = useMemo(() => {
    const calcds = partidas.map(p => APUEngine.calcularAPUDetallado(p));
    const costoDirecto = calcds.reduce((s, c) => s + (c.totalNeto ?? 0), 0);
    const totalMat     = calcds.reduce((s, c) => s + (c.costoMateriales ?? 0) * (partidas.find(p => p.id === (c as APUDetallado).id)?.cantidad ?? 0), 0);
    const totalMO      = calcds.reduce((s, c) => s + (c.costoManoObra    ?? 0) * (partidas.find(p => p.id === (c as APUDetallado).id)?.cantidad ?? 0), 0);
    const totalHerr    = calcds.reduce((s, c) => s + (c.costoHerramientas ?? 0) * (partidas.find(p => p.id === (c as APUDetallado).id)?.cantidad ?? 0), 0);
    const pctMat  = costoDirecto > 0 ? (totalMat  / costoDirecto) * 100 : 0;
    const pctMO   = costoDirecto > 0 ? (totalMO   / costoDirecto) * 100 : 0;
    const pctHerr = costoDirecto > 0 ? (totalHerr / costoDirecto) * 100 : 0;
    return { costoDirecto, n: partidas.length, totalMat, totalMO, totalHerr, pctMat, pctMO, pctHerr };
  }, [partidas]);

  const addPartida = () => {
    startTransition(() => setPartidas(prev => [...prev, partidaVacia(prev.length + 1)]));
    setFlashGlobal(true);
    setTimeout(() => setFlashGlobal(false), 420);
  };
  const removePartida = (id: string) => startTransition(() => setPartidas(prev => prev.filter(p => p.id !== id)));
  const updatePartida = useCallback((p: APUDetallado) =>
    startTransition(() => setPartidas(prev => prev.map(x => x.id === p.id ? p : x))), []);

  // ── Export PDF (INTACTO) ──────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(22, 163, 74); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("ANÁLISIS DE PRECIOS UNITARIOS (APU)", 105, 28, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 1156 — Estructuración presupuesto · NCh 353 — Leyes Sociales 20%", 105, 38, { align: "center" });

    let y = 50;
    for (const p of partidas) {
      const c = APUEngine.calcularAPUDetallado(p);
      doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text(`${p.codigo} — ${p.descripcion} (${p.unidad})`, 14, y); y += 5;

      autoTable(doc, {
        startY: y,
        head: [["Ítem", "Descripción", "Precio/Rend.", "Costo Unit."]],
        body: [
          ...c.materiales.map(m  => ["Material", m.descripcion, `$${m.precioComercial}/rend.${m.rendimiento}`, `$${(m.costoUnitario ?? 0).toFixed(0)}`]),
          ...c.manoObra.map(m    => ["MO+LS",     m.cargo,      `$${m.sueldoDiarioCLP}/rend.${m.rendimientoDiario}`, `$${(m.costoUnitario ?? 0).toFixed(0)}`]),
          ...c.herramientas.map(h => ["Herr.",    h.descripcion, `fac.${h.factorDesgaste}`, `$${(h.costoUnitario ?? 0).toFixed(0)}`]),
          ["", "", "PRECIO UNITARIO =", `$${(c.precioUnitario ?? 0).toFixed(0)}`],
          ["", `Cant: ${p.cantidad} ${p.unidad}`, "TOTAL NETO =", `$${(c.totalNeto ?? 0).toFixed(0)}`],
        ],
        styles: { fontSize: 7, textColor: [30, 30, 40] },
        headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;
      if (y > 240) { doc.addPage(); y = 20; }
    }
    doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(22, 163, 74);
    doc.text(`COSTO DIRECTO TOTAL: ${pesos(totales.costoDirecto)}`, 14, y + 8);
    doc.save("APU_Detallado.pdf");
  }, [partidas, totales]);

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen pb-40" style={{ background: "#F4F6F9", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ══ TOPBAR — sticky Blueprint Glass ══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{
          height: "52px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "#1E3A5F" }}>
            <ChevronLeft size={11} /> Herramientas
          </Link>
          <span style={{ color: "#CBD5E1", fontSize: "9px" }}>/</span>
          <div className="flex items-center gap-1.5">
            <Calculator size={11} style={{ color: "#16A34A" }} />
            <span className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>APU Detallado</span>
            <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{ background: "rgba(22,163,74,0.10)", color: "#15803D" }}>
              NCh 1156 · NCh 353
            </span>
          </div>
        </div>

        {/* Stats inline */}
        <div className="hidden lg:flex items-center gap-4 text-[10px]" style={{ color: "#94A3B8" }}>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{totales.n}</b> partidas</span>
          <span><b style={{ color: "#16A34A", fontFamily: MONO }}>LS {(LEYES_SOCIALES_PCT * 100).toFixed(0)}%</b> MO</span>
          <span style={{ color: "#E2E8F0" }}>|</span>
          <span style={{ color: "#16A34A", fontFamily: MONO, fontWeight: 900 }}>
            {pesos(totales.costoDirecto)}
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
          <button onClick={addPartida}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{ background: "rgba(22,163,74,0.10)", border: "1px solid rgba(22,163,74,0.25)", color: "#16A34A" }}>
            <Plus size={10} /> Partida
          </button>
          <button onClick={() => setPickerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
            style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#64748B" }}>
            <BookOpen size={10} /> Catálogo
          </button>
          <button onClick={exportarPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}>
            <FileDown size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ═══════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {([
            { label: "Partidas",       value: String(totales.n),           sub: "NCh 1156 Capítulos",           accent: "#2D6BE4", icon: Activity      },
            { label: "Costo Directo",  value: pesos(totales.costoDirecto), sub: "Mat + MO+LS + Herr",           accent: "#16A34A", icon: TrendingUp     },
            { label: "MO Leyes Soc.",  value: `LS ${(LEYES_SOCIALES_PCT*100).toFixed(0)}%`, sub: `Sobre sueldo diario — NCh 353`, accent: "#F97316", icon: Users },
            { label: "Materiales %",   value: `${totales.pctMat.toFixed(0)}%`, sub: `${totales.pctMO.toFixed(0)}% MO · ${totales.pctHerr.toFixed(0)}% Herr`, accent: "#0EA5E9", icon: Package },
          ] as const).map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "#fff", borderColor: "#E2E8F0", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <CheckCircle2 size={9} style={{ color: "#16A34A" }} />
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "#94A3B8" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ CAPÍTULOS NCh 1156 ══════════════════════════════════════════════ */}
        <div className="rounded-xl border px-4 py-3" style={{ background: "#fff", borderColor: "#E2E8F0" }}>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: "#94A3B8" }}>
              Capítulos NCh 1156 — Clasificación:
            </span>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {CAPITULOS_NCH1156.map(c => {
              const active = capituloFiltro === c.id;
              return (
                <button key={c.id} onClick={() => setCapituloFiltro(c.id)}
                  className="px-2.5 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider border transition-all hover:scale-105"
                  style={{
                    background: active ? "rgba(45,107,228,0.10)" : "#F8FAFC",
                    border: `1px solid ${active ? "rgba(45,107,228,0.30)" : "#E2E8F0"}`,
                    color: active ? "#2D6BE4" : "#94A3B8",
                  }}>
                  {c.id}. {c.nombre}
                </button>
              );
            })}
          </div>
          <p className="text-[8px] mt-2" style={{ color: "#CBD5E1" }}>
            El código de cada partida debe iniciar con el número del capítulo (ej: 1.1, 2.3…)
          </p>
        </div>

        {/* ══ LISTA PARTIDAS ═══════════════════════════════════════════════════ */}
        {partidas.map(p => (
          <PartidaCard
            key={p.id}
            partida={p}
            onUpdate={updatePartida}
            onRemove={() => removePartida(p.id)}
          />
        ))}

        {/* ══ BOTONES ACCIÓN ═══════════════════════════════════════════════════ */}
        <div className="flex gap-3">
          <button onClick={addPartida}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[11px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(22,163,74,0.06)",
              border: "1.5px dashed rgba(22,163,74,0.35)",
              color: "#16A34A",
            }}>
            <Plus size={14} /> Agregar Partida APU
          </button>
          <button onClick={() => setPickerOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[11px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(45,107,228,0.06)",
              border: "1.5px dashed rgba(45,107,228,0.30)",
              color: "#2D6BE4",
            }}
            title="Importar APU pre-calculado del Catálogo Maestro">
            <BookOpen size={14} /> Desde Catálogo
          </button>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            RESUMEN APU — Bottom-Line Autoritario
            Barras % MAT/MO/HERR + Costo Directo Total como hero metric
        ══════════════════════════════════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#1E3A5F" }}>

          {/* Barra título */}
          <div className="flex items-center justify-between px-5 py-3" style={{ background: "#0F172A" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "#16A34A" }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#64748B" }}>
                Resumen APU · NCh 1156 / NCh 353
              </span>
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#475569" }}>
              {totales.n} partida{totales.n !== 1 ? "s" : ""} · LS {(LEYES_SOCIALES_PCT * 100).toFixed(0)}%
            </span>
          </div>

          {/* Tabla oscura */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {[
                { label: "Materiales",         val: pesos(totales.totalMat),  sub: `${totales.pctMat.toFixed(1)}% del costo directo`,        color: "#0EA5E9" },
                { label: "Mano de Obra + LS",  val: pesos(totales.totalMO),   sub: `${totales.pctMO.toFixed(1)}% · LS ${(LEYES_SOCIALES_PCT*100).toFixed(0)}% incluido`, color: "#F97316" },
                { label: "Herramientas",        val: pesos(totales.totalHerr), sub: `${totales.pctHerr.toFixed(1)}% del costo directo`,       color: "#A855F7" },
                { label: "Partidas activas",    val: String(totales.n),        sub: `NCh 1156 — Capítulo ${capituloFiltro} activo`,           color: "#E2E8F0" },
              ].map(({ label, val, sub, color }) => (
                <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                  <td style={{ padding: "6px 20px", fontSize: "10px", color: "#94A3B8" }}>{label}</td>
                  <td style={{ padding: "6px 20px", textAlign: "right", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color }}>{val}</td>
                  <td style={{ padding: "6px 16px", fontSize: "9px", color: "#475569" }}>{sub}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom-line hero */}
          <div
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-5"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>

            {/* Izquierda: descripción */}
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                ANÁLISIS DE PRECIOS UNITARIOS
              </p>
              <p className="text-[9px] font-semibold" style={{ color: "#374151" }}>
                NCh 1156 — Leyes Sociales {(LEYES_SOCIALES_PCT * 100).toFixed(0)}% (NCh 353)
              </p>
            </div>

            {/* Centro: barras % visuales */}
            <div className="flex flex-col gap-2 w-52">
              {[
                { label: "MAT",  pct: totales.pctMat,  color: "#0EA5E9" },
                { label: "MO+LS", pct: totales.pctMO,  color: "#F97316" },
                { label: "HERR", pct: totales.pctHerr, color: "#A855F7" },
              ].map(({ label, pct, color }) => (
                <div key={label} className="flex items-center gap-2">
                  <span style={{ fontFamily: MONO, fontSize: "8px", fontWeight: 900, color: "#475569", width: "36px", flexShrink: 0 }}>{label}</span>
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#1E2D4A" }}>
                    <div style={{ width: `${pct}%`, background: color, height: "100%", transition: "width 500ms" }} />
                  </div>
                  <span style={{ fontFamily: MONO, fontSize: "8px", fontWeight: 900, color, width: "28px", flexShrink: 0, textAlign: "right" }}>
                    {pct.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Derecha: Costo Directo Total — HERO METRIC */}
            <div className="text-right">
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                COSTO DIRECTO TOTAL
              </p>
              <p style={{
                fontFamily: MONO,
                fontSize: "clamp(20px, 2.5vw, 28px)",
                fontWeight: 900,
                letterSpacing: "-0.01em",
                color: "#16A34A",
                textShadow: "0 0 20px rgba(22,163,74,0.30)",
              }}>
                {pesos(totales.costoDirecto)}
              </p>
              <p className="text-[9px] mt-1" style={{ color: "#475569", fontFamily: MONO }}>
                {totales.n} partida{totales.n !== 1 ? "s" : ""} · Mat+MO+Herr
              </p>
            </div>
          </div>
        </div>

      </div>{/* fin px-4 */}

      {/* ══ CATÁLOGO PICKER (INTACTO) ═══════════════════════════════════════════ */}
      {pickerOpen && (
        <CatalogoPicker
          mode="apu"
          onSelectAPU={(apu) => {
            startTransition(() => setPartidas(prev => [...prev, apu]));
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
