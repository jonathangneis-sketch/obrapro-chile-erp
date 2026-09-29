"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Calculator,
  Settings2,
  ChevronDown,
  ChevronRight,
  Printer,
  AlertTriangle,
  Info,
  PlusCircle,
  Trash2,
  Save,
  RefreshCw,
  Link2,
} from "lucide-react";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  PiePresupuestoEngine,
  CONFIG_PIE_DEFAULT,
  CATEGORIAS_GASTO_LABEL,
  type ConfiguracionPiePresupuesto,
  type LineaGastoGeneral,
  type CategoriaGasto,
} from "@/lib/engines/piePresupuestoEngine";
import {
  presupuestoMaestroService,
  type Partida,
} from "@/lib/services/presupuestoMaestroService";
import { db } from "@/lib/firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { toast } from "sonner";

// ── Helpers ──────────────────────────────────────────────────────────────────
const clp = (n: number) => `$ ${Math.round(n).toLocaleString("es-CL")}`;

// ── Sub-componente: Input % ───────────────────────────────────────────────────
function InputPct({
  label,
  value,
  onChange,
  min = 0,
  max = 60,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 font-mono">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          step={0.5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-20 border-2 border-black bg-white px-2 py-1.5 font-mono font-bold text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
        <span className="text-xs font-mono text-zinc-500">%</span>
      </div>
      {hint && <p className="text-[10px] text-zinc-400 font-mono">{hint}</p>}
    </div>
  );
}

// ── Sub-componente: Fila tabla cierre ─────────────────────────────────────────
function FilaCierre({
  concepto,
  pctLabel,
  monto,
  esTotal,
  esSubtotal,
}: {
  concepto: string;
  pctLabel: string;
  monto: number;
  esTotal?: boolean;
  esSubtotal?: boolean;
}) {
  if (esTotal) {
    return (
      <tr className="border-t-4 border-black bg-black text-white">
        <td className="px-4 py-3 font-mono font-bold uppercase tracking-widest text-sm">
          {concepto}
        </td>
        <td className="px-4 py-3 font-mono text-center text-orange-400">
          {pctLabel}
        </td>
        <td className="px-4 py-3 font-mono font-bold text-right text-orange-400 text-base">
          {clp(monto)}
        </td>
      </tr>
    );
  }
  if (esSubtotal) {
    return (
      <tr className="border-t-2 border-black bg-zinc-100">
        <td className="px-4 py-2 font-mono font-bold uppercase tracking-wider text-xs text-black">
          {concepto}
        </td>
        <td className="px-4 py-2 font-mono text-center text-xs text-zinc-500">
          {pctLabel}
        </td>
        <td className="px-4 py-2 font-mono font-bold text-right text-sm text-black">
          {clp(monto)}
        </td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-zinc-200 hover:bg-zinc-50 transition-colors">
      <td className="px-4 py-2 font-mono text-xs text-zinc-700 pl-8">
        {concepto}
      </td>
      <td className="px-4 py-2 font-mono text-center text-xs text-zinc-500">
        {pctLabel}
      </td>
      <td className="px-4 py-2 font-mono text-right text-xs text-zinc-700">
        {clp(monto)}
      </td>
    </tr>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function PiePresupuestoPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  // Config editable (cargada desde Firestore o defaults)
  const [config, setConfig] = useState<ConfiguracionPiePresupuesto>(CONFIG_PIE_DEFAULT);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Partidas del proyecto en tiempo real
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [cargandoPartidas, setCargandoPartidas] = useState(true);

  // Modo: "auto" (desde partidas) o "manual" (input libre)
  const [modoCD, setModoCD] = useState<"auto" | "manual">("auto");
  const [costoDirectoManual, setCostoDirectoManual] = useState<string>("0");

  // UI state
  const [detalleGGOpen, setDetalleGGOpen] = useState(true);
  const [configOpen, setConfigOpen] = useState(false);

  // ── Cargar config desde Firestore ──
  useEffect(() => {
    if (!proyectoId) return;
    getDoc(doc(db, `proyectos/${proyectoId}/config/pie_presupuesto`))
      .then((snap) => {
        if (snap.exists()) {
          setConfig(snap.data() as ConfiguracionPiePresupuesto);
        }
      })
      .catch(() => {/* usa defaults */})
      .finally(() => setConfigLoaded(true));
  }, [proyectoId]);

  // ── Suscribir a partidas en tiempo real ──
  useEffect(() => {
    if (!proyectoId) return;
    setCargandoPartidas(true);
    const unsub = presupuestoMaestroService.subscribeToPartidas(
      proyectoId,
      (data) => {
        setPartidas(data);
        setCargandoPartidas(false);
      }
    );
    return () => unsub();
  }, [proyectoId]);

  // ── Costo Directo resuelto ──
  const costoDirecto = useMemo(() => {
    if (modoCD === "auto") {
      return partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
    }
    const n = Number(String(costoDirectoManual).replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [modoCD, partidas, costoDirectoManual]);

  // ── Resultado calculado en tiempo real ──
  const resultado = useMemo(() => {
    if (!configLoaded) return null;
    try {
      return PiePresupuestoEngine.calcular(costoDirecto, config);
    } catch {
      return null;
    }
  }, [costoDirecto, config, configLoaded]);

  // ── Agrupado por categoría ──
  const grupos = useMemo(() => {
    if (!resultado) return {} as Record<CategoriaGasto, LineaGastoGeneral[]>;
    return PiePresupuestoEngine.agruparPorCategoria(resultado.detalleGG);
  }, [resultado]);

  // ── Persistir config en Firestore ──
  const guardarConfig = useCallback(async () => {
    if (!proyectoId) return;
    setIsSaving(true);
    try {
      await setDoc(
        doc(db, `proyectos/${proyectoId}/config/pie_presupuesto`),
        { ...config, proyectoId, version: (config.version ?? 0) + 1 }
      );
      toast.success("Configuración guardada");
    } catch {
      toast.error("Error al guardar configuración");
    } finally {
      setIsSaving(false);
    }
  }, [proyectoId, config]);

  // ── Edición de líneas GG ──
  const editarLineaGG = useCallback(
    (id: string, campo: keyof LineaGastoGeneral, valor: unknown) => {
      setConfig((prev) => ({
        ...prev,
        detalleGG: prev.detalleGG.map((l) =>
          l.id === id ? { ...l, [campo]: valor } : l
        ),
      }));
    },
    []
  );

  const eliminarLineaGG = useCallback((id: string) => {
    setConfig((prev) => ({
      ...prev,
      detalleGG: prev.detalleGG.filter((l) => l.id !== id),
    }));
    toast.success("Línea eliminada");
  }, []);

  const agregarLineaGG = useCallback((categoria: CategoriaGasto) => {
    const nuevaLinea: LineaGastoGeneral = {
      id: crypto.randomUUID(),
      categoria,
      descripcion: "Nueva línea — editar descripción",
      pctSobreCD: 0.5,
      editable: true,
    };
    setConfig((prev) => ({
      ...prev,
      detalleGG: [...prev.detalleGG, nuevaLinea],
    }));
  }, []);

  // ── Render ──
  return (
    <div className="min-h-screen bg-white text-black font-mono">
      {/* HEADER */}
      <div className="border-b-4 border-black px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <Link
            href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
            className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest hover:text-orange-500 transition-colors"
          >
            <ChevronLeft size={14} />
            Presupuesto
          </Link>
          <div className="w-px h-5 bg-black" />
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-black text-white flex items-center justify-center shrink-0">
              <Calculator size={14} />
            </div>
            <div>
              <h1 className="text-sm font-bold uppercase tracking-widest">
                Pie de Presupuesto
              </h1>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest">
                {proyecto?.nombre ?? "Proyecto"} — NCh 1156
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setConfigOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 border-2 border-black text-xs font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
          >
            <Settings2 size={12} />
            Configurar %
          </button>
          <button
            onClick={guardarConfig}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white text-xs font-bold uppercase tracking-widest hover:bg-orange-600 transition-colors disabled:opacity-50"
          >
            {isSaving ? (
              <RefreshCw size={12} className="animate-spin" />
            ) : (
              <Save size={12} />
            )}
            Guardar Config
          </button>
          <button
            onClick={() => window.print()}
            disabled={!resultado}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-orange-500 transition-colors disabled:opacity-40"
          >
            <Printer size={12} />
            Imprimir
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-12 gap-6">
        {/* ── COLUMNA IZQUIERDA ── */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">

          {/* Selector de fuente del CD */}
          <div className="border-2 border-black p-4">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
              Costo Directo Neto (CD)
            </h2>

            {/* Toggle fuente */}
            <div className="flex border-2 border-black mb-3">
              <button
                onClick={() => setModoCD("auto")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  modoCD === "auto"
                    ? "bg-black text-white"
                    : "bg-white text-zinc-500 hover:bg-zinc-100"
                }`}
              >
                <Link2 size={11} />
                Desde Itemizado
              </button>
              <button
                onClick={() => setModoCD("manual")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  modoCD === "manual"
                    ? "bg-black text-white"
                    : "bg-white text-zinc-500 hover:bg-zinc-100"
                }`}
              >
                Manual
              </button>
            </div>

            {modoCD === "auto" ? (
              <div>
                {cargandoPartidas ? (
                  <p className="text-[10px] text-zinc-400 animate-pulse">
                    Cargando partidas…
                  </p>
                ) : partidas.length === 0 ? (
                  <div className="flex items-start gap-2 p-2 bg-orange-50 border border-orange-300">
                    <AlertTriangle size={12} className="text-orange-500 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-orange-700">
                      No hay partidas en el itemizado. Agrega partidas APU o usa modo manual.
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-[10px] text-zinc-500 mb-2">
                      {partidas.length} partidas cargadas
                    </p>
                    <p className="text-lg font-bold font-mono text-black">
                      {clp(costoDirecto)}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <p className="text-[10px] text-zinc-400 mb-2">
                  Ingresa el Costo Directo manualmente
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-zinc-500">$</span>
                  <input
                    type="text"
                    value={costoDirectoManual}
                    onChange={(e) => setCostoDirectoManual(e.target.value)}
                    className="flex-1 border-2 border-black px-2 py-2 font-mono font-bold text-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="50000000"
                  />
                </div>
                {costoDirecto > 0 && (
                  <p className="text-[10px] text-orange-500 mt-1 font-bold">
                    = {clp(costoDirecto)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Panel Porcentajes */}
          {configOpen && (
            <div className="border-2 border-black p-4 bg-zinc-50">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-zinc-700 mb-4 flex items-center gap-2">
                <Settings2 size={12} />
                Porcentajes de Cierre (NCh 1156)
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <InputPct
                  label="Gastos Generales"
                  value={config.gastosGeneralesPct}
                  onChange={(v) => setConfig((c) => ({ ...c, gastosGeneralesPct: v }))}
                  hint="Rango típico: 8–18%"
                />
                <InputPct
                  label="Imprevistos"
                  value={config.imprevistosPct}
                  onChange={(v) => setConfig((c) => ({ ...c, imprevistosPct: v }))}
                  hint="NCh 1156: 2–5%"
                />
                <InputPct
                  label="Utilidad"
                  value={config.utilidadPct}
                  onChange={(v) => setConfig((c) => ({ ...c, utilidadPct: v }))}
                  hint="Mercado: 5–15%"
                />
                <InputPct
                  label="IVA"
                  value={config.ivaPct}
                  onChange={(v) => setConfig((c) => ({ ...c, ivaPct: v }))}
                  min={0}
                  max={19}
                  hint="DL 825: 19% o 0%"
                />
              </div>
              <div className="mt-4 pt-4 border-t-2 border-black">
                <InputPct
                  label="Factor Leyes Sociales (MO)"
                  value={config.leyesSocialesPct}
                  onChange={(v) => setConfig((c) => ({ ...c, leyesSocialesPct: v }))}
                  min={40}
                  max={85}
                  hint="CChC 2024: 60–85% sobre jornal bruto"
                />
                <div className="flex items-start gap-2 mt-3 p-2 border border-orange-300 bg-orange-50">
                  <Info size={12} className="text-orange-500 mt-0.5 shrink-0" />
                  <p className="text-[10px] text-orange-700">
                    Incluye AFP, salud, cesantía, Ley 16.744, feriados, gratificación y costos no productivos.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Resumen financiero */}
          {resultado && (
            <div className="border-2 border-black p-4 bg-black text-white">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-3">
                Resumen Financiero
              </h2>
              <div className="space-y-1.5">
                {[
                  { label: "Costo Directo", value: resultado.costoDirecto, dim: false },
                  { label: `+ G.G. (${config.gastosGeneralesPct}%)`, value: resultado.montoGastosGenerales, dim: true },
                  { label: `+ Imprevistos (${config.imprevistosPct}%)`, value: resultado.montoImprevistos, dim: true },
                  { label: `+ Utilidad (${config.utilidadPct}%)`, value: resultado.montoUtilidad, dim: true },
                ].map(({ label, value, dim }) => (
                  <div key={label} className="flex justify-between text-xs">
                    <span className={dim ? "text-zinc-400" : "text-zinc-200"}>{label}</span>
                    <span className={dim ? "text-zinc-300" : "font-bold"}>{clp(value)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-xs border-t border-zinc-600 pt-1.5">
                  <span className="text-zinc-400">Subtotal Neto</span>
                  <span className="font-bold">{clp(resultado.subtotalNeto)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">+ IVA {config.ivaPct}%</span>
                  <span>{clp(resultado.montoIva)}</span>
                </div>
                <div className="flex justify-between text-sm border-t-2 border-orange-500 pt-2 mt-1">
                  <span className="font-bold uppercase tracking-wider text-orange-400">TOTAL</span>
                  <span className="font-bold text-orange-400 text-base">{clp(resultado.totalPresupuesto)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── COLUMNA DERECHA ── */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">

          {/* Tabla cierre NCh 1156 */}
          <div className="border-2 border-black">
            <div className="border-b-2 border-black px-4 py-3 bg-black">
              <h2 className="text-xs font-bold uppercase tracking-widest text-white">
                Estructura de Cierre Financiero — NCh 1156
              </h2>
            </div>
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-black bg-zinc-100">
                  <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-600 text-left">
                    Concepto
                  </th>
                  <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-600 text-center w-20">
                    %
                  </th>
                  <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-600 text-right w-40">
                    Monto (CLP)
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultado ? (
                  resultado.tabla.map((fila, i) => (
                    <FilaCierre
                      key={i}
                      concepto={fila.concepto}
                      pctLabel={fila.pct}
                      monto={fila.monto}
                      esTotal={fila.esTotal}
                      esSubtotal={fila.esSubtotal}
                    />
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-xs text-zinc-400">
                      {cargandoPartidas
                        ? "Cargando datos del proyecto…"
                        : "Ingresa el Costo Directo para calcular"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Panel Detalle GG */}
          <div className="border-2 border-black">
            <button
              onClick={() => setDetalleGGOpen((v) => !v)}
              className="w-full border-b-2 border-black px-4 py-3 bg-zinc-50 flex items-center justify-between hover:bg-zinc-100 transition-colors"
            >
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-black text-left">
                  Detalle Gastos Generales
                </h2>
                <p className="text-[10px] text-zinc-500 text-left mt-0.5">
                  Desglose referencial del {config.gastosGeneralesPct}% GG —
                  editable y persistido por proyecto
                </p>
              </div>
              {detalleGGOpen ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
            </button>

            {detalleGGOpen && resultado && (
              <div>
                {(
                  Object.entries(grupos) as [
                    CategoriaGasto,
                    LineaGastoGeneral[],
                  ][]
                ).map(([cat, lineas]) => {
                  const subtotal = PiePresupuestoEngine.subtotalCategoria(lineas);
                  return (
                    <div
                      key={cat}
                      className="border-b border-zinc-200 last:border-b-0"
                    >
                      {/* Cabecera categoría */}
                      <div className="flex items-center justify-between px-4 py-2 bg-zinc-50 border-b border-zinc-200">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-700">
                          {CATEGORIAS_GASTO_LABEL[cat]}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-mono font-bold text-zinc-700">
                            {clp(subtotal)}
                          </span>
                          <button
                            onClick={() => agregarLineaGG(cat)}
                            className="text-zinc-400 hover:text-orange-500 transition-colors"
                            title="Agregar línea"
                          >
                            <PlusCircle size={12} />
                          </button>
                        </div>
                      </div>

                      {/* Líneas */}
                      {lineas.map((linea) => (
                        <div
                          key={linea.id}
                          className="flex items-center gap-2 px-4 py-2 border-b border-zinc-100 group hover:bg-orange-50 transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <input
                              type="text"
                              value={linea.descripcion}
                              onChange={(e) =>
                                editarLineaGG(
                                  linea.id,
                                  "descripcion",
                                  e.target.value
                                )
                              }
                              className="w-full text-xs bg-transparent border-none outline-none focus:bg-white focus:border-b focus:border-orange-500 py-0.5 truncate"
                              disabled={!linea.editable}
                            />
                            {linea.notas && (
                              <p className="text-[9px] text-zinc-400 mt-0.5">
                                {linea.notas}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              step={0.1}
                              value={linea.pctSobreCD ?? 0}
                              onChange={(e) =>
                                editarLineaGG(
                                  linea.id,
                                  "pctSobreCD",
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 text-[10px] font-mono text-right border border-zinc-300 px-1 py-0.5 focus:outline-none focus:border-orange-500"
                              disabled={!linea.editable}
                            />
                            <span className="text-[10px] text-zinc-400">%</span>
                          </div>
                          <span className="text-xs font-mono font-bold w-28 text-right text-zinc-700 shrink-0">
                            {clp(linea.monto ?? 0)}
                          </span>
                          <button
                            onClick={() => eliminarLineaGG(linea.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-300 hover:text-red-500"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  );
                })}

                {/* Footer detalle GG */}
                {resultado && (
                  <div className="px-4 py-3 bg-zinc-100 border-t-2 border-black flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-700">
                        Subtotal Detalle GG
                      </span>
                      {Math.abs(
                        resultado.detalleGG.reduce(
                          (s, l) => s + (l.monto ?? 0),
                          0
                        ) - resultado.montoGastosGenerales
                      ) > 100 && (
                        <div className="flex items-center gap-1 text-orange-500">
                          <AlertTriangle size={11} />
                          <span className="text-[9px]">
                            El detalle no cuadra con el {config.gastosGeneralesPct}% GG
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-right">
                      <span className="text-[10px] text-zinc-500">
                        Detalle:{" "}
                        {clp(
                          resultado.detalleGG.reduce(
                            (s, l) => s + (l.monto ?? 0),
                            0
                          )
                        )}
                      </span>
                      <span className="text-xs font-mono font-bold text-black">
                        GG ({config.gastosGeneralesPct}%):{" "}
                        {clp(resultado.montoGastosGenerales)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Nota legal */}
          <div className="border border-zinc-200 px-4 py-3 flex gap-3 bg-zinc-50">
            <Info size={14} className="text-zinc-400 mt-0.5 shrink-0" />
            <p className="text-[10px] text-zinc-500 leading-relaxed">
              <strong>NCh 1156 / CChC 2024:</strong> El Costo Directo incluye
              materiales + mano de obra (con leyes sociales) + maquinaria. Los
              Gastos Generales cubren costos indirectos (profesionales, seguros,
              faena, ensayos). Imprevistos: 2–5%. Utilidad: libre, referencia
              5–15%. IVA 19% DL 825. La configuración se guarda por proyecto en
              la base de datos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
