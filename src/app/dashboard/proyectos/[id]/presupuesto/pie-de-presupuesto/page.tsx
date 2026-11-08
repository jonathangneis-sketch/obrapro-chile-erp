"use client";
import { formatCLP } from "@/lib/formato";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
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
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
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
const clp = (n: number) => formatCLP(n);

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
      <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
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
          className="w-20 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] px-2 py-1.5 font-mono font-bold text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--status-warning)]"
        />
        <span className="text-xs font-mono text-[var(--text-muted)]">%</span>
      </div>
      {hint && (
        <p className="text-[10px] text-[var(--text-muted)] font-mono">{hint}</p>
      )}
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
      <tr className="border-t-4 border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]">
        <td className="px-4 py-3 font-mono font-bold uppercase tracking-widest text-sm">
          {concepto}
        </td>
        <td className="px-4 py-3 font-mono text-center text-[var(--status-warning)]">
          {pctLabel}
        </td>
        <td className="px-4 py-3 font-mono font-bold text-right text-[var(--status-warning)] text-base">
          {clp(monto)}
        </td>
      </tr>
    );
  }
  if (esSubtotal) {
    return (
      <tr className="border-t-2 border-[var(--text-primary)] bg-[var(--bg-base)]">
        <td className="px-4 py-2 font-mono font-bold uppercase tracking-wider text-xs text-[var(--text-primary)]">
          {concepto}
        </td>
        <td className="px-4 py-2 font-mono text-center text-xs text-[var(--text-muted)]">
          {pctLabel}
        </td>
        <td className="px-4 py-2 font-mono font-bold text-right text-sm text-[var(--text-primary)]">
          {clp(monto)}
        </td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
      <td className="px-4 py-2 font-mono text-xs text-[var(--text-secondary)] pl-8">
        {concepto}
      </td>
      <td className="px-4 py-2 font-mono text-center text-xs text-[var(--text-muted)]">
        {pctLabel}
      </td>
      <td className="px-4 py-2 font-mono text-right text-xs text-[var(--text-secondary)]">
        {clp(monto)}
      </td>
    </tr>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function PiePresupuestoPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  // Config editable (cargada desde Firestore o defaults)
  const [config, setConfig] =
    useState<ConfiguracionPiePresupuesto>(CONFIG_PIE_DEFAULT);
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
      .catch(() => {
        /* usa defaults */
      })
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
      },
    );
    return () => unsub();
  }, [proyectoId]);

  // ── Costo Directo resuelto ──
  const costoDirecto = useMemo(() => {
    if (modoCD === "auto") {
      return partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
    }
    const n = Number(
      String(costoDirectoManual).replace(/\./g, "").replace(",", "."),
    );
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
      await setDoc(doc(db, `proyectos/${proyectoId}/config/pie_presupuesto`), {
        ...config,
        proyectoId,
        version: (config.version ?? 0) + 1,
      });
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
          l.id === id ? { ...l, [campo]: valor } : l,
        ),
      }));
    },
    [],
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
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 bg-[var(--bg-base)] text-[var(--text-primary)]">
      <EncabezadoPagina
        seccion="Obra"
        icono={Calculator}
        titulo="Pie de presupuesto"
        descripcion={`${proyecto?.nombre ?? "Proyecto"} — cierre financiero`}
        acciones={
          <>
            <button
              onClick={() => setConfigOpen((v) => !v)}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 border-2 border-[var(--text-primary)] text-xs font-bold uppercase tracking-widest hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] transition-colors"
            >
              <Settings2 size={12} aria-hidden />
              Configurar %
            </button>
            <button
              onClick={guardarConfig}
              disabled={isSaving}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[var(--status-warning)] text-[var(--bg-surface)] text-xs font-bold uppercase tracking-widest hover:brightness-110 transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <RefreshCw size={12} className="animate-spin" aria-hidden />
              ) : (
                <Save size={12} aria-hidden />
              )}
              Guardar Config
            </button>
            <button
              onClick={() => window.print()}
              disabled={!resultado}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-bold uppercase tracking-widest hover:bg-[var(--status-warning)] transition-colors disabled:opacity-40"
            >
              <Printer size={12} aria-hidden />
              Imprimir
            </button>
          </>
        }
      />

      <div className="font-mono grid grid-cols-12 gap-6">
        {/* ── COLUMNA IZQUIERDA ── */}
        <div className="col-span-12 @4xl:col-span-4 min-w-0 flex flex-col gap-4">
          {/* Selector de fuente del CD */}
          <div className="border-2 border-[var(--text-primary)] p-4">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-3">
              Costo Directo Neto (CD)
            </h2>

            {/* Toggle fuente */}
            <div className="flex border-2 border-[var(--text-primary)] mb-3">
              <button
                onClick={() => setModoCD("auto")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  modoCD === "auto"
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-base)]"
                }`}
              >
                <Link2 size={11} />
                Desde Itemizado
              </button>
              <button
                onClick={() => setModoCD("manual")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  modoCD === "manual"
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-base)]"
                }`}
              >
                Manual
              </button>
            </div>

            {modoCD === "auto" ? (
              <div>
                {cargandoPartidas ? (
                  <p className="text-[10px] text-[var(--text-muted)] animate-pulse">
                    Cargando partidas…
                  </p>
                ) : partidas.length === 0 ? (
                  <div className="flex items-start gap-2 p-2 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)]">
                    <AlertTriangle
                      size={12}
                      className="text-[var(--status-warning)] shrink-0 mt-0.5"
                    />
                    <p className="text-[10px] text-[var(--status-warning)]">
                      No hay partidas en el itemizado. Agrega partidas APU o usa
                      modo manual.
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-[10px] text-[var(--text-muted)] mb-2">
                      {partidas.length} partidas cargadas
                    </p>
                    <p className="text-lg font-bold font-mono text-[var(--text-primary)] break-all">
                      {clp(costoDirecto)}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <p className="text-[10px] text-[var(--text-muted)] mb-2">
                  Ingresa el Costo Directo manualmente
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[var(--text-muted)]">
                    $
                  </span>
                  <input
                    type="text"
                    value={costoDirectoManual}
                    onChange={(e) => setCostoDirectoManual(e.target.value)}
                    className="flex-1 min-w-0 w-full border-2 border-[var(--text-primary)] px-2 py-2 font-mono font-bold text-lg focus:outline-none focus:ring-2 focus:ring-[var(--status-warning)]"
                    placeholder="50000000"
                  />
                </div>
                {costoDirecto > 0 && (
                  <p className="text-[10px] text-[var(--status-warning)] mt-1 font-bold">
                    = {clp(costoDirecto)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Panel Porcentajes */}
          {configOpen && (
            <div className="border-2 border-[var(--text-primary)] p-4 bg-[var(--bg-elevated)]">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] mb-4 flex items-center gap-2">
                <Settings2 size={12} />
                Porcentajes de Cierre
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <InputPct
                  label="Gastos Generales"
                  value={config.gastosGeneralesPct}
                  onChange={(v) =>
                    setConfig((c) => ({ ...c, gastosGeneralesPct: v }))
                  }
                  hint="Valor orientativo, sin respaldo normativo"
                />
                <InputPct
                  label="Imprevistos"
                  value={config.imprevistosPct}
                  onChange={(v) =>
                    setConfig((c) => ({ ...c, imprevistosPct: v }))
                  }
                  hint="Valor orientativo, sin respaldo normativo"
                />
                <InputPct
                  label="Utilidad"
                  value={config.utilidadPct}
                  onChange={(v) => setConfig((c) => ({ ...c, utilidadPct: v }))}
                  hint="Valor orientativo, sin respaldo normativo"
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
              <div className="mt-4 pt-4 border-t-2 border-[var(--text-primary)]">
                <InputPct
                  label="Factor Leyes Sociales (MO)"
                  value={config.leyesSocialesPct}
                  onChange={(v) =>
                    setConfig((c) => ({ ...c, leyesSocialesPct: v }))
                  }
                  min={40}
                  max={85}
                  hint="Valor orientativo, sin fuente verificada"
                />
                <div className="flex items-start gap-2 mt-3 p-2 border border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]">
                  <Info
                    size={12}
                    className="text-[var(--status-warning)] mt-0.5 shrink-0"
                  />
                  <p className="text-[10px] text-[var(--status-warning)]">
                    Incluye AFP, salud, cesantía, Ley 16.744, feriados,
                    gratificación y costos no productivos.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Resumen financiero */}
          {resultado && (
            <div className="border-2 border-[var(--text-primary)] p-4 bg-[var(--text-primary)] text-[var(--bg-surface)]">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-3">
                Resumen Financiero
              </h2>
              <div className="space-y-1.5">
                {[
                  {
                    label: "Costo Directo",
                    value: resultado.costoDirecto,
                    dim: false,
                  },
                  {
                    label: `+ G.G. (${config.gastosGeneralesPct}%)`,
                    value: resultado.montoGastosGenerales,
                    dim: true,
                  },
                  {
                    label: `+ Imprevistos (${config.imprevistosPct}%)`,
                    value: resultado.montoImprevistos,
                    dim: true,
                  },
                  {
                    label: `+ Utilidad (${config.utilidadPct}%)`,
                    value: resultado.montoUtilidad,
                    dim: true,
                  },
                ].map(({ label, value, dim }) => (
                  <div
                    key={label}
                    className="flex justify-between gap-2 text-xs"
                  >
                    <span
                      className={
                        dim
                          ? "text-[var(--text-muted)]"
                          : "text-[var(--bg-surface)]"
                      }
                    >
                      {label}
                    </span>
                    <span
                      className={`whitespace-nowrap tabular-nums ${dim ? "text-[var(--text-muted)]" : "font-bold"}`}
                    >
                      {clp(value)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-xs border-t border-[var(--border-strong)] pt-1.5">
                  <span className="text-[var(--text-muted)]">
                    Subtotal Neto
                  </span>
                  <span className="font-bold">
                    {clp(resultado.subtotalNeto)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    + IVA {config.ivaPct}%
                  </span>
                  <span>{clp(resultado.montoIva)}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 text-sm border-t-2 border-[var(--status-warning)] pt-2 mt-1">
                  <span className="font-bold uppercase tracking-wider text-[var(--status-warning)]">
                    TOTAL
                  </span>
                  <span className="font-bold text-[var(--status-warning)] text-base whitespace-nowrap tabular-nums">
                    {clp(resultado.totalPresupuesto)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── COLUMNA DERECHA ── */}
        <div className="col-span-12 @4xl:col-span-8 min-w-0 flex flex-col gap-6">
          {/* Tabla cierre */}
          <div className="border-2 border-[var(--text-primary)]">
            <div className="border-b-2 border-[var(--text-primary)] px-4 py-3 bg-[var(--text-primary)]">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--bg-surface)]">
                Estructura de Cierre Financiero
              </h2>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[440px]">
                <thead>
                  <tr className="border-b-2 border-[var(--text-primary)] bg-[var(--bg-base)]">
                    <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] text-left">
                      Concepto
                    </th>
                    <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] text-center w-20">
                      %
                    </th>
                    <th className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] text-right w-40">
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
                      <td
                        colSpan={3}
                        className="px-4 py-8 text-center text-xs text-[var(--text-muted)]"
                      >
                        {cargandoPartidas
                          ? "Cargando datos del proyecto…"
                          : "Ingresa el Costo Directo para calcular"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panel Detalle GG */}
          <div className="border-2 border-[var(--text-primary)]">
            <button
              onClick={() => setDetalleGGOpen((v) => !v)}
              className="w-full border-b-2 border-[var(--text-primary)] px-4 py-3 bg-[var(--bg-elevated)] flex items-center justify-between gap-3 hover:bg-[var(--bg-base)] transition-colors"
            >
              <div className="min-w-0">
                <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--text-primary)] text-left">
                  Detalle Gastos Generales
                </h2>
                <p className="text-[10px] text-[var(--text-muted)] text-left mt-0.5">
                  Desglose referencial del {config.gastosGeneralesPct}% GG —
                  editable y persistido por proyecto
                </p>
              </div>
              {detalleGGOpen ? (
                <ChevronDown size={14} className="shrink-0" />
              ) : (
                <ChevronRight size={14} className="shrink-0" />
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
                  const subtotal =
                    PiePresupuestoEngine.subtotalCategoria(lineas);
                  return (
                    <div
                      key={cat}
                      className="border-b border-[var(--border-subtle)] last:border-b-0"
                    >
                      {/* Cabecera categoría */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                          {CATEGORIAS_GASTO_LABEL[cat]}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--text-secondary)]">
                            {clp(subtotal)}
                          </span>
                          <button
                            onClick={() => agregarLineaGG(cat)}
                            className="text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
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
                          className="flex items-center gap-2 px-4 py-2 border-b border-[var(--border-subtle)] group hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <input
                              type="text"
                              value={linea.descripcion}
                              onChange={(e) =>
                                editarLineaGG(
                                  linea.id,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              className="w-full text-xs bg-transparent border-none outline-none focus:bg-[var(--bg-surface)] focus:border-b focus:border-[var(--status-warning)] py-0.5 truncate"
                              disabled={!linea.editable}
                            />
                            {linea.notas && (
                              <p className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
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
                                  Number(e.target.value),
                                )
                              }
                              className="w-14 text-[10px] font-mono text-right border border-[var(--border-default)] px-1 py-0.5 focus:outline-none focus:border-[var(--status-warning)]"
                              disabled={!linea.editable}
                            />
                            <span className="text-[10px] text-[var(--text-muted)]">
                              %
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold w-24 @md:w-28 text-right text-[var(--text-secondary)] shrink-0 whitespace-nowrap tabular-nums">
                            {clp(linea.monto ?? 0)}
                          </span>
                          <button
                            onClick={() => eliminarLineaGG(linea.id)}
                            className="opacity-100 @3xl:opacity-0 @3xl:group-hover:opacity-100 transition-opacity text-[var(--text-muted)] hover:text-[var(--status-error)] shrink-0"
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
                  <div className="px-4 py-3 bg-[var(--bg-base)] border-t-2 border-[var(--text-primary)] flex items-center justify-between flex-wrap gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                        Subtotal Detalle GG
                      </span>
                      {Math.abs(
                        resultado.detalleGG.reduce(
                          (s, l) => s + (l.monto ?? 0),
                          0,
                        ) - resultado.montoGastosGenerales,
                      ) > 100 && (
                        <div className="flex items-center gap-1 text-[var(--status-warning)]">
                          <AlertTriangle size={11} />
                          <span className="text-[9.5px]">
                            El detalle no cuadra con el{" "}
                            {config.gastosGeneralesPct}% GG
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-right">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        Detalle:{" "}
                        {clp(
                          resultado.detalleGG.reduce(
                            (s, l) => s + (l.monto ?? 0),
                            0,
                          ),
                        )}
                      </span>
                      <span className="text-xs font-mono font-bold text-[var(--text-primary)]">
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
          <div className="border border-[var(--border-subtle)] px-4 py-3 flex gap-3 bg-[var(--bg-elevated)]">
            <Info
              size={14}
              className="text-[var(--text-muted)] mt-0.5 shrink-0"
            />
            <p className="font-sans text-[10px] text-[var(--text-muted)] leading-relaxed">
              <strong>Criterio ObraPro:</strong> El Costo Directo incluye
              materiales + mano de obra (con leyes sociales) + maquinaria. Los
              Gastos Generales cubren costos indirectos (profesionales, seguros,
              faena, ensayos). Imprevistos y utilidad son parámetros
              configurables: los valores iniciales son orientativos, sin
              respaldo normativo; ajústalos a tu contrato. IVA 19% (DL 825). La configuración se guarda por proyecto en
              la base de datos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
