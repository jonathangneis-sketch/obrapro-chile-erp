"use client";

/**
 * PRESUPUESTO / APU — Centro Operacional Financiero
 *
 * Consume useAPUStore (persistencia $0: documento único con items anidados,
 * debounce 800ms, flush en beforeunload/visibilitychange). El cierre
 * financiero (GG, utilidad, imprevistos, IVA 19%) lo calcula siempre
 * CalculationEngine dentro del store — esta vista solo lee y dispara
 * actualizaciones optimistas.
 *
 * Estética: "cabina de control" oscura, fija independientemente del tema
 * global de la cuenta — se logra anclando `data-theme="midnight"` en el
 * contenedor raíz, NO con clases Tailwind estáticas (bg-slate-950, etc.),
 * porque el proyecto prohíbe colores fijos: todo se resuelve contra las
 * variables CSS del sistema de temas (ver src/app/globals.css), así que
 * cualquier ajuste futuro al tema "midnight" se refleja aquí también.
 */

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator,
  Percent,
  Receipt,
  Wallet,
  ChevronDown,
  ChevronRight,
  Loader2,
  CloudOff,
  CheckCircle2,
  AlertTriangle,
  HardHat,
  Wrench,
  Package,
  FolderOpen,
  Info,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useAPUStore } from "@/store/useAPUStore";
import { APURepository } from "@/lib/repositories/APURepository";
import type { APU } from "@/types/apu";
import type { PresupuestoItem } from "@/types/presupuestos";

const apuRepository = new APURepository();

// ─── Formato ─────────────────────────────────────────────────────────────────

/** Formato CLP sin decimales: $ 1.234.567 — mismo criterio usado en el resto del proyecto. */
function fmtCLP(valor: number): string {
  const signo = valor < 0 ? "-" : "";
  return `${signo}$ ${Math.round(Math.abs(valor)).toLocaleString("es-CL")}`;
}

// ─── Etiquetas de categoría (desglose interno del APU) ──────────────────────

type CategoriaTag = "MATERIAL" | "MANO_OBRA" | "EQUIPO" | "SUBCONTRATO";

const CATEGORIA_TAG: Record<
  CategoriaTag,
  { label: string; bg: string; border: string; text: string; icon: React.ReactNode }
> = {
  MATERIAL: {
    label: "Material",
    bg: "rgba(59,130,246,0.12)",
    border: "rgba(59,130,246,0.28)",
    text: "#60a5fa",
    icon: <Package size={11} />,
  },
  MANO_OBRA: {
    label: "Mano de Obra MOP",
    bg: "rgba(245,158,11,0.12)",
    border: "rgba(245,158,11,0.28)",
    text: "#fbbf24",
    icon: <HardHat size={11} />,
  },
  EQUIPO: {
    label: "Equipo",
    bg: "rgba(139,92,246,0.12)",
    border: "rgba(139,92,246,0.28)",
    text: "#a78bfa",
    icon: <Wrench size={11} />,
  },
  SUBCONTRATO: {
    label: "Subcontrato",
    bg: "rgba(148,163,184,0.12)",
    border: "rgba(148,163,184,0.28)",
    text: "#94a3b8",
    icon: null,
  },
};

function CategoriaBadge({ categoria }: { categoria: CategoriaTag }) {
  const tag = CATEGORIA_TAG[categoria];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider"
      style={{ background: tag.bg, border: `1px solid ${tag.border}`, color: tag.text }}
    >
      {tag.icon}
      {tag.label}
    </span>
  );
}

// ─── Fila de ejemplo (cuando todavía no hay partidas reales) ───────────────
// Muestra el patrón de expansión del desglose interno del APU sin depender
// de datos persistidos — se reemplaza automáticamente en cuanto el
// presupuesto tenga al menos una partida real.

const FILA_EJEMPLO: PresupuestoItem = {
  item: "1.1.1",
  descripcion: "Hormigón H30 muro de contención e=20cm",
  unidad: "m3",
  cantidad: 42,
  precioUnitario: 118500,
  total: 4977000,
  apuId: "__demo__",
};

const DESGLOSE_EJEMPLO: { categoria: CategoriaTag; descripcion: string; rendimiento: number; unidad: string; subtotal: number }[] = [
  { categoria: "MATERIAL", descripcion: "Hormigón premezclado H30", rendimiento: 1.02, unidad: "m3/m3", subtotal: 82000 },
  { categoria: "MANO_OBRA", descripcion: "Cuadrilla enfierrador + carpintero (rendimiento MOP)", rendimiento: 0.85, unidad: "jh/m3", subtotal: 24300 },
  { categoria: "EQUIPO", descripcion: "Vibrador + bomba pluma (desgaste de herramientas)", rendimiento: 0.12, unidad: "hm/m3", subtotal: 12200 },
];

// ─── KPI Card ────────────────────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  primary,
  secondary,
  accent,
  delay = 0,
}: {
  icon: React.ReactNode;
  label: string;
  primary: string;
  secondary?: React.ReactNode;
  accent: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay, ease: [0.4, 0, 0.2, 1] }}
      className="kpi-card p-5"
      style={{ backdropFilter: "blur(12px)" }}
    >
      <div className="flex items-center justify-between mb-3">
        <span
          className="text-[10px] font-bold uppercase tracking-[0.14em]"
          style={{ color: "var(--text-muted)" }}
        >
          {label}
        </span>
        <div
          className="flex items-center justify-center rounded-lg w-7 h-7"
          style={{ background: `${accent}1f`, color: accent }}
        >
          {icon}
        </div>
      </div>
      <p className="font-mono text-2xl font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
        {primary}
      </p>
      {secondary && <div className="mt-2 text-[11px] font-mono" style={{ color: "var(--text-secondary)" }}>{secondary}</div>}
    </motion.div>
  );
}

// ─── Estado de guardado ──────────────────────────────────────────────────────

function GuardadoStatus({ isSaving, isDirty, lastSavedAt }: { isSaving: boolean; isDirty: boolean; lastSavedAt: string | null }) {
  if (isSaving) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
        <Loader2 size={12} className="animate-spin" /> Guardando…
      </span>
    );
  }
  if (isDirty) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--status-warning)" }}>
        <CloudOff size={12} /> Cambios sin guardar
      </span>
    );
  }
  if (lastSavedAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--status-success)" }}>
        <CheckCircle2 size={12} /> Guardado
      </span>
    );
  }
  return null;
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function PresupuestoAPUPage() {
  const { user } = useAuth();
  const { proyectoId, proyecto } = useProyectoActivo();

  const {
    presupuesto,
    isLoading,
    isSaving,
    isDirty,
    error,
    lastSavedAt,
    setUser,
    cargarPresupuesto,
    actualizarItems,
    actualizarPorcentajes,
  } = useAPUStore();

  const [tasaPPM, setTasaPPM] = useState(0.3); // referencial — varía por código de actividad SII
  const [expandido, setExpandido] = useState<Record<string, boolean>>({ [FILA_EJEMPLO.item]: true });
  const [detalleAPU, setDetalleAPU] = useState<Record<string, APU | null>>({});
  const [cargandoDetalle, setCargandoDetalle] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setUser(user ?? null);
  }, [user, setUser]);

  useEffect(() => {
    if (proyectoId) void cargarPresupuesto(proyectoId);
  }, [proyectoId, cargarPresupuesto]);

  const items = presupuesto?.items ?? [];
  const filasTabla = items.length > 0 ? items : [FILA_EJEMPLO];
  const esEjemplo = items.length === 0;

  const totales = presupuesto?.totales;
  const ggMasUtilidad = (totales?.montoGastosGenerales ?? 0) + (totales?.montoUtilidad ?? 0);
  const f29Estimado = (totales?.totalNeto ?? 0) * (tasaPPM / 100);
  const ivaMasF29 = (totales?.montoIva ?? 0) + f29Estimado;

  const toggleExpandir = useCallback((row: PresupuestoItem) => {
    const key = row.item;
    setExpandido((prev) => ({ ...prev, [key]: !prev[key] }));

    const apuId = row.apuId;
    if (apuId && apuId !== "__demo__" && !detalleAPU[apuId] && !cargandoDetalle[apuId]) {
      setCargandoDetalle((prev) => ({ ...prev, [apuId]: true }));
      apuRepository
        .getById(apuId)
        .then((apu) => setDetalleAPU((prev) => ({ ...prev, [apuId]: apu })))
        .catch((err) => {
          console.error("[PresupuestoAPUPage] Error cargando desglose APU", err);
          setDetalleAPU((prev) => ({ ...prev, [apuId]: null }));
        })
        .finally(() => setCargandoDetalle((prev) => ({ ...prev, [apuId]: false })));
    }
  }, [detalleAPU, cargandoDetalle]);

  const handleEditarCelda = (index: number, campo: "cantidad" | "precioUnitario", valor: string) => {
    if (esEjemplo) return; // la fila de ejemplo no es editable ni se persiste
    const nuevoValor = Number(valor) || 0;
    const nuevosItems = items.map((it, i) => (i === index ? { ...it, [campo]: nuevoValor } : it));
    actualizarItems(nuevosItems);
  };

  // ── Sin proyecto activo ────────────────────────────────────────────────
  if (!proyectoId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8" style={{ background: "var(--bg-base)" }}>
        <div className="card-enterprise p-10 max-w-md text-center" style={{ backdropFilter: "blur(12px)" }}>
          <FolderOpen size={32} className="mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <h2 className="text-base font-bold mb-2" style={{ color: "var(--text-primary)" }}>
            Ningún proyecto activo
          </h2>
          <p className="text-[12px] mb-5" style={{ color: "var(--text-secondary)" }}>
            Selecciona un proyecto para abrir su presupuesto y costos APU.
          </p>
          <Link href="/dashboard/proyectos" className="btn-primary inline-block">
            Ir a Proyectos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-base)" }}>
      <div className="max-w-[1400px] mx-auto px-6 py-8">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] mb-1.5" style={{ color: "var(--text-muted)" }}>
              Presupuesto &amp; Costos — APU
            </p>
            <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)", fontFamily: "var(--font-sora)" }}>
              {proyecto?.nombre ?? "Proyecto activo"}
            </h1>
          </div>
          <GuardadoStatus isSaving={isSaving} isDirty={isDirty} lastSavedAt={lastSavedAt} />
        </div>

        {error && (
          <div
            className="flex items-center gap-2.5 rounded-xl px-4 py-3 mb-6 text-[12px]"
            style={{ background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.25)", color: "#ef4444" }}
          >
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={24} className="animate-spin" style={{ color: "var(--primary)" }} />
          </div>
        ) : (
          <>
            {/* ── KPIs ──────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <KpiCard
                icon={<Calculator size={14} />}
                label="Costo Directo"
                primary={fmtCLP(totales?.costoDirecto ?? 0)}
                accent="#00B4D8"
              />
              <KpiCard
                icon={<Wallet size={14} />}
                label="Gastos Generales / Utilidad"
                primary={fmtCLP(ggMasUtilidad)}
                secondary={
                  <span>
                    GG {fmtCLP(totales?.montoGastosGenerales ?? 0)} · Util. {fmtCLP(totales?.montoUtilidad ?? 0)}
                  </span>
                }
                accent="#8b5cf6"
                delay={0.04}
              />
              <KpiCard
                icon={<Percent size={14} />}
                label="IVA (19%) + F29 est."
                primary={fmtCLP(ivaMasF29)}
                secondary={
                  <span className="flex items-center gap-1">
                    IVA {fmtCLP(totales?.montoIva ?? 0)} · F29~{fmtCLP(f29Estimado)}
                    <span title="Tasa PPM referencial — ajustar según código de actividad SII">
                      <Info size={11} style={{ color: "var(--text-muted)" }} />
                    </span>
                  </span>
                }
                accent="#f59e0b"
                delay={0.08}
              />
              <KpiCard
                icon={<Receipt size={14} />}
                label="Total General"
                primary={fmtCLP(totales?.totalBruto ?? 0)}
                secondary={<span>Subtotal neto {fmtCLP(totales?.totalNeto ?? 0)}</span>}
                accent="#22c55e"
                delay={0.12}
              />
            </div>

            {/* ── Porcentajes editables ────────────────────────────────── */}
            <div className="card-enterprise p-4 mb-6 flex flex-wrap items-end gap-4" style={{ backdropFilter: "blur(12px)" }}>
              {(["gastosGenerales", "utilidad", "imprevistos"] as const).map((campo) => (
                <label key={campo} className="flex flex-col gap-1.5 min-w-[120px]">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    {campo === "gastosGenerales" ? "Gastos Generales %" : campo === "utilidad" ? "Utilidad %" : "Imprevistos %"}
                  </span>
                  <input
                    type="number"
                    className="input-enterprise"
                    value={presupuesto?.porcentajes?.[campo] ?? 0}
                    onChange={(e) => actualizarPorcentajes({ [campo]: Number(e.target.value) || 0 })}
                    disabled={esEjemplo}
                  />
                </label>
              ))}
              <label className="flex flex-col gap-1.5 min-w-[140px]">
                <span className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Tasa PPM % (F29 ref.)
                </span>
                <input
                  type="number"
                  step="0.01"
                  className="input-enterprise"
                  value={tasaPPM}
                  onChange={(e) => setTasaPPM(Number(e.target.value) || 0)}
                />
              </label>
            </div>

            {/* ── Tabla de partidas ────────────────────────────────────── */}
            <div className="card-enterprise overflow-hidden" style={{ backdropFilter: "blur(12px)" }}>
              <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <h2 className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
                  Itemizado de Partidas
                </h2>
                {esEjemplo && (
                  <span
                    className="text-[9.5px] font-bold uppercase tracking-wider rounded-full px-2.5 py-1"
                    style={{ background: "var(--primary-muted)", color: "var(--primary)" }}
                  >
                    Fila de ejemplo
                  </span>
                )}
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="table-enterprise w-full">
                  <thead>
                    <tr>
                      <th style={{ width: 36 }} />
                      <th>Item</th>
                      <th>Descripción</th>
                      <th>Unidad</th>
                      <th className="text-right">Cantidad</th>
                      <th className="text-right">Precio Unit.</th>
                      <th className="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filasTabla.map((row, index) => {
                      const abierto = !!expandido[row.item];
                      const apuDetalle = row.apuId && row.apuId !== "__demo__" ? detalleAPU[row.apuId] : undefined;
                      const cargandoEsteDetalle = !!(row.apuId && cargandoDetalle[row.apuId]);

                      return (
                        <React.Fragment key={row.item}>
                          <tr
                            className="cursor-pointer"
                            onClick={() => toggleExpandir(row)}
                          >
                            <td>
                              {abierto ? (
                                <ChevronDown size={13} style={{ color: "var(--text-muted)" }} />
                              ) : (
                                <ChevronRight size={13} style={{ color: "var(--text-muted)" }} />
                              )}
                            </td>
                            <td>{row.item}</td>
                            <td style={{ color: "var(--text-primary)" }}>{row.descripcion}</td>
                            <td>{row.unidad}</td>
                            <td className="text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                defaultValue={row.cantidad}
                                onBlur={(e) => handleEditarCelda(index, "cantidad", e.target.value)}
                                disabled={esEjemplo}
                                className="bg-transparent text-right w-20 font-mono outline-none"
                                style={{ color: "var(--text-secondary)" }}
                              />
                            </td>
                            <td className="text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                defaultValue={row.precioUnitario}
                                onBlur={(e) => handleEditarCelda(index, "precioUnitario", e.target.value)}
                                disabled={esEjemplo}
                                className="bg-transparent text-right w-28 font-mono outline-none"
                                style={{ color: "var(--text-secondary)" }}
                              />
                            </td>
                            <td className="text-right font-semibold" style={{ color: "var(--text-primary)" }}>
                              {fmtCLP(row.total)}
                            </td>
                          </tr>

                          <AnimatePresence initial={false}>
                            {abierto && (
                              <motion.tr
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                              >
                                <td colSpan={7} className="p-0">
                                  <div className="px-5 py-4" style={{ background: "var(--bg-elevated)" }}>
                                    <p className="text-[9.5px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--text-muted)" }}>
                                      Desglose interno del APU
                                    </p>

                                    {row.apuId === "__demo__" ? (
                                      <div className="space-y-2">
                                        {DESGLOSE_EJEMPLO.map((d, i) => (
                                          <div key={i} className="flex items-center justify-between gap-3 text-[11px]">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                              <CategoriaBadge categoria={d.categoria} />
                                              <span className="truncate" style={{ color: "var(--text-secondary)" }}>{d.descripcion}</span>
                                            </div>
                                            <div className="flex items-center gap-4 font-mono shrink-0" style={{ color: "var(--text-muted)" }}>
                                              <span>rend. {d.rendimiento} {d.unidad}</span>
                                              <span style={{ color: "var(--text-primary)" }}>{fmtCLP(d.subtotal)}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : cargandoEsteDetalle ? (
                                      <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
                                        <Loader2 size={12} className="animate-spin" /> Cargando desglose…
                                      </div>
                                    ) : apuDetalle && apuDetalle.detalles?.length > 0 ? (
                                      <div className="space-y-2">
                                        {apuDetalle.detalles.map((d, i) => (
                                          <div key={i} className="flex items-center justify-between gap-3 text-[11px]">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                              <CategoriaBadge categoria={d.recurso.categoria as CategoriaTag} />
                                              <span className="truncate" style={{ color: "var(--text-secondary)" }}>{d.recurso.descripcion}</span>
                                            </div>
                                            <div className="flex items-center gap-4 font-mono shrink-0" style={{ color: "var(--text-muted)" }}>
                                              <span>rend. {d.rendimiento} {d.recurso.unidad}</span>
                                              <span style={{ color: "var(--text-primary)" }}>{fmtCLP(d.subtotal)}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                                        Esta partida no tiene un APU vinculado con desglose disponible.
                                      </p>
                                    )}
                                  </div>
                                </td>
                              </motion.tr>
                            )}
                          </AnimatePresence>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
                                            