"use client";

/**
 * APU DETALLADO — Análisis de Precios Unitarios
 * NCh 1156 (Estructuración presupuesto) / NCh 353 (mermas) / Leyes Sociales editable
 * Motor: APUEngine.calcularAPUDetallado() — PRESERVADO INTACTO
 * Persistencia: estadoHerramientaService (Firestore verdad · localStorage caché)
 * Leyes sociales: semilla desde configuración económica de dominio versionada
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
  useState,
  useMemo,
  startTransition,
  useEffect,
  useCallback,
} from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  ChevronLeft,
  FileDown,
  Calculator,
  BookOpen,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ArrowRight,
  AlertTriangle,
  Wrench,
  Users,
  Package,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  APUEngine,
  LEYES_SOCIALES_PCT,
  LEYES_SOCIALES,
  type APUDetallado,
  type MaterialAPU,
  type ManoObraAPU,
  type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import { enviarAPUAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import { enviarAPUAItemizado } from "@/lib/services/apuItemizadoBridge";
import { toast } from "sonner";
import { useProGate } from "@/hooks/useProGate";
import RecursoPicker from "@/components/engineering/presupuesto/RecursoPicker";
import type { Resource, ResourceCategory } from "@/types/apu";

// ── Utilidades ────────────────────────────────────────────────────────────────

let _uidCtr = 0;
function uid() {
  return `item_${++_uidCtr}`;
}

// ── Sub-componente: encabezado de sección (flujo guiado 1→2→3) ────────────────

function SectionHeader({
  step,
  title,
  hint,
}: {
  step: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 pt-4 pb-1 px-1">
      <span
        className="w-5 h-5 rounded-full flex items-center justify-center text-[10.5px] font-black flex-shrink-0"
        style={{ background: "#1E3A5F", color: "#fff" }}
      >
        {step}
      </span>
      <h2
        className="text-[12.5px] font-black uppercase tracking-widest"
        style={{ color: "#1E3A5F" }}
      >
        {title}
      </h2>
      {hint && (
        <span
          className="text-[10.5px] font-semibold truncate"
          style={{ color: "#64748B" }}
        >
          {hint}
        </span>
      )}
    </div>
  );
}

function newMaterial(): MaterialAPU {
  return {
    id: uid(),
    descripcion: "Material",
    unidad: "m2",
    precioComercial: 5000,
    consumo: 1,
  };
}
function newManoObra(): ManoObraAPU {
  // Jornada $45.000, rendimiento 0.10 HD/UO (≈10 UO por jornada)
  return {
    id: uid(),
    cargo: "Maestro 1ª Categoría",
    sueldoDiarioCLP: 45000,
    rendimientoHD: 0.1,
  };
}
function newHerramienta(): HerramientaAPU {
  return {
    id: uid(),
    descripcion: "Herramienta",
    precioHerramienta: 50000,
    factorDesgaste: 0.01,
  };
}

function partidaVacia(n: number): APUDetallado {
  return {
    id: uid(),
    codigo: `1.${n}`,
    descripcion: `Partida ${n}`,
    unidad: "m2",
    cantidad: 100,
    materiales: [newMaterial()],
    manoObra: [newManoObra()],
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

function PartidaCard({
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

// ════════════════════════════════════════════════════════════════════════════
//  PÁGINA PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

/** Estado persistido de la herramienta APU (versionado + auditoría). */
interface EstadoAPU {
  partidas: APUDetallado[];
  /** Factor de leyes sociales DECIMAL — semilla desde la config de dominio. */
  leyesPct: number;
}

const ESTADO_APU_DEFAULT: EstadoAPU = {
  partidas: [partidaVacia(1)],
  leyesPct: LEYES_SOCIALES_PCT,
};

export default function APUPage() {
  // "" = Todas (sin filtro). Antes el default era "1" y los botones de
  // capítulo solo cambiaban el resaltado visual — no filtraban realmente la
  // lista de partidas (bug: filtro decorativo que no filtraba nada, y con
  // "1" fijo de entrada las partidas de otros capítulos quedaban ocultas
  // sin que hubiera forma de volver a verlas). Ahora "Todas" es el estado
  // inicial real y el filtro sí se aplica a la lista renderizada.
  const [capituloFiltro, setCapituloFiltro] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [flashGlobal, setFlashGlobal] = useState(false);
  const [recursoPicker, setRecursoPicker] = useState<{
    open: boolean;
    type: ResourceCategory | null;
    partidaId: string | null;
  }>({ open: false, type: null, partidaId: null });

  // ── Proyecto activo + persistencia (Firestore verdad · localStorage caché) ──
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const { estado, setEstado, version } = useEstadoHerramienta<EstadoAPU>(
    proyectoId,
    "apu",
    ESTADO_APU_DEFAULT,
  );

  const partidas = estado.partidas?.length
    ? estado.partidas
    : ESTADO_APU_DEFAULT.partidas;
  const leyesPct =
    estado.leyesPct > 0 ? estado.leyesPct : ESTADO_APU_DEFAULT.leyesPct;

  // Setters con la firma previa — la persistencia vive en el servicio
  const setPartidas = useCallback(
    (u: APUDetallado[] | ((p: APUDetallado[]) => APUDetallado[])) =>
      setEstado(
        (prev) => ({
          ...prev,
          partidas:
            typeof u === "function"
              ? u(
                  prev.partidas?.length
                    ? prev.partidas
                    : ESTADO_APU_DEFAULT.partidas,
                )
              : u,
        }),
        "Edición de partidas APU",
      ),
    [setEstado],
  );
  const setLeyesPct = useCallback(
    (v: number) =>
      setEstado(
        (prev) => ({ ...prev, leyesPct: v }),
        "Ajuste del factor de leyes sociales",
      ),
    [setEstado],
  );

  // Semilla de leyes sociales desde la configuración económica de dominio
  // (solo si el proyecto aún no tiene estado APU guardado).
  useEffect(() => {
    if (!proyectoId || version > 0) return;
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then((cfg) => {
      if (!cancelado && cfg.leyesSocialesPct > 0) {
        setEstado((prev) => ({ ...prev, leyesPct: cfg.leyesSocialesPct }));
      }
    });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, version, setEstado]);

  // ── Totales globales (MOTOR INTACTO) ──────────────────────────────────────
  const totales = useMemo(() => {
    const calcds = partidas.map((p) =>
      APUEngine.calcularAPUDetallado(p, leyesPct),
    );
    const costoDirecto = calcds.reduce((s, c) => s + (c.totalNeto ?? 0), 0);
    const totalMat = calcds.reduce(
      (s, c) =>
        s +
        (c.costoMateriales ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const totalMO = calcds.reduce(
      (s, c) =>
        s +
        (c.costoManoObra ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const totalHerr = calcds.reduce(
      (s, c) =>
        s +
        (c.costoHerramientas ?? 0) *
          (partidas.find((p) => p.id === (c as APUDetallado).id)?.cantidad ??
            0),
      0,
    );
    const pctMat = costoDirecto > 0 ? (totalMat / costoDirecto) * 100 : 0;
    const pctMO = costoDirecto > 0 ? (totalMO / costoDirecto) * 100 : 0;
    const pctHerr = costoDirecto > 0 ? (totalHerr / costoDirecto) * 100 : 0;
    return {
      costoDirecto,
      n: partidas.length,
      totalMat,
      totalMO,
      totalHerr,
      pctMat,
      pctMO,
      pctHerr,
    };
  }, [partidas, leyesPct]);

  // Partidas visibles según el filtro de capítulo NCh 1156 ("" = Todas).
  const partidasVisibles = useMemo(
    () =>
      capituloFiltro
        ? partidas.filter(
            (p) => (p.codigo || "").split(".")[0] === capituloFiltro,
          )
        : partidas,
    [partidas, capituloFiltro],
  );

  const addPartida = () => {
    startTransition(() =>
      setPartidas((prev) => {
        // Si hay un filtro de capítulo activo, la nueva partida nace en ese
        // capítulo (para que aparezca en la vista filtrada actual) con un
        // correlativo propio dentro de ese capítulo.
        if (capituloFiltro) {
          const enCapitulo = prev.filter(
            (p) => (p.codigo || "").split(".")[0] === capituloFiltro,
          ).length;
          return [
            ...prev,
            {
              ...partidaVacia(prev.length + 1),
              codigo: `${capituloFiltro}.${enCapitulo + 1}`,
            },
          ];
        }
        return [...prev, partidaVacia(prev.length + 1)];
      }),
    );
    setFlashGlobal(true);
    setTimeout(() => setFlashGlobal(false), 420);
  };

  const handleSelectRecurso = (resource: Resource) => {
    if (!recursoPicker.partidaId) return;
    setPartidas((prev) =>
      prev.map((p) => {
        if (p.id !== recursoPicker.partidaId) return p;
        if (resource.categoria === "MATERIAL") {
          return {
            ...p,
            materiales: [
              ...p.materiales,
              {
                id: uid(),
                descripcion: resource.descripcion,
                unidad: resource.unidad,
                precioComercial: resource.precioBase,
                consumo: 1,
              },
            ],
          };
        }
        if (resource.categoria === "MANO_OBRA") {
          return {
            ...p,
            manoObra: [
              ...p.manoObra,
              {
                id: uid(),
                cargo: resource.descripcion,
                sueldoDiarioCLP: resource.precioBase,
                rendimientoHD: 1,
              },
            ],
          };
        }
        if (resource.categoria === "EQUIPO") {
          return {
            ...p,
            herramientas: [
              ...p.herramientas,
              {
                id: uid(),
                descripcion: resource.descripcion,
                precioHerramienta: resource.precioBase,
                factorDesgaste: 0.01,
              },
            ],
          };
        }
        return p;
      }),
    );
    setRecursoPicker({ open: false, type: null, partidaId: null });
  };

  const removePartida = (id: string) =>
    startTransition(() =>
      setPartidas((prev) => prev.filter((p) => p.id !== id)),
    );
  const updatePartida = useCallback(
    (p: APUDetallado) =>
      startTransition(() =>
        setPartidas((prev) => prev.map((x) => (x.id === p.id ? p : x))),
      ),
    [setPartidas],
  );

  // ── Export PDF (INTACTO) ──────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(22, 163, 74);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("ANÁLISIS DE PRECIOS UNITARIOS (APU)", 105, 28, {
      align: "center",
    });
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `NCh 1156 — Estructuración presupuesto · Leyes Sociales ${(leyesPct * 100).toFixed(0)}% (CT · DL 3.500 · Ley 16.744)`,
      105,
      38,
      { align: "center" },
    );

    let y = 50;
    for (const p of partidas) {
      const c = APUEngine.calcularAPUDetallado(p, leyesPct);
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text(`${p.codigo} — ${p.descripcion} (${p.unidad})`, 14, y);
      y += 5;

      autoTable(doc, {
        startY: y,
        head: [["Ítem", "Descripción", "Precio/Rend.", "Costo Unit."]],
        body: [
          ...c.materiales.map((m) => [
            "Material",
            m.descripcion,
            `$${m.precioComercial} × ${m.consumo}`,
            `$${(m.costoUnitario ?? 0).toFixed(0)}`,
          ]),
          ...c.manoObra.map((m) => [
            "MO+LS",
            m.cargo,
            `$${m.sueldoDiarioCLP} × ${m.rendimientoHD} HD`,
            `$${(m.costoUnitario ?? 0).toFixed(0)}`,
          ]),
          ...c.herramientas.map((h) => [
            "Herr.",
            h.descripcion,
            `fac.${h.factorDesgaste}`,
            `$${(h.costoUnitario ?? 0).toFixed(0)}`,
          ]),
          [
            "",
            "",
            "PRECIO UNITARIO =",
            `$${(c.precioUnitario ?? 0).toFixed(0)}`,
          ],
          [
            "",
            `Cant: ${p.cantidad} ${p.unidad}`,
            "TOTAL NETO =",
            `$${(c.totalNeto ?? 0).toFixed(0)}`,
          ],
        ],
        styles: { fontSize: 7, textColor: [30, 30, 40] },
        headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
      });
      y =
        ((doc as unknown as { lastAutoTable?: { finalY: number } })
          .lastAutoTable?.finalY ?? y) + 8;
      if (y > 240) {
        doc.addPage();
        y = 20;
      }
    }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(22, 163, 74);
    doc.text(`COSTO DIRECTO TOTAL: ${pesos(totales.costoDirecto)}`, 14, y + 8);
    doc.save("APU_Detallado.pdf");
  }, [partidas, totales, leyesPct]);

  // ── Factor Leyes Sociales: setter con clamp 40%–85% + flash global ─────────
  // Rango: 40% mínimo (solo cargas legales + feriado, sin gratificación completa)
  //        85% máximo (obra pesada con muchos días no productivos)
  // ⚠️ Valores < 60% son sub-valuación — solo usar bajo justificación explícita.
  const onChangeLeyes = (pctEntero: number) => {
    const clamped = Math.min(
      Math.round(LEYES_SOCIALES.max * 100),
      Math.max(
        Math.round(LEYES_SOCIALES.minAcademico * 100),
        isNaN(pctEntero) ? Math.round(LEYES_SOCIALES.default * 100) : pctEntero,
      ),
    );
    setLeyesPct(clamped / 100);
    setFlashGlobal(true);
    setTimeout(() => setFlashGlobal(false), 420);
  };

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div
      className="min-h-screen pb-40"
      style={{ background: "#EDF1F6", fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* ══ TOPBAR — sticky Blueprint Glass ══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{
          height: "52px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <Link
            href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
            className="flex items-center gap-1 text-[10.5px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "#1E3A5F" }}
          >
            <ChevronLeft size={11} /> Presupuesto
          </Link>
          <span style={{ color: "#94A3B8", fontSize: "10.5px" }}>/</span>
          <div className="flex items-center gap-1.5">
            <Calculator size={11} style={{ color: "#16A34A" }} />
            <span
              className="text-[12.5px] font-black"
              style={{ color: "#1E3A5F" }}
            >
              APU Detallado
            </span>
            <span
              className="text-[9.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{ background: "rgba(22,163,74,0.10)", color: "#15803D" }}
            >
              NCh 1156 · NCh 353
            </span>
          </div>
        </div>

        {/* Costo Directo — única cifra en el topbar (el detalle vive en el Resumen) */}
        <div className="hidden md:flex items-baseline gap-2 ml-auto">
          <span
            className="text-[9.5px] font-black uppercase tracking-widest"
            style={{ color: "#64748B" }}
          >
            Costo Directo
          </span>
          <span
            style={{
              color: "#16A34A",
              fontFamily: MONO,
              fontSize: "12px",
              fontWeight: 900,
            }}
          >
            {pesos(totales.costoDirecto)}
          </span>
        </div>

        {/* Acción única del topbar — agregar partidas vive junto a la lista */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => requirePro(exportarPDF, "pdfExport")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}
          >
            <FileDown size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">
        {/* ════════════════════════════════════════════════════════════════════
            PASO 1 — Parámetros del análisis (Factor LS + clasificación NCh 1156)
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="1"
          title="Parámetros del análisis"
          hint="El Factor LS aplica a toda la mano de obra · la clasificación define el código de cada partida"
        />
        <div
          className="rounded-xl border px-4 py-3 space-y-3"
          style={{ background: "#fff", borderColor: "#E2E8F0" }}
        >
          {/* Factor Leyes Sociales — único punto de edición */}
          <div className="flex items-center gap-3 flex-wrap">
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg"
              title="Leyes Sociales = AFP (10%) + Salud (7%) + Seg.Cesantía (2.4%) + Mutual (1–3.4%) + Gratificación (25%) + Feriado (6.2%) + Aguinaldo (8.3%) + No Productivos (9–19%). Total real: 60%–85%. Fuente: CChC / ONDAC / MINVU 2024."
              style={{
                background: flashGlobal
                  ? "rgba(22,163,74,0.12)"
                  : "rgba(249,115,22,0.07)",
                border: `1px solid ${flashGlobal ? "rgba(22,163,74,0.35)" : "rgba(249,115,22,0.22)"}`,
                transition: "all 350ms ease",
              }}
            >
              <Users
                size={11}
                style={{ color: flashGlobal ? "#16A34A" : "#F97316" }}
              />
              <span
                className="text-[9.5px] font-black uppercase tracking-widest"
                style={{ color: "#64748B" }}
              >
                Factor Leyes Sociales
              </span>
              <input
                type="number"
                min={Math.round(LEYES_SOCIALES.minAcademico * 100)}
                max={Math.round(LEYES_SOCIALES.max * 100)}
                step={5}
                value={Math.round(leyesPct * 100)}
                onChange={(e) => onChangeLeyes(Number(e.target.value))}
                className="text-[12.5px] font-black text-center rounded focus:outline-none"
                style={{
                  width: "44px",
                  background:
                    leyesPct < LEYES_SOCIALES.minProfesional
                      ? "#FFF7ED"
                      : "#fff",
                  border: `1px solid ${leyesPct < LEYES_SOCIALES.minProfesional ? "#FDBA74" : "#E2E8F0"}`,
                  color: flashGlobal
                    ? "#16A34A"
                    : leyesPct < LEYES_SOCIALES.minProfesional
                      ? "#EA580C"
                      : "#F97316",
                  fontFamily: MONO,
                  transition: "all 350ms ease",
                }}
              />
              <span
                className="text-[10.5px] font-black"
                style={{ color: "#64748B" }}
              >
                %
              </span>
            </div>
            <span
              className="text-[10.5px] font-semibold"
              style={{
                color:
                  leyesPct < LEYES_SOCIALES.minProfesional
                    ? "#EA580C"
                    : "#64748B",
              }}
            >
              {leyesPct < LEYES_SOCIALES.minProfesional
                ? "⚠️ Bajo el mínimo profesional (60%) — solo análisis académico"
                : "AFP + Salud + Gratificación + Feriado · CChC 2024 · CT · DL 3.500 · Ley 16.744"}
            </span>
          </div>

          {/* Clasificación NCh 1156 */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[9.5px] font-black uppercase tracking-widest mr-1"
              style={{ color: "#64748B" }}
            >
              Capítulo NCh 1156:
            </span>
            <button
              onClick={() => setCapituloFiltro("")}
              className="px-2.5 py-1 rounded-lg text-[9.5px] font-black uppercase tracking-wider border transition-all hover:scale-105"
              style={{
                background: !capituloFiltro ? "rgba(45,107,228,0.10)" : "#F8FAFC",
                border: `1px solid ${!capituloFiltro ? "rgba(45,107,228,0.30)" : "#E2E8F0"}`,
                color: !capituloFiltro ? "#2D6BE4" : "#64748B",
              }}
            >
              Todas
            </button>
            {CAPITULOS_NCH1156.map((c) => {
              const active = capituloFiltro === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCapituloFiltro(c.id)}
                  className="px-2.5 py-1 rounded-lg text-[9.5px] font-black uppercase tracking-wider border transition-all hover:scale-105"
                  style={{
                    background: active ? "rgba(45,107,228,0.10)" : "#F8FAFC",
                    border: `1px solid ${active ? "rgba(45,107,228,0.30)" : "#E2E8F0"}`,
                    color: active ? "#2D6BE4" : "#64748B",
                  }}
                >
                  {c.id}. {c.nombre}
                </button>
              );
            })}
            <span className="text-[9.5px] ml-1" style={{ color: "#94A3B8" }}>
              El código de cada partida inicia con el número del capítulo (ej:
              1.1, 2.3…) — filtra la lista de abajo por capítulo.
            </span>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            PASO 2 — Partidas APU
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="2"
          title="Partidas APU"
          hint={
            capituloFiltro
              ? `Mostrando ${partidasVisibles.length} de ${totales.n} partidas (Cap. ${capituloFiltro}) · cada una con Materiales / MO+LS / Herramientas`
              : `${totales.n} partida${totales.n !== 1 ? "s" : ""} · cada una con Materiales / MO+LS / Herramientas`
          }
        />
        {partidasVisibles.length === 0 && (
          <div
            className="rounded-xl border px-5 py-4 text-center text-[11px] font-semibold"
            style={{
              borderColor: "#E2E8F0",
              color: "#64748B",
              background: "#F8FAFC",
            }}
          >
            Sin partidas en este capítulo. Usa “Agregar Partida APU” para crear
            una o selecciona “Todas” para ver el resto.
          </div>
        )}
        {partidasVisibles.map((p) => (
          <PartidaCard
            key={p.id}
            partida={p}
            leyesPct={leyesPct}
            proyectoId={proyectoId ?? null}
            onUpdate={updatePartida}
            onRemove={() => removePartida(p.id)}
            onOpenRecursoPicker={(partidaId, type) =>
              setRecursoPicker({ open: true, type, partidaId })
            }
          />
        ))}

        {/* ══ BOTONES ACCIÓN ═══════════════════════════════════════════════════ */}
        <div className="flex gap-3">
          <button
            onClick={addPartida}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[12.5px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(22,163,74,0.06)",
              border: "1.5px dashed rgba(22,163,74,0.35)",
              color: "#16A34A",
            }}
          >
            <Plus size={14} /> Agregar Partida APU
          </button>
          <button
            onClick={() => setPickerOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-4 rounded-2xl transition-all hover:scale-[1.01] text-[12.5px] font-black uppercase tracking-wider"
            style={{
              background: "rgba(45,107,228,0.06)",
              border: "1.5px dashed rgba(45,107,228,0.30)",
              color: "#2D6BE4",
            }}
            title="Importar APU pre-calculado del Catálogo Maestro"
          >
            <BookOpen size={14} /> Desde Catálogo
          </button>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            PASO 3 — RESUMEN APU (única fuente de totales y composición)
        ══════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="3"
          title="Resumen del análisis"
          hint="Composición Mat/MO/Herr y Costo Directo total"
        />
        <div
          className="rounded-xl overflow-hidden border"
          style={{ borderColor: "#1E3A5F" }}
        >
          {/* Barra título */}
          <div
            className="flex items-center justify-between px-5 py-3"
            style={{ background: "#0F172A" }}
          >
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "#16A34A" }} />
              <span
                className="text-[11.5px] font-black uppercase tracking-widest"
                style={{ color: "#A8B5C8" }}
              >
                Resumen APU · NCh 1156 / NCh 353
              </span>
            </div>
            <span
              className="text-[10.5px] font-bold"
              style={{ color: "#94A3B8" }}
            >
              {totales.n} partida{totales.n !== 1 ? "s" : ""} · LS{" "}
              {(leyesPct * 100).toFixed(0)}%
            </span>
          </div>

          {/* Tabla oscura */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {[
                {
                  label: "Materiales",
                  val: pesos(totales.totalMat),
                  sub: `${totales.pctMat.toFixed(1)}% del costo directo`,
                  color: "#0EA5E9",
                },
                {
                  label: "Mano de Obra + LS",
                  val: pesos(totales.totalMO),
                  sub: `${totales.pctMO.toFixed(1)}% · LS ${(leyesPct * 100).toFixed(0)}% incluido`,
                  color: "#F97316",
                },
                {
                  label: "Herramientas",
                  val: pesos(totales.totalHerr),
                  sub: `${totales.pctHerr.toFixed(1)}% del costo directo`,
                  color: "#A855F7",
                },
              ].map(({ label, val, sub, color }) => (
                <tr key={label} style={{ borderBottom: "1px solid #1E2D4A" }}>
                  <td
                    style={{
                      padding: "6px 20px",
                      fontSize: "11.5px",
                      color: "#A8B5C8",
                    }}
                  >
                    {label}
                  </td>
                  <td
                    style={{
                      padding: "6px 20px",
                      textAlign: "right",
                      fontFamily: MONO,
                      fontSize: "12.5px",
                      fontWeight: 700,
                      color,
                    }}
                  >
                    {val}
                  </td>
                  <td
                    style={{
                      padding: "6px 16px",
                      fontSize: "10.5px",
                      color: "#94A3B8",
                    }}
                  >
                    {sub}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom-line hero */}
          <div
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-5"
            style={{
              background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
            }}
          >
            {/* Izquierda: descripción */}
            <div>
              <p
                className="text-[10.5px] font-black uppercase tracking-widest mb-0.5"
                style={{ color: "#94A3B8" }}
              >
                ANÁLISIS DE PRECIOS UNITARIOS
              </p>
              <p
                className="text-[10.5px] font-semibold"
                style={{ color: "#94A3B8" }}
              >
                NCh 1156 — Leyes Sociales {(leyesPct * 100).toFixed(0)}% (CT ·
                DL 3.500 · Ley 16.744)
              </p>
            </div>

            {/* Centro: barras % visuales */}
            <div className="flex flex-col gap-2 w-52">
              {[
                { label: "MAT", pct: totales.pctMat, color: "#0EA5E9" },
                { label: "MO+LS", pct: totales.pctMO, color: "#F97316" },
                { label: "HERR", pct: totales.pctHerr, color: "#A855F7" },
              ].map(({ label, pct, color }) => (
                <div key={label} className="flex items-center gap-2">
                  <span
                    style={{
                      fontFamily: MONO,
                      fontSize: "9.5px",
                      fontWeight: 900,
                      color: "#94A3B8",
                      width: "36px",
                      flexShrink: 0,
                    }}
                  >
                    {label}
                  </span>
                  <div
                    className="flex-1 h-1.5 rounded-full overflow-hidden"
                    style={{ background: "#1E2D4A" }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        background: color,
                        height: "100%",
                        transition: "width 500ms",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: MONO,
                      fontSize: "9.5px",
                      fontWeight: 900,
                      color,
                      width: "28px",
                      flexShrink: 0,
                      textAlign: "right",
                    }}
                  >
                    {pct.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Derecha: Costo Directo Total — HERO METRIC */}
            <div className="text-right">
              <p
                className="text-[10.5px] font-black uppercase tracking-widest mb-0.5"
                style={{ color: "#94A3B8" }}
              >
                COSTO DIRECTO TOTAL
              </p>
              <p
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(20px, 2.5vw, 28px)",
                  fontWeight: 900,
                  letterSpacing: "-0.01em",
                  color: "#16A34A",
                  textShadow: "0 0 20px rgba(22,163,74,0.30)",
                }}
              >
                {pesos(totales.costoDirecto)}
              </p>
              <p
                className="text-[10.5px] mt-1"
                style={{ color: "#94A3B8", fontFamily: MONO }}
              >
                {totales.n} partida{totales.n !== 1 ? "s" : ""} · Mat+MO+Herr
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* fin px-4 */}

      {/* ══ CATÁLOGO PICKER (INTACTO) ═══════════════════════════════════════════ */}
      {pickerOpen && (
        <CatalogoPicker
          mode="apu"
          onSelectAPU={(apu) => {
            startTransition(() => setPartidas((prev) => [...prev, apu]));
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {recursoPicker.open && recursoPicker.type && (
        <RecursoPicker
          categoria={recursoPicker.type}
          onSelect={handleSelectRecurso}
          onClose={() =>
            setRecursoPicker({ open: false, type: null, partidaId: null })
          }
        />
      )}
    </div>
  );
}
