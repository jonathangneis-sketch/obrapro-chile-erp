"use client";

/**
 * ANÁLISIS MATRICIAL 2D — Pórticos y Reticulados (Método de Rigidez Directa)
 * Editor de nodos/elementos/cargas + visualización SVG + resolución mediante
 * MotorAnalisisMatricial2D (src/lib/engines/analisisMatricial.ts).
 */

import React, { useState, useMemo } from "react";
import { Boxes, Plus, Trash2, Play, TriangleAlert, Sparkles } from "lucide-react";

import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  EngineeringPageShell,
  EngSelect,
  ResultTable,
  type EngineeringTab,
} from "@/components/engineering/EngineeringPageShell";
import {
  AnalisisMatricialSVG,
  type ModoVisualMatricial,
} from "@/components/engineering/estructural/AnalisisMatricialSVG";
import {
  MotorAnalisisMatricial2D,
  type TipoElementoMatricial,
  type NodoMatricial,
  type ElementoMatricial,
  type CargaNodalMatricial,
  type CargaDistribuidaMatricial,
  type ResultadoAnalisisMatricial,
} from "@/lib/engines/analisisMatricial";

// ── Estado persistido ─────────────────────────────────────────────────────

interface EstadoMatricial {
  tab: "editor" | "resultados";
  tipoModelo: TipoElementoMatricial;
  nodos: NodoMatricial[];
  elementos: ElementoMatricial[];
  cargasNodales: CargaNodalMatricial[];
  cargasDistribuidas: CargaDistribuidaMatricial[];
}

const INITIAL_STATE: EstadoMatricial = {
  tab: "editor",
  tipoModelo: "portico",
  nodos: [],
  elementos: [],
  cargasNodales: [],
  cargasDistribuidas: [],
};

const PRESET_PORTICO: Pick<EstadoMatricial, "nodos" | "elementos" | "cargasNodales" | "cargasDistribuidas"> = {
  nodos: [
    { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
    { id: 2, x: 0, y: 3, restrFx: false, restrFy: false, restrMz: false },
    { id: 3, x: 5, y: 3, restrFx: false, restrFy: false, restrMz: false },
    { id: 4, x: 5, y: 0, restrFx: true, restrFy: true, restrMz: true },
  ],
  elementos: [
    { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: 23500, A_cm2: 900, I_cm4: 67500 },
    { id: 2, nodoI: 2, nodoJ: 3, tipo: "portico", E_MPa: 23500, A_cm2: 1000, I_cm4: 133333 },
    { id: 3, nodoI: 3, nodoJ: 4, tipo: "portico", E_MPa: 23500, A_cm2: 900, I_cm4: 67500 },
  ],
  cargasNodales: [{ nodoId: 2, Fx: 8 }],
  cargasDistribuidas: [{ elementoId: 2, wy: -12 }],
};

const PRESET_CERCHA: Pick<EstadoMatricial, "nodos" | "elementos" | "cargasNodales" | "cargasDistribuidas"> = {
  nodos: [
    { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
    { id: 2, x: 4, y: 0, restrFx: false, restrFy: true, restrMz: false },
    { id: 3, x: 2, y: 3, restrFx: false, restrFy: false, restrMz: false },
  ],
  elementos: [
    { id: 1, nodoI: 1, nodoJ: 3, tipo: "reticulado", E_MPa: 200000, A_cm2: 10, I_cm4: 0 },
    { id: 2, nodoI: 2, nodoJ: 3, tipo: "reticulado", E_MPa: 200000, A_cm2: 10, I_cm4: 0 },
  ],
  cargasNodales: [{ nodoId: 3, Fy: -15 }],
  cargasDistribuidas: [],
};

const TABS: EngineeringTab[] = [
  { id: "editor", label: "✏️ Editor del Modelo" },
  { id: "resultados", label: "📊 Resultados" },
];

// ── Helpers UI ────────────────────────────────────────────────────────────

function Celda({
  value,
  onChange,
  type = "number",
  width = "w-full",
}: {
  value: string | number;
  onChange: (v: string) => void;
  type?: "number" | "text";
  width?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      step="any"
      className={`${width} px-2 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors`}
    />
  );
}

function Checkbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
    />
  );
}

function KPI({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-2xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <p className="text-[10px] font-black uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1">{label}</p>
      <div className="flex items-baseline gap-1">
        <p className="text-xl font-black leading-tight font-mono text-[var(--text-primary)]">{value}</p>
        {unit && <span className="text-[10px] text-[var(--text-muted)] font-bold">{unit}</span>}
      </div>
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────

export default function AnalisisMatricialPage() {
  const { proyecto, proyectoId } = useProyectoActivo();
  const { estado, setEstado, guardando, version, cargando } = useEstadoHerramienta<EstadoMatricial>(
    proyectoId,
    "estructural-matricial",
    INITIAL_STATE,
  );

  const [resultado, setResultado] = useState<ResultadoAnalisisMatricial | null>(null);
  const [errorAnalisis, setErrorAnalisis] = useState<string | null>(null);
  const [modoVisual, setModoVisual] = useState<ModoVisualMatricial>("estructura");

  const update = <K extends keyof EstadoMatricial>(k: K, v: EstadoMatricial[K]) => {
    setEstado((prev) => ({ ...prev, [k]: v }));
    setResultado(null);
  };

  const siguienteIdNodo = useMemo(
    () => (estado.nodos.length ? Math.max(...estado.nodos.map((n) => n.id)) + 1 : 1),
    [estado.nodos],
  );
  const siguienteIdElemento = useMemo(
    () => (estado.elementos.length ? Math.max(...estado.elementos.map((e) => e.id)) + 1 : 1),
    [estado.elementos],
  );

  // ── Acciones: nodos ──────────────────────────────────────────────────
  const agregarNodo = () => {
    update("nodos", [
      ...estado.nodos,
      { id: siguienteIdNodo, x: 0, y: 0, restrFx: false, restrFy: false, restrMz: false },
    ]);
  };
  const actualizarNodo = (id: number, campo: keyof NodoMatricial, valor: number | boolean) => {
    update(
      "nodos",
      estado.nodos.map((n) => (n.id === id ? { ...n, [campo]: valor } : n)),
    );
  };
  const eliminarNodo = (id: number) => {
    update("nodos", estado.nodos.filter((n) => n.id !== id));
    update("elementos", estado.elementos.filter((e) => e.nodoI !== id && e.nodoJ !== id));
    update("cargasNodales", estado.cargasNodales.filter((c) => c.nodoId !== id));
  };

  // ── Acciones: elementos ──────────────────────────────────────────────
  const agregarElemento = () => {
    if (estado.nodos.length < 2) return;
    update("elementos", [
      ...estado.elementos,
      {
        id: siguienteIdElemento,
        nodoI: estado.nodos[0].id,
        nodoJ: estado.nodos[1].id,
        tipo: estado.tipoModelo,
        E_MPa: estado.tipoModelo === "portico" ? 23500 : 200000,
        A_cm2: estado.tipoModelo === "portico" ? 900 : 10,
        I_cm4: estado.tipoModelo === "portico" ? 67500 : 0,
      },
    ]);
  };
  const actualizarElemento = (id: number, campo: keyof ElementoMatricial, valor: number) => {
    update(
      "elementos",
      estado.elementos.map((e) => (e.id === id ? { ...e, [campo]: valor } : e)),
    );
  };
  const eliminarElemento = (id: number) => {
    update("elementos", estado.elementos.filter((e) => e.id !== id));
    update("cargasDistribuidas", estado.cargasDistribuidas.filter((c) => c.elementoId !== id));
  };

  // ── Acciones: cargas ──────────────────────────────────────────────────
  const agregarCargaNodal = () => {
    if (estado.nodos.length === 0) return;
    update("cargasNodales", [...estado.cargasNodales, { nodoId: estado.nodos[0].id, Fx: 0, Fy: 0, Mz: 0 }]);
  };
  const actualizarCargaNodal = (idx: number, campo: keyof CargaNodalMatricial, valor: number) => {
    update(
      "cargasNodales",
      estado.cargasNodales.map((c, i) => (i === idx ? { ...c, [campo]: valor } : c)),
    );
  };
  const eliminarCargaNodal = (idx: number) => {
    update("cargasNodales", estado.cargasNodales.filter((_, i) => i !== idx));
  };

  const agregarCargaDistribuida = () => {
    if (estado.elementos.length === 0) return;
    update("cargasDistribuidas", [
      ...estado.cargasDistribuidas,
      { elementoId: estado.elementos[0].id, wx: 0, wy: -10 },
    ]);
  };
  const actualizarCargaDistribuida = (idx: number, campo: keyof CargaDistribuidaMatricial, valor: number) => {
    update(
      "cargasDistribuidas",
      estado.cargasDistribuidas.map((c, i) => (i === idx ? { ...c, [campo]: valor } : c)),
    );
  };
  const eliminarCargaDistribuida = (idx: number) => {
    update("cargasDistribuidas", estado.cargasDistribuidas.filter((_, i) => i !== idx));
  };

  // ── Cambiar tipo de modelo (limpia elementos incompatibles) ────────────
  const cambiarTipoModelo = (tipo: TipoElementoMatricial) => {
    setEstado((prev) => ({
      ...prev,
      tipoModelo: tipo,
      elementos: [],
      cargasDistribuidas: [],
    }));
    setResultado(null);
  };

  const cargarPreset = (preset: typeof PRESET_PORTICO, tipo: TipoElementoMatricial) => {
    setEstado((prev) => ({ ...prev, tipoModelo: tipo, tab: "editor", ...preset }));
    setResultado(null);
    setErrorAnalisis(null);
  };

  // ── Resolver ─────────────────────────────────────────────────────────
  const analizar = () => {
    setErrorAnalisis(null);
    try {
      const r = MotorAnalisisMatricial2D.resolver({
        nodos: estado.nodos,
        elementos: estado.elementos,
        cargasNodales: estado.cargasNodales,
        cargasDistribuidas: estado.cargasDistribuidas,
      });
      setResultado(r);
      update("tab", "resultados");
    } catch (e) {
      setResultado(null);
      setErrorAnalisis(e instanceof Error ? e.message : "Error al resolver el modelo.");
    }
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
        <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] text-[var(--text-muted)] font-bold">Cargando modelo...</p>
      </div>
    );
  }

  return (
    <EngineeringPageShell
      proyectoId={proyectoId!}
      titulo="Análisis Matricial 2D"
      normativa="Método de Rigidez Directa — Pórticos y Reticulados"
      icon={Boxes}
      accent="#64748b"
      nombreProyecto={proyecto?.nombre}
      tabs={TABS}
      activeTab={estado.tab}
      onTabChange={(t) => update("tab", t as EstadoMatricial["tab"])}
      guardando={guardando}
      version={version}
      actions={
        <>
          <button
            onClick={() => cargarPreset(PRESET_PORTICO, "portico")}
            className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] rounded-xl text-[11px] font-bold hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Sparkles size={13} /> Ejemplo: Pórtico
          </button>
          <button
            onClick={() => cargarPreset(PRESET_CERCHA, "reticulado")}
            className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] rounded-xl text-[11px] font-bold hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Sparkles size={13} /> Ejemplo: Cercha
          </button>
          <button
            onClick={analizar}
            disabled={estado.nodos.length < 2 || estado.elementos.length < 1}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white rounded-xl text-xs font-bold hover:brightness-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
          >
            <Play size={14} /> Analizar Estructura
          </button>
        </>
      }
    >
      <div className="mt-4 flex flex-col gap-6">
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-3">
          <TriangleAlert size={16} className="text-amber-500 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-700/90">
            Herramienta de apoyo al cálculo y predimensionamiento (Método de Rigidez Directa, validado contra
            soluciones de forma cerrada). El proyecto ejecutivo requiere revisión y firma de Ingeniero Civil
            Estructural habilitado (DS N°10/2018, LGUC Art. 17).
          </p>
        </div>

        {errorAnalisis && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-start gap-3">
            <TriangleAlert size={16} className="text-red-500 shrink-0 mt-0.5" />
            <p className="text-[12px] text-red-600 font-medium">{errorAnalisis}</p>
          </div>
        )}

        {estado.tab === "editor" && (
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-6">
            {/* ── Columna izquierda: tablas de edición ── */}
            <div className="flex flex-col gap-6 order-2 xl:order-1">
              <EngSelect
                label="Tipo de modelo"
                value={estado.tipoModelo}
                onChange={(v) => cambiarTipoModelo(v as TipoElementoMatricial)}
                options={[
                  { value: "portico", label: "Pórtico (barras rígidas: axial + corte + flexión)" },
                  { value: "reticulado", label: "Reticulado / Cercha (barras rotuladas: solo axial)" },
                ]}
              />

              {/* Nodos */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">Nodos</h3>
                  <button onClick={agregarNodo} className="flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline">
                    <Plus size={13} /> Agregar
                  </button>
                </div>
                <div className="p-4 overflow-x-auto">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="text-[10px] uppercase text-[var(--text-muted)]">
                        <th className="text-left pb-2 pr-2">ID</th>
                        <th className="text-left pb-2 pr-2">X (m)</th>
                        <th className="text-left pb-2 pr-2">Y (m)</th>
                        <th className="pb-2 px-1">Fx</th>
                        <th className="pb-2 px-1">Fy</th>
                        {estado.tipoModelo === "portico" && <th className="pb-2 px-1">Mz</th>}
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {estado.nodos.map((n) => (
                        <tr key={n.id}>
                          <td className="pr-2 py-1 font-bold text-[var(--text-primary)]">{n.id}</td>
                          <td className="pr-2 py-1"><Celda width="w-16" value={n.x} onChange={(v) => actualizarNodo(n.id, "x", +v)} /></td>
                          <td className="pr-2 py-1"><Celda width="w-16" value={n.y} onChange={(v) => actualizarNodo(n.id, "y", +v)} /></td>
                          <td className="px-1 py-1 text-center"><Checkbox checked={n.restrFx} onChange={(v) => actualizarNodo(n.id, "restrFx", v)} /></td>
                          <td className="px-1 py-1 text-center"><Checkbox checked={n.restrFy} onChange={(v) => actualizarNodo(n.id, "restrFy", v)} /></td>
                          {estado.tipoModelo === "portico" && (
                            <td className="px-1 py-1 text-center"><Checkbox checked={n.restrMz} onChange={(v) => actualizarNodo(n.id, "restrMz", v)} /></td>
                          )}
                          <td className="py-1 text-right">
                            <button onClick={() => eliminarNodo(n.id)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {estado.nodos.length === 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] py-2">Sin nodos — agrega al menos 2 o carga un ejemplo.</p>
                  )}
                </div>
              </div>

              {/* Elementos */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">
                    Elementos ({estado.tipoModelo === "portico" ? "pórtico" : "reticulado"})
                  </h3>
                  <button
                    onClick={agregarElemento}
                    disabled={estado.nodos.length < 2}
                    className="flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline disabled:opacity-40"
                  >
                    <Plus size={13} /> Agregar
                  </button>
                </div>
                <div className="p-4 overflow-x-auto">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="text-[10px] uppercase text-[var(--text-muted)]">
                        <th className="text-left pb-2 pr-2">ID</th>
                        <th className="text-left pb-2 pr-2">Nodo I</th>
                        <th className="text-left pb-2 pr-2">Nodo J</th>
                        <th className="text-left pb-2 pr-2">E (MPa)</th>
                        <th className="text-left pb-2 pr-2">A (cm²)</th>
                        {estado.tipoModelo === "portico" && <th className="text-left pb-2 pr-2">I (cm⁴)</th>}
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {estado.elementos.map((el) => (
                        <tr key={el.id}>
                          <td className="pr-2 py-1 font-bold text-[var(--text-primary)]">{el.id}</td>
                          <td className="pr-2 py-1">
                            <select
                              value={el.nodoI}
                              onChange={(e) => actualizarElemento(el.id, "nodoI", +e.target.value)}
                              className="px-2 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px]"
                            >
                              {estado.nodos.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
                            </select>
                          </td>
                          <td className="pr-2 py-1">
                            <select
                              value={el.nodoJ}
                              onChange={(e) => actualizarElemento(el.id, "nodoJ", +e.target.value)}
                              className="px-2 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px]"
                            >
                              {estado.nodos.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
                            </select>
                          </td>
                          <td className="pr-2 py-1"><Celda width="w-20" value={el.E_MPa} onChange={(v) => actualizarElemento(el.id, "E_MPa", +v)} /></td>
                          <td className="pr-2 py-1"><Celda width="w-16" value={el.A_cm2} onChange={(v) => actualizarElemento(el.id, "A_cm2", +v)} /></td>
                          {estado.tipoModelo === "portico" && (
                            <td className="pr-2 py-1"><Celda width="w-20" value={el.I_cm4} onChange={(v) => actualizarElemento(el.id, "I_cm4", +v)} /></td>
                          )}
                          <td className="py-1 text-right">
                            <button onClick={() => eliminarElemento(el.id)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {estado.elementos.length === 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] py-2">Sin elementos — agrega al menos 1.</p>
                  )}
                </div>
              </div>

              {/* Cargas nodales */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">Cargas nodales</h3>
                  <button onClick={agregarCargaNodal} disabled={estado.nodos.length === 0} className="flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline disabled:opacity-40">
                    <Plus size={13} /> Agregar
                  </button>
                </div>
                <div className="p-4 overflow-x-auto">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="text-[10px] uppercase text-[var(--text-muted)]">
                        <th className="text-left pb-2 pr-2">Nodo</th>
                        <th className="text-left pb-2 pr-2">Fx (kN)</th>
                        <th className="text-left pb-2 pr-2">Fy (kN)</th>
                        {estado.tipoModelo === "portico" && <th className="text-left pb-2 pr-2">Mz (kN·m)</th>}
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {estado.cargasNodales.map((c, idx) => (
                        <tr key={idx}>
                          <td className="pr-2 py-1">
                            <select
                              value={c.nodoId}
                              onChange={(e) => actualizarCargaNodal(idx, "nodoId", +e.target.value)}
                              className="px-2 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px]"
                            >
                              {estado.nodos.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
                            </select>
                          </td>
                          <td className="pr-2 py-1"><Celda width="w-16" value={c.Fx ?? 0} onChange={(v) => actualizarCargaNodal(idx, "Fx", +v)} /></td>
                          <td className="pr-2 py-1"><Celda width="w-16" value={c.Fy ?? 0} onChange={(v) => actualizarCargaNodal(idx, "Fy", +v)} /></td>
                          {estado.tipoModelo === "portico" && (
                            <td className="pr-2 py-1"><Celda width="w-16" value={c.Mz ?? 0} onChange={(v) => actualizarCargaNodal(idx, "Mz", +v)} /></td>
                          )}
                          <td className="py-1 text-right">
                            <button onClick={() => eliminarCargaNodal(idx)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {estado.cargasNodales.length === 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] py-2">Sin cargas nodales.</p>
                  )}
                </div>
              </div>

              {/* Cargas distribuidas (solo pórtico) */}
              {estado.tipoModelo === "portico" && (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between">
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">Cargas distribuidas</h3>
                    <button onClick={agregarCargaDistribuida} disabled={estado.elementos.length === 0} className="flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline disabled:opacity-40">
                      <Plus size={13} /> Agregar
                    </button>
                  </div>
                  <div className="p-4 overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="text-[10px] uppercase text-[var(--text-muted)]">
                          <th className="text-left pb-2 pr-2">Elemento</th>
                          <th className="text-left pb-2 pr-2">wx (kN/m)</th>
                          <th className="text-left pb-2 pr-2">wy (kN/m)</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {estado.cargasDistribuidas.map((c, idx) => (
                          <tr key={idx}>
                            <td className="pr-2 py-1">
                              <select
                                value={c.elementoId}
                                onChange={(e) => actualizarCargaDistribuida(idx, "elementoId", +e.target.value)}
                                className="px-2 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px]"
                              >
                                {estado.elementos.map((el) => <option key={el.id} value={el.id}>{el.id}</option>)}
                              </select>
                            </td>
                            <td className="pr-2 py-1"><Celda width="w-16" value={c.wx ?? 0} onChange={(v) => actualizarCargaDistribuida(idx, "wx", +v)} /></td>
                            <td className="pr-2 py-1"><Celda width="w-16" value={c.wy ?? 0} onChange={(v) => actualizarCargaDistribuida(idx, "wy", +v)} /></td>
                            <td className="py-1 text-right">
                              <button onClick={() => eliminarCargaDistribuida(idx)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {estado.cargasDistribuidas.length === 0 && (
                      <p className="text-[11px] text-[var(--text-muted)] py-2">Sin cargas distribuidas. wy negativo = hacia abajo.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ── Columna derecha: previsualización ── */}
            <div className="order-1 xl:order-2">
              <div className="sticky top-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] p-4">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)] mb-3">Vista previa</h3>
                <AnalisisMatricialSVG
                  nodos={estado.nodos}
                  elementos={estado.elementos}
                  cargasNodales={estado.cargasNodales}
                  cargasDistribuidas={estado.cargasDistribuidas}
                  resultado={resultado}
                  modoVisual="estructura"
                />
              </div>
            </div>
          </div>
        )}

        {estado.tab === "resultados" && (
          <div className="flex flex-col gap-6">
            {!resultado ? (
              <div className="p-10 text-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem]">
                <p className="text-[13px] text-[var(--text-muted)] font-bold">
                  Aún no hay resultados — presiona &quot;Analizar Estructura&quot; en el editor.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <KPI label="Desplazamiento máx." value={resultado.desplazamientoMaxMm} unit="mm" />
                  <KPI label="Momento máx." value={resultado.momentoMaxKNm} unit="kN·m" />
                  <KPI label="Corte máx." value={resultado.cortanteMaxKN} unit="kN" />
                  <KPI label="Axial máx." value={resultado.axialMaxKN} unit="kN" />
                </div>

                {resultado.advertencias.length > 0 && (
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-[1.5rem]">
                    <p className="text-[10px] font-bold text-amber-600 uppercase mb-2">Advertencias</p>
                    <ul className="text-xs text-amber-700/80 space-y-1">
                      {resultado.advertencias.map((w, i) => <li key={i}>• {w}</li>)}
                    </ul>
                  </div>
                )}

                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[1.5rem] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">Visualización</h3>
                    <div className="flex gap-1 p-1 bg-[var(--bg-base)] rounded-xl">
                      {(["estructura", "deformada", ...(resultado.tipoModelo === "portico" ? ["momento" as const] : []), "axial"] as ModoVisualMatricial[]).map((m) => (
                        <button
                          key={m}
                          onClick={() => setModoVisual(m)}
                          className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition-all ${modoVisual === m ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)]"}`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <AnalisisMatricialSVG
                    nodos={estado.nodos}
                    elementos={estado.elementos}
                    cargasNodales={estado.cargasNodales}
                    cargasDistribuidas={estado.cargasDistribuidas}
                    resultado={resultado}
                    modoVisual={modoVisual}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ResultTable
                    title="Desplazamientos y reacciones por nodo"
                    rows={resultado.nodos.flatMap((n) => [
                      {
                        label: `Nodo ${n.nodoId} — desplazamiento`,
                        value: `${n.dx_mm.toFixed(2)}, ${n.dy_mm.toFixed(2)}`,
                        unit: "mm",
                      },
                      ...(n.Rx_kN !== null || n.Ry_kN !== null
                        ? [{
                            label: `Nodo ${n.nodoId} — reacción`,
                            value: `${(n.Rx_kN ?? 0).toFixed(2)}, ${(n.Ry_kN ?? 0).toFixed(2)}`,
                            unit: "kN",
                            status: "info" as const,
                            highlight: true,
                          }]
                        : []),
                    ])}
                  />
                  <ResultTable
                    title="Fuerzas internas por elemento"
                    rows={resultado.elementos.map((e) => ({
                      label: `Elemento ${e.elementoId} (${e.tipo === "portico" ? "M" : "N"})`,
                      value:
                        e.tipo === "portico"
                          ? `N=${e.N_i.toFixed(1)} V=${e.VmaxAbs.toFixed(1)} M=${e.MmaxAbs.toFixed(1)}`
                          : `N=${e.N_i.toFixed(2)} (${e.N_i >= 0 ? "tracción" : "compresión"})`,
                      unit: e.tipo === "portico" ? "kN/kN/kN·m" : "kN",
                      status: e.tipo === "reticulado" && e.N_i < 0 ? "warning" : "info",
                    }))}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </EngineeringPageShell>
  );
}
