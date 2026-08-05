"use client";

/**
 * PartidaCard — acordeón técnico por partida APU (tabs MAT / MO+LS / HERR).
 * Extraído de proyectos/[id]/presupuesto/apu/page.tsx al dividir ese archivo
 * (backlog P2, ago-2026, 2235 líneas). Sin cambios de comportamiento, solo
 * movimiento de código: mismas props, mismo motor de cálculo.
 */

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ArrowRight,
  AlertTriangle,
  Wrench,
  Users,
  Package,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  APUEngine,
  type APUDetallado,
  type MaterialAPU,
  type ManoObraAPU,
  type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import { UNIDADES_MEDIDA } from "@/lib/data/apuData";
import { enviarAPUAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import { enviarAPUAItemizado } from "@/lib/services/apuItemizadoBridge";
import type { ResourceCategory } from "@/types/apu";
import { MONO, pesos } from "./apuShared";

// Spreadsheet input style compartido
const si: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "12.5px",
  color: "#1E3A5F",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
  width: "100%",
};

// Tab config
type APUTab = "mat" | "mo" | "herr";
const TABS: {
  id: APUTab;
  label: string;
  icon: typeof Package;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "mat",
    label: "Materiales",
    icon: Package,
    color: "#0EA5E9",
    bg: "rgba(14,165,233,0.08)",
    border: "rgba(14,165,233,0.25)",
  },
  {
    id: "mo",
    label: "MO + LS",
    icon: Users,
    color: "#F97316",
    bg: "rgba(249,115,22,0.08)",
    border: "rgba(249,115,22,0.25)",
  },
  {
    id: "herr",
    label: "Herramientas",
    icon: Wrench,
    color: "#A855F7",
    bg: "rgba(168,85,247,0.08)",
    border: "rgba(168,85,247,0.25)",
  },
];

// ════════════════════════════════════════════════════════════════════════════
//  PartidaCard — acordeón técnico por partida APU
// ════════════════════════════════════════════════════════════════════════════

export default function PartidaCard({
  partida,
  leyesPct,
  proyectoId,
  onUpdate,
  onRemove,
  onOpenRecursoPicker,
}: {
  partida: APUDetallado;
  leyesPct: number;
  proyectoId: string | null;
  onUpdate: (p: APUDetallado) => void;
  onRemove: () => void;
  onOpenRecursoPicker: (partidaId: string, tipo: ResourceCategory) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<APUTab>("mat");
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sendingItemiz, setSendingItemiz] = useState(false);

  const calc = useMemo(
    () => APUEngine.calcularAPUDetallado(partida, leyesPct),
    [partida, leyesPct],
  );

  const matCost = calc.costoMateriales ?? 0;
  const moCost = calc.costoManoObra ?? 0;
  const herrCost = calc.costoHerramientas ?? 0;
  const pu = calc.precioUnitario ?? 0;
  const total = calc.totalNeto ?? 0;
  const pctMat = pu > 0 ? (matCost / pu) * 100 : 0;
  const pctMO = pu > 0 ? (moCost / pu) * 100 : 0;
  const pctHerr = pu > 0 ? (herrCost / pu) * 100 : 0;

  function flash(id: string) {
    setFlashIds((p) => new Set(p).add(id));
    setTimeout(
      () =>
        setFlashIds((p) => {
          const n = new Set(p);
          n.delete(id);
          return n;
        }),
      420,
    );
  }

  // ── CAMPO FLASH KEY — usado para flash del PU total ──────────────────────
  const PU_KEY = `pu_${partida.id}`;

  function flashPU() {
    flash(PU_KEY);
  }

  // ── Helpers de update ────────────────────────────────────────────────────
  function updateField(key: keyof APUDetallado, val: string | number) {
    onUpdate({ ...partida, [key]: val });
  }

  function updateMat(id: string, patch: Partial<MaterialAPU>) {
    onUpdate({
      ...partida,
      materiales: partida.materiales.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeMat(id: string) {
    onUpdate({
      ...partida,
      materiales: partida.materiales.filter((m) => m.id !== id),
    });
    flashPU();
  }
  function addMat() {
    onOpenRecursoPicker(partida.id, "MATERIAL");
  }

  function updateMO(id: string, patch: Partial<ManoObraAPU>) {
    onUpdate({
      ...partida,
      manoObra: partida.manoObra.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeMO(id: string) {
    onUpdate({
      ...partida,
      manoObra: partida.manoObra.filter((m) => m.id !== id),
    });
    flashPU();
  }
  function addMO() {
    onOpenRecursoPicker(partida.id, "MANO_OBRA");
  }

  function updateHerr(id: string, patch: Partial<HerramientaAPU>) {
    onUpdate({
      ...partida,
      herramientas: partida.herramientas.map((h) =>
        h.id === id ? { ...h, ...patch } : h,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeHerr(id: string) {
    onUpdate({
      ...partida,
      herramientas: partida.herramientas.filter((h) => h.id !== id),
    });
    flashPU();
  }
  function addHerr() {
    onOpenRecursoPicker(partida.id, "EQUIPO");
  }

  const isPuFlash = flashIds.has(PU_KEY);

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderLeft: "3px solid #2D6BE4",
        marginBottom: "8px",
      }}
    >
      {/* ── Cabecera de la partida ── */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none transition-colors"
        style={{ background: expanded ? "#FAFBFC" : "#fff" }}
        onClick={() => setExpanded((v) => !v)}
        onMouseEnter={(e) => (e.currentTarget.style.background = "#F8FAFC")}
        onMouseLeave={(e) =>
          (e.currentTarget.style.background = expanded ? "#FAFBFC" : "#fff")
        }
      >
        {/* Código + descripción */}
        <div
          className="flex items-center gap-2 flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            value={partida.codigo}
            onChange={(e) => updateField("codigo", e.target.value)}
            className="rounded px-2 py-0.5 text-[10.5px] font-black focus:outline-none"
            style={{
              background: "#EEF4FF",
              border: "1px solid #DBEAFE",
              color: "#2D6BE4",
              width: "52px",
            }}
            placeholder="Código"
          />
        </div>

        <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
          <input
            value={partida.descripcion}
            onChange={(e) => updateField("descripcion", e.target.value)}
            className="text-[12.5px] font-black focus:outline-none bg-transparent w-full truncate"
            style={{ color: "#1E3A5F", maxWidth: "260px" }}
            placeholder="Descripción de la partida"
          />
          <div className="flex items-center gap-2 mt-0.5">
            <select
              value={partida.unidad}
              onChange={(e) => updateField("unidad", e.target.value)}
              className="text-[10.5px] focus:outline-none rounded px-1 py-0.5"
              style={{
                background: "#F1F5F9",
                border: "1px solid #E2E8F0",
                color: "#64748B",
              }}
            >
              {UNIDADES_MEDIDA.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            <span className="text-[9.5px]" style={{ color: "#64748B" }}>
              Cant:
            </span>
            <input
              type="number"
              value={partida.cantidad}
              onChange={(e) => updateField("cantidad", Number(e.target.value))}
              className="text-[10.5px] text-center rounded px-2 py-0.5 focus:outline-none"
              style={{
                background: "#F1F5F9",
                border: "1px solid #E2E8F0",
                color: "#1E3A5F",
                width: "60px",
                fontFamily: MONO,
              }}
            />
          </div>
        </div>

        {/* Barra distribución mini */}
        <div className="hidden lg:flex flex-col gap-1 flex-shrink-0 w-28">
          <div
            className="flex gap-0 h-1.5 rounded-full overflow-hidden w-full"
            style={{ background: "#F1F5F9" }}
          >
            <div
              style={{
                width: `${pctMat}%`,
                background: "#0EA5E9",
                transition: "width 400ms",
              }}
            />
            <div
              style={{
                width: `${pctMO}%`,
                background: "#F97316",
                transition: "width 400ms",
              }}
            />
            <div
              style={{
                width: `${pctHerr}%`,
                background: "#A855F7",
                transition: "width 400ms",
              }}
            />
          </div>
          <div className="flex gap-2 text-[9px]" style={{ color: "#64748B" }}>
            <span style={{ color: "#0EA5E9" }}>{pctMat.toFixed(0)}%</span>
            <span style={{ color: "#F97316" }}>{pctMO.toFixed(0)}%</span>
            <span style={{ color: "#A855F7" }}>{pctHerr.toFixed(0)}%</span>
          </div>
        </div>

        {/* PU — FLASH */}
        <div className="text-right flex-shrink-0 w-32">
          <p
            className="text-[9.5px] font-black uppercase tracking-widest mb-0.5"
            style={{ color: "#64748B" }}
          >
            P. Unitario
          </p>
          <p
            style={{
              fontFamily: MONO,
              fontSize: "14px",
              fontWeight: 900,
              color: isPuFlash ? "#16A34A" : "#16A34A",
              transition: "color 350ms ease",
              textShadow: isPuFlash ? "0 0 12px rgba(22,163,74,0.4)" : "none",
            }}
          >
            {pesos(pu)}
          </p>
          <p className="text-[9.5px]" style={{ color: "#64748B" }}>
            {partida.unidad}
          </p>
        </div>

        {/* Total */}
        <div className="text-right flex-shrink-0 w-28">
          <p
            className="text-[9.5px] font-black uppercase tracking-widest mb-0.5"
            style={{ color: "#64748B" }}
          >
            Total Neto
          </p>
          <p
            style={{
              fontFamily: MONO,
              fontSize: "12px",
              fontWeight: 900,
              color: "#D97706",
            }}
          >
            {pesos(total)}
          </p>
          <p className="text-[9.5px]" style={{ color: "#64748B" }}>
            {partida.cantidad} {partida.unidad}
          </p>
        </div>

        {/* Acciones */}
        <div
          className="flex items-center gap-2 flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Bridge → Itemizado */}
          <button
            disabled={sendingItemiz || !proyectoId}
            onClick={async () => {
              if (!proyectoId) return;
              setSendingItemiz(true);
              try {
                const r = await enviarAPUAItemizado(
                  proyectoId,
                  partida,
                  leyesPct,
                );
                toast.success(
                  `"${partida.descripcion || "APU"}" → Itemizado (${r.totalItems} ítems)`,
                );
              } catch (err) {
                toast.error("Error al enviar al Itemizado");
                console.error(err);
              } finally {
                setSendingItemiz(false);
              }
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all hover:opacity-80 disabled:opacity-40"
            style={{
              background: "rgba(59,130,246,0.08)",
              border: "1px solid rgba(59,130,246,0.25)",
              color: "#2563EB",
            }}
            title="Enviar esta partida al Itemizado de Obras"
          >
            {sendingItemiz ? (
              "…"
            ) : (
              <>
                <ArrowRight size={10} /> Itemizado
              </>
            )}
          </button>
          {/* Bridge → Presupuesto Maestro */}
          <button
            disabled={sending || !proyectoId}
            onClick={async () => {
              if (!proyectoId) return;
              setSending(true);
              try {
                const resultado = await enviarAPUAPresupuesto(
                  proyectoId,
                  partida,
                  leyesPct,
                );
                toast.success(
                  `Partida "${partida.descripcion || "APU"}" enviada → Presupuesto (${resultado.codigoAsignado})`,
                );
              } catch (err) {
                toast.error("Error al enviar al Presupuesto Maestro");
                console.error(err);
              } finally {
                setSending(false);
              }
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all hover:opacity-80 disabled:opacity-40"
            style={{
              background: "rgba(22,163,74,0.08)",
              border: "1px solid rgba(22,163,74,0.25)",
              color: "#16A34A",
            }}
            title="Enviar esta partida al Presupuesto Maestro"
          >
            {sending ? (
              "…"
            ) : (
              <>
                <TrendingUp size={10} /> Presupuesto
              </>
            )}
          </button>
          <button
            onClick={onRemove}
            className="p-1.5 rounded-lg transition-colors hover:bg-red-50"
            style={{ color: "#94A3B8" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#DC2626")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#94A3B8")}
          >
            <Trash2 size={12} />
          </button>
        </div>

        {expanded ? (
          <ChevronUp size={13} style={{ color: "#64748B", flexShrink: 0 }} />
        ) : (
          <ChevronDown size={13} style={{ color: "#64748B", flexShrink: 0 }} />
        )}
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
            style={{ borderTop: "1px solid #F1F5F9" }}
          >
            <div className="p-4 space-y-3">
              {/* ── TABS MAT / MO+LS / HERR ── */}
              <div className="flex items-center gap-1">
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const Icon = tab.icon;
                  // Totales por tab para badge
                  const total =
                    tab.id === "mat"
                      ? matCost
                      : tab.id === "mo"
                        ? moCost
                        : herrCost;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all"
                      style={{
                        background: active ? tab.bg : "transparent",
                        border: `1px solid ${active ? tab.border : "#E2E8F0"}`,
                        color: active ? tab.color : "#64748B",
                        boxShadow: active ? `0 1px 8px ${tab.bg}` : "none",
                      }}
                    >
                      <Icon size={9} />
                      {tab.label}
                      <span
                        className="text-[9.5px] font-black px-1 py-0.5 rounded"
                        style={{
                          background: active ? tab.border : "#F1F5F9",
                          color: active ? tab.color : "#64748B",
                          fontFamily: MONO,
                        }}
                      >
                        {pesos(total).replace("$ ", "")}
                      </span>
                    </button>
                  );
                })}
                <div className="ml-auto flex items-center gap-1">
                  {/* Botón agregar contextual */}
                  {activeTab === "mat" && (
                    <button
                      onClick={addMat}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
                      style={{
                        background: "rgba(14,165,233,0.08)",
                        border: "1px solid rgba(14,165,233,0.25)",
                        color: "#0EA5E9",
                      }}
                    >
                      <Plus size={8} /> Material
                    </button>
                  )}
                  {activeTab === "mo" && (
                    <button
                      onClick={addMO}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
                      style={{
                        background: "rgba(249,115,22,0.08)",
                        border: "1px solid rgba(249,115,22,0.25)",
                        color: "#F97316",
                      }}
                    >
                      <Plus size={8} /> MO
                    </button>
                  )}
                  {activeTab === "herr" && (
                    <button
                      onClick={addHerr}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
                      style={{
                        background: "rgba(168,85,247,0.08)",
                        border: "1px solid rgba(168,85,247,0.25)",
                        color: "#A855F7",
                      }}
                    >
                      <Plus size={8} /> Herramienta
                    </button>
                  )}
                </div>
              </div>

              {/* ── TABLA MATERIALES ── */}
              {activeTab === "mat" && (
                <div
                  className="rounded-xl overflow-hidden border"
                  style={{ borderColor: "#E2E8F0" }}
                >
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Descripción", w: "auto", a: "left" },
                          { h: "Unidad", w: "60px", a: "center" },
                          { h: "Precio Comercial ($)", w: "120px", a: "right" },
                          { h: "Consumo (insumo/UO)", w: "100px", a: "right" },
                          { h: "Costo Unit. ($/UO)", w: "110px", a: "right" },
                          { h: "", w: "30px", a: "center" },
                        ].map(({ h, w, a }) => (
                          <th
                            key={h || "x"}
                            style={{
                              width: w === "auto" ? undefined : w,
                              minWidth: w === "auto" ? "180px" : w,
                              padding: "5px 8px",
                              textAlign: a as React.CSSProperties["textAlign"],
                              fontSize: "9.5px",
                              fontWeight: 900,
                              letterSpacing: "0.10em",
                              textTransform: "uppercase",
                              color: "#A8B5C8", // legible sobre thead oscuro
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.materiales ?? partida.materiales).map((m, ri) => {
                        const isError = m.consumo <= 0;
                        const isFlash = flashIds.has(m.id);
                        return (
                          <tr
                            key={m.id}
                            style={{
                              background: isError
                                ? "#FFF8F8"
                                : ri % 2 === 0
                                  ? "#FAFBFC"
                                  : "#fff",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                            onMouseEnter={(e) =>
                              !isError &&
                              (e.currentTarget.style.background = "#EEF4FF")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = isError
                                ? "#FFF8F8"
                                : ri % 2 === 0
                                  ? "#FAFBFC"
                                  : "#fff")
                            }
                          >
                            <td style={{ padding: "3px 6px" }}>
                              <div className="flex items-center gap-1">
                                {isError && (
                                  <AlertTriangle
                                    size={8}
                                    style={{ color: "#DC2626", flexShrink: 0 }}
                                  />
                                )}
                                <input
                                  value={m.descripcion}
                                  onChange={(e) =>
                                    updateMat(m.id, {
                                      descripcion: e.target.value,
                                    })
                                  }
                                  style={{
                                    ...si,
                                    textAlign: "left",
                                    color: isError ? "#DC2626" : "#1E3A5F",
                                  }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#0EA5E9")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </div>
                            </td>
                            <td
                              style={{
                                padding: "3px 6px",
                                textAlign: "center",
                              }}
                            >
                              <input
                                value={m.unidad}
                                onChange={(e) =>
                                  updateMat(m.id, { unidad: e.target.value })
                                }
                                style={{
                                  ...si,
                                  textAlign: "center",
                                  width: "48px",
                                }}
                                onFocus={(e) =>
                                  (e.target.style.borderBottomColor = "#0EA5E9")
                                }
                                onBlur={(e) =>
                                  (e.target.style.borderBottomColor =
                                    "transparent")
                                }
                              />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input
                                type="number"
                                value={m.precioComercial}
                                onChange={(e) =>
                                  updateMat(m.id, {
                                    precioComercial: Number(e.target.value),
                                  })
                                }
                                style={{ ...si, width: "100px" }}
                                onFocus={(e) =>
                                  (e.target.style.borderBottomColor = "#0EA5E9")
                                }
                                onBlur={(e) =>
                                  (e.target.style.borderBottomColor =
                                    "transparent")
                                }
                              />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input
                                type="number"
                                step="0.01"
                                value={m.consumo}
                                onChange={(e) =>
                                  updateMat(m.id, {
                                    consumo: Number(e.target.value),
                                  })
                                }
                                style={{
                                  ...si,
                                  width: "76px",
                                  color: isError ? "#DC2626" : "#1E3A5F",
                                }}
                                onFocus={(e) =>
                                  (e.target.style.borderBottomColor = isError
                                    ? "#DC2626"
                                    : "#0EA5E9")
                                }
                                onBlur={(e) =>
                                  (e.target.style.borderBottomColor =
                                    "transparent")
                                }
                              />
                            </td>
                            <td
                              style={{ padding: "3px 8px", textAlign: "right" }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "12.5px",
                                  fontWeight: 700,
                                  color: isFlash ? "#16A34A" : "#0EA5E9",
                                  transition: "color 350ms ease",
                                }}
                              >
                                {pesos(m.costoUnitario ?? 0)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "3px 4px",
                                textAlign: "center",
                              }}
                            >
                              <button
                                onClick={() => removeMat(m.id)}
                                style={{
                                  color: "#94A3B8",
                                  display: "flex",
                                  margin: "0 auto",
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.color = "#DC2626")
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.color = "#94A3B8")
                                }
                              >
                                <Trash2 size={9} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Total materiales */}
                      <tr
                        style={{
                          background: "#0F172A",
                          borderTop: "2px solid #0EA5E9",
                        }}
                      >
                        <td
                          colSpan={4}
                          style={{
                            padding: "5px 8px",
                            fontSize: "9.5px",
                            fontWeight: 900,
                            letterSpacing: "0.10em",
                            textTransform: "uppercase",
                            color: "#0EA5E9",
                          }}
                        >
                          TOTAL MATERIALES
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "12.5px",
                              fontWeight: 900,
                              color: "#0EA5E9",
                            }}
                          >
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
                <div
                  className="rounded-xl overflow-hidden border"
                  style={{ borderColor: "#E2E8F0" }}
                >
                  <div
                    className="flex items-center gap-2 px-3 py-2"
                    style={{
                      background: "rgba(249,115,22,0.06)",
                      borderBottom: "1px solid rgba(249,115,22,0.15)",
                    }}
                  >
                    <AlertTriangle size={10} style={{ color: "#F97316" }} />
                    <span
                      className="text-[9.5px] font-black uppercase tracking-widest"
                      style={{ color: "#F97316" }}
                    >
                      Leyes Sociales incluidas: {(leyesPct * 100).toFixed(0)}%
                      sobre sueldo base (CT · DL 3.500 · Ley 16.744)
                    </span>
                  </div>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Cargo", w: "auto", a: "left" },
                          { h: "Jornada/HD ($)", w: "120px", a: "right" },
                          { h: "Rendim. (HD/UO)", w: "110px", a: "right" },
                          {
                            h: `Costo+LS ${(leyesPct * 100).toFixed(0)}% ($/UO)`,
                            w: "120px",
                            a: "right",
                          },
                          { h: "", w: "30px", a: "center" },
                        ].map(({ h, w, a }) => (
                          <th
                            key={h || "x"}
                            style={{
                              width: w === "auto" ? undefined : w,
                              minWidth: w === "auto" ? "180px" : w,
                              padding: "5px 8px",
                              textAlign: a as React.CSSProperties["textAlign"],
                              fontSize: "9.5px",
                              fontWeight: 900,
                              letterSpacing: "0.10em",
                              textTransform: "uppercase",
                              color: "#A8B5C8", // legible sobre thead oscuro
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.manoObra ?? partida.manoObra).map((m, ri) => {
                        const isError = (m.rendimientoHD ?? 0) <= 0;
                        const isFlash = flashIds.has(m.id);
                        return (
                          <tr
                            key={m.id}
                            style={{
                              background: isError
                                ? "#FFF8F8"
                                : ri % 2 === 0
                                  ? "#FAFBFC"
                                  : "#fff",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                            onMouseEnter={(e) =>
                              !isError &&
                              (e.currentTarget.style.background = "#FFF5ED")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = isError
                                ? "#FFF8F8"
                                : ri % 2 === 0
                                  ? "#FAFBFC"
                                  : "#fff")
                            }
                          >
                            <td style={{ padding: "3px 6px" }}>
                              <div className="flex items-center gap-1">
                                {isError && (
                                  <AlertTriangle
                                    size={8}
                                    style={{ color: "#DC2626", flexShrink: 0 }}
                                  />
                                )}
                                <input
                                  value={m.cargo}
                                  onChange={(e) =>
                                    updateMO(m.id, { cargo: e.target.value })
                                  }
                                  style={{
                                    ...si,
                                    textAlign: "left",
                                    color: isError ? "#DC2626" : "#1E3A5F",
                                  }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#F97316")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </div>
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input
                                type="number"
                                value={m.sueldoDiarioCLP}
                                onChange={(e) =>
                                  updateMO(m.id, {
                                    sueldoDiarioCLP: Number(e.target.value),
                                  })
                                }
                                style={{ ...si, width: "100px" }}
                                onFocus={(e) =>
                                  (e.target.style.borderBottomColor = "#F97316")
                                }
                                onBlur={(e) =>
                                  (e.target.style.borderBottomColor =
                                    "transparent")
                                }
                              />
                            </td>
                            <td style={{ padding: "3px 6px" }}>
                              <input
                                type="number"
                                step="0.01"
                                value={m.rendimientoHD}
                                onChange={(e) =>
                                  updateMO(m.id, {
                                    rendimientoHD: Number(e.target.value),
                                  })
                                }
                                style={{
                                  ...si,
                                  width: "90px",
                                  color: isError ? "#DC2626" : "#1E3A5F",
                                }}
                                onFocus={(e) =>
                                  (e.target.style.borderBottomColor = isError
                                    ? "#DC2626"
                                    : "#F97316")
                                }
                                onBlur={(e) =>
                                  (e.target.style.borderBottomColor =
                                    "transparent")
                                }
                              />
                            </td>
                            <td
                              style={{ padding: "3px 8px", textAlign: "right" }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "12.5px",
                                  fontWeight: 700,
                                  color: isFlash ? "#16A34A" : "#F97316",
                                  transition: "color 350ms ease",
                                }}
                              >
                                {pesos(m.costoUnitario ?? 0)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "3px 4px",
                                textAlign: "center",
                              }}
                            >
                              <button
                                onClick={() => removeMO(m.id)}
                                style={{
                                  color: "#94A3B8",
                                  display: "flex",
                                  margin: "0 auto",
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.color = "#DC2626")
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.color = "#94A3B8")
                                }
                              >
                                <Trash2 size={9} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Total MO */}
                      <tr
                        style={{
                          background: "#0F172A",
                          borderTop: "2px solid #F97316",
                        }}
                      >
                        <td
                          colSpan={3}
                          style={{
                            padding: "5px 8px",
                            fontSize: "9.5px",
                            fontWeight: 900,
                            letterSpacing: "0.10em",
                            textTransform: "uppercase",
                            color: "#F97316",
                          }}
                        >
                          TOTAL MO + LEYES SOCIALES (
                          {(leyesPct * 100).toFixed(0)}%)
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "12.5px",
                              fontWeight: 900,
                              color: "#F97316",
                            }}
                          >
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
                <div
                  className="rounded-xl overflow-hidden border"
                  style={{ borderColor: "#E2E8F0" }}
                >
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Descripción", w: "auto", a: "left" },
                          {
                            h: "Precio Herramienta ($)",
                            w: "130px",
                            a: "right",
                          },
                          { h: "Factor Desgaste", w: "110px", a: "right" },
                          { h: "Costo Unit. ($/UO)", w: "110px", a: "right" },
                          { h: "", w: "30px", a: "center" },
                        ].map(({ h, w, a }) => (
                          <th
                            key={h || "x"}
                            style={{
                              width: w === "auto" ? undefined : w,
                              minWidth: w === "auto" ? "180px" : w,
                              padding: "5px 8px",
                              textAlign: a as React.CSSProperties["textAlign"],
                              fontSize: "9.5px",
                              fontWeight: 900,
                              letterSpacing: "0.10em",
                              textTransform: "uppercase",
                              color: "#A8B5C8", // legible sobre thead oscuro
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(calc.herramientas ?? partida.herramientas).map(
                        (h, ri) => {
                          const isError = h.factorDesgaste <= 0;
                          const isFlash = flashIds.has(h.id);
                          return (
                            <tr
                              key={h.id}
                              style={{
                                background: isError
                                  ? "#FFF8F8"
                                  : ri % 2 === 0
                                    ? "#FAFBFC"
                                    : "#fff",
                                borderBottom: "1px solid #F1F5F9",
                              }}
                              onMouseEnter={(e) =>
                                !isError &&
                                (e.currentTarget.style.background = "#F5F0FF")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.background = isError
                                  ? "#FFF8F8"
                                  : ri % 2 === 0
                                    ? "#FAFBFC"
                                    : "#fff")
                              }
                            >
                              <td style={{ padding: "3px 6px" }}>
                                <input
                                  value={h.descripcion}
                                  onChange={(e) =>
                                    updateHerr(h.id, {
                                      descripcion: e.target.value,
                                    })
                                  }
                                  style={{ ...si, textAlign: "left" }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#A855F7")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>
                              <td style={{ padding: "3px 6px" }}>
                                <input
                                  type="number"
                                  value={h.precioHerramienta}
                                  onChange={(e) =>
                                    updateHerr(h.id, {
                                      precioHerramienta: Number(e.target.value),
                                    })
                                  }
                                  style={{ ...si, width: "110px" }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#A855F7")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>
                              <td style={{ padding: "3px 6px" }}>
                                <input
                                  type="number"
                                  step="0.001"
                                  value={h.factorDesgaste}
                                  onChange={(e) =>
                                    updateHerr(h.id, {
                                      factorDesgaste: Number(e.target.value),
                                    })
                                  }
                                  style={{
                                    ...si,
                                    width: "90px",
                                    color: isError ? "#DC2626" : "#1E3A5F",
                                  }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor = isError
                                      ? "#DC2626"
                                      : "#A855F7")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: MONO,
                                    fontSize: "12.5px",
                                    fontWeight: 700,
                                    color: isFlash ? "#16A34A" : "#A855F7",
                                    transition: "color 350ms ease",
                                  }}
                                >
                                  {pesos(h.costoUnitario ?? 0)}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "3px 4px",
                                  textAlign: "center",
                                }}
                              >
                                <button
                                  onClick={() => removeHerr(h.id)}
                                  style={{
                                    color: "#94A3B8",
                                    display: "flex",
                                    margin: "0 auto",
                                  }}
                                  onMouseEnter={(e) =>
                                    (e.currentTarget.style.color = "#DC2626")
                                  }
                                  onMouseLeave={(e) =>
                                    (e.currentTarget.style.color = "#94A3B8")
                                  }
                                >
                                  <Trash2 size={9} />
                                </button>
                              </td>
                            </tr>
                          );
                        },
                      )}
                      {/* Total herramientas */}
                      <tr
                        style={{
                          background: "#0F172A",
                          borderTop: "2px solid #A855F7",
                        }}
                      >
                        <td
                          colSpan={3}
                          style={{
                            padding: "5px 8px",
                            fontSize: "9.5px",
                            fontWeight: 900,
                            letterSpacing: "0.10em",
                            textTransform: "uppercase",
                            color: "#A855F7",
                          }}
                        >
                          TOTAL HERRAMIENTAS / EQUIPOS
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "12.5px",
                              fontWeight: 900,
                              color: "#A855F7",
                            }}
                          >
                            {pesos(herrCost)}/{partida.unidad}
                          </span>
                        </td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* El desglose Mat/MO/Herr y el PU viven en el encabezado de la
                  partida (barra + cifras) — sin duplicar tarjetas aquí. */}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
