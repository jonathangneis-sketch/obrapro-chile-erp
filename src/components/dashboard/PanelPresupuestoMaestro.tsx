"use client";

import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign,
  CalendarRange,
  Receipt,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Check,
  FileText,
  TrendingUp,
  AlertTriangle,
  Download,
  Edit3,
  Save,
  X,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  presupuestoMaestroService,
  Partida,
  EDP,
  EDPPartida,
} from "@/lib/services/presupuestoMaestroService";
import { obtenerCubicacionesProyecto } from "@/lib/repositories/cubicacionRepo";
import { LineaCubicacion } from "@/lib/engines/cubicacionEngine";
import { APURepository } from "@/lib/repositories/APURepository";
import { APU } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { calcularResumenCostos } from "@/components/finanzas/ResumenDisponibleObra";
import type { Gasto } from "@/types/finanzas";
import type { OrdenCompra } from "@/types/abastecimiento";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import { PDFService } from "@/lib/services/pdfService";
import type { Presupuesto } from "@/types/presupuestos";
import ResumenDisponibleObra from "@/components/finanzas/ResumenDisponibleObra";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { IVA_TASA, IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";

type ActiveTab = "partidas" | "gantt" | "edp";

const ESTADO_COLORS: Record<EDP["estado"], string> = {
  borrador: "bg-[var(--bg-base)] dark:bg-zinc-800 text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
  enviado: "bg-amber-500/20 text-amber-400",
  aprobado: "bg-blue-500/20 text-blue-400",
  pagado: "bg-emerald-500/20 text-emerald-400",
};

const ESTADO_LABELS: Record<EDP["estado"], string> = {
  borrador: "Borrador",
  enviado: "Enviado",
  aprobado: "Aprobado",
  pagado: "Pagado ✓",
};

function formatCLP(n: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────
function TabButton({
  id,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  id: string;
  label: string;
  icon: React.ElementType;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-900/30"
          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:text-zinc-300",
      )}
    >
      <Icon size={15} />
      {label}
    </button>
  );
}

// ─── PARTIDAS TAB ─────────────────────────────────────────────────────────────
function PartidasTab({
  partidas,
  proyectoId,
  proyectoNombre,
  configEconomica,
}: {
  partidas: Partida[];
  proyectoId: string;
  proyectoNombre?: string;
  configEconomica: ConfiguracionEconomica | null;
}) {
  const { sesion } = useAuth();
  const [editId, setEditId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Partida>>({});

  const [isSyncingCubicaciones, setIsSyncingCubicaciones] = useState(false);

  const syncCubicaciones = async () => {
    if (!proyectoId) return;
    setIsSyncingCubicaciones(true);
    try {
      const cubicaciones = await obtenerCubicacionesProyecto(proyectoId);
      if (!cubicaciones || cubicaciones.length === 0) {
        alert("No hay cubicaciones guardadas para este proyecto.");
        setIsSyncingCubicaciones(false);
        return;
      }
      
      const ultimaCubicacion = cubicaciones[0];
      const lineas: LineaCubicacion[] = ultimaCubicacion.lineas || [];

      if (lineas.length === 0) {
        alert("La cubicación más reciente está vacía.");
        setIsSyncingCubicaciones(false);
        return;
      }

      let count = 0;
      for (const linea of lineas) {
        if (partidas.find(p => p.descripcion === linea.partidaId)) continue;

        const nueva: Partida = {
          id: crypto.randomUUID(),
          codigo: `CUB-${(partidas.length + count + 1).toString().padStart(3, "0")}`,
          descripcion: linea.partidaId,
          unidad: linea.resultadoNeto.unidadNormativa,
          cantidad: linea.resultadoNeto.cantidadCompra || 0,
          precioUnitario: 0,
          subtotal: 0,
          itemId: "",
          avancePct: 0,
        };
        await presupuestoMaestroService.savePartida(proyectoId, nueva);
        count++;
      }

      alert(`Se sincronizaron ${count} partidas desde Cubicaciones exitosamente. Recuerda asignarles un Precio Unitario (APU).`);
    } catch (error) {
      console.error(error);
      alert("Error al sincronizar cubicaciones.");
    } finally {
      setIsSyncingCubicaciones(false);
    }
  };

  // Modal Importar APU
  const [showImportApu, setShowImportApu] = useState(false);
  const [apusCatalog, setApusCatalog] = useState<APU[]>([]);
  const [isLoadingApus, setIsLoadingApus] = useState(false);

  const loadApus = async () => {
    if (!sesion?.organizationId) return;
    setIsLoadingApus(true);
    try {
      const repo = new APURepository();
      const list = await repo.listByOrganization(sesion.organizationId);
      setApusCatalog(list);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingApus(false);
    }
  };

  const importApu = async (apu: APU) => {
    const nueva: Partida = {
      id: crypto.randomUUID(),
      codigo: apu.codigo,
      descripcion: apu.descripcion,
      unidad: apu.unidad,
      cantidad: 1, // Por defecto 1, el usuario lo edita
      precioUnitario: apu.costoDirecto,
      subtotal: apu.costoDirecto,
      itemId: apu.id, // Guardamos el ID del APU aquí para referencia
      avancePct: 0,
    };
    await presupuestoMaestroService.savePartida(proyectoId, nueva);
    setShowImportApu(false);
  };

  const addPartida = async () => {
    const nueva: Partida = {
      id: crypto.randomUUID(),
      codigo: `P-${(partidas.length + 1).toString().padStart(3, "0")}`,
      descripcion: "Nueva partida",
      unidad: "m²",
      cantidad: 1,
      precioUnitario: 0,
      subtotal: 0,
      itemId: "",
      avancePct: 0,
    };
    await presupuestoMaestroService.savePartida(proyectoId, nueva);
    setEditId(nueva.id);
    setEditData(nueva);
  };

  const saveEdit = async () => {
    if (!editId) return;
    const base = partidas.find((p) => p.id === editId);
    if (base) {
      const merged = { ...base, ...editData };
      merged.subtotal = merged.cantidad * merged.precioUnitario;
      await presupuestoMaestroService.savePartida(proyectoId, merged);
    }
    setEditId(null);
    setEditData({});
  };

  const deletePartida = async (id: string) => {
    await presupuestoMaestroService.deletePartida(proyectoId, id);
  };

  const total = partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
  // Cierre financiero NCh 1156 real (CD → GG → Imprevistos → Utilidad → IVA),
  // usando el único motor de dominio (calcularCierreFinanciero). Antes esta
  // pestaña calculaba "Total con IVA" como costoDirecto*1.19 directo, sin
  // Gastos Generales, Utilidad ni Imprevistos — un presupuesto contractual
  // real jamás es solo CD+IVA; esa cifra subvaloraba el total en el margen
  // completo del contratista (típicamente 15-30%+ del CD).
  const cierre = calcularCierreFinanciero(
    total,
    configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
            Presupuesto Maestro
          </p>
          <p className="text-2xl font-black text-emerald-400 font-mono">
            {formatCLP(cierre.totalPresupuesto)}
          </p>
          <p className="text-[9.5px] text-[var(--text-muted)]">
            total contractual · incluye GG, imprevistos, utilidad e IVA
          </p>
        </div>
        <div className="flex gap-2">
          {partidas.length > 0 && (
            <button
              onClick={() => {
                // Propuesta exportable — broche del wedge (21-jul-2026).
                // Mapea partidas + cierre NCh1156 al contrato Presupuesto
                // que consume PDFService.generateBudgetPDF.
                void PDFService.generateBudgetPDF(
                  {
                    id: proyectoId,
                    proyectoId,
                    version: 1,
                    items: partidas.map((p) => ({
                      item: p.codigo,
                      descripcion: p.descripcion,
                      unidad: p.unidad,
                      cantidad: p.cantidad,
                      precioUnitario: p.precioUnitario,
                      total: p.cantidad * p.precioUnitario,
                    })),
                    porcentajes: {
                      gastosGenerales: cierre.gastosGenerales.pct,
                      utilidad: cierre.utilidad.pct,
                      imprevistos: cierre.imprevistos.pct,
                      iva: cierre.ivaPct,
                    },
                    totales: {
                      costoDirecto: cierre.costoDirecto,
                      montoGastosGenerales: cierre.gastosGenerales.monto,
                      montoUtilidad: cierre.utilidad.monto,
                      montoImprevistos: cierre.imprevistos.monto,
                      totalNeto: cierre.subtotalNeto,
                      montoIva: cierre.montoIva,
                      totalBruto: cierre.totalPresupuesto,
                    },
                  } as Presupuesto,
                  proyectoNombre || "Proyecto",
                );
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 transition-all"
            >
              <FileText size={14} /> Exportar Propuesta PDF
            </button>
          )}
          <button
            onClick={() => {
              window.location.href = `/dashboard/proyectos/${proyectoId}/presupuesto/importar`;
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--bg-surface)] text-blue-500 border border-blue-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500/10 transition-all"
          >
            <FileText size={14} /> Importar CSV
          </button>
          <button
            onClick={syncCubicaciones}
            disabled={isSyncingCubicaciones}
            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--bg-surface)] text-purple-500 border border-purple-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-purple-500/10 transition-all disabled:opacity-50"
          >
            {isSyncingCubicaciones ? <span className="animate-spin">⌛</span> : <RefreshCw size={14} />}
            Sincronizar Cubicación
          </button>
          <button
            onClick={() => {
              setShowImportApu(true);
              loadApus();
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-[var(--bg-elevated)] transition-all"
          >
            <Download size={14} /> Importar APU
          </button>
          <button
            onClick={addPartida}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all"
          >
            <Plus size={14} /> Agregar Partida
          </button>
        </div>
      </div>

      {/*
        Disponible real (07-ago-2026). Muestra el dinero que ya NO está
        disponible aunque todavía no se haya gastado: las OC aprobadas
        comprometen costo desde el momento de la aprobación
        (procesarAprobacionCascade). Sin esta vista, aprobar varias OC seguidas
        dejaba el presupuesto viéndose sano hasta que llegaban todas juntas.
        Compara contra COSTO DIRECTO, no contra el total contractual de arriba
        — ver la nota de criterio contable en el propio componente.
      */}
      <ResumenDisponibleObra partidas={partidas} />

      <div className="rounded-2xl border border-[var(--border-default)] overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 bg-[var(--bg-base)] dark:bg-zinc-800/60 text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] items-center">
          <div className="col-span-1">Código</div>
          <div className="col-span-3">Descripción</div>
          <div className="col-span-1 text-center">Unidad</div>
          <div className="col-span-1 text-right">Cant.</div>
          <div className="col-span-1 text-right">P. Unit.</div>
          <div className="col-span-1 text-right">Subtotal</div>
          <div className="col-span-2 text-right">Incurrido</div>
          <div className="col-span-1 text-right">Desviación</div>
          <div className="col-span-1" />
        </div>

        {partidas.length === 0 ? (
          <div className="py-16 text-center">
            <DollarSign size={40} className="mx-auto text-[var(--text-primary)] mb-3" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              Sin partidas. Agrega la primera.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {partidas.map((p) => (
              <div key={p.id}>
                {editId === p.id ? (
                  <div className="grid grid-cols-12 gap-2 px-5 py-3 items-center bg-[var(--bg-base)] dark:bg-zinc-800/40">
                    <input
                      className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs font-mono text-[var(--text-primary)] dark:text-zinc-100 outline-none"
                      value={editData.codigo ?? ""}
                      onChange={(e) =>
                        setEditData((prev) => ({
                          ...prev,
                          codigo: e.target.value,
                        }))
                      }
                    />
                    <input
                      className="col-span-3 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none"
                      value={editData.descripcion ?? ""}
                      onChange={(e) =>
                        setEditData((prev) => ({
                          ...prev,
                          descripcion: e.target.value,
                        }))
                      }
                    />
                    <input
                      className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-center"
                      value={editData.unidad ?? ""}
                      onChange={(e) =>
                        setEditData((prev) => ({
                          ...prev,
                          unidad: e.target.value,
                        }))
                      }
                    />
                    <input
                      type="number"
                      className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-right"
                      value={editData.cantidad ?? 0}
                      onChange={(e) =>
                        setEditData((prev) => ({
                          ...prev,
                          cantidad: Number(e.target.value),
                        }))
                      }
                    />
                    <input
                      type="number"
                      className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-right"
                      value={editData.precioUnitario ?? 0}
                      onChange={(e) =>
                        setEditData((prev) => ({
                          ...prev,
                          precioUnitario: Number(e.target.value),
                        }))
                      }
                    />
                    <div className="col-span-1 text-right text-xs font-mono text-blue-400">
                      {formatCLP(
                        (editData.cantidad ?? 0) *
                          (editData.precioUnitario ?? 0),
                      )}
                    </div>
                    <div className="col-span-2 text-right text-xs font-mono text-[var(--text-secondary)]">
                      {/* En modo edición no se edita el incurrido directamente */}
                      {formatCLP(p.costoIncurridoTotal || 0)}
                    </div>
                    <div className="col-span-1 text-right text-xs font-mono">
                      {/* Desviacion */}
                    </div>
                    <div className="col-span-1 flex gap-1 justify-end">
                      <button
                        onClick={saveEdit}
                        className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        onClick={() => setEditId(null)}
                        className="p-1.5 rounded-lg bg-zinc-700 text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:bg-zinc-600 transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-2 px-5 py-3 items-center hover:bg-[var(--bg-base)] dark:bg-zinc-800/30 transition-colors group">
                    <div className="col-span-1 text-[10px] font-mono text-[var(--text-secondary)]">
                      {p.codigo}
                    </div>
                    <div className="col-span-3">
                      <p className="text-[11px] font-medium text-[var(--text-primary)] dark:text-zinc-100 line-clamp-2">
                        {p.descripcion}
                      </p>
                      {p.avancePct > 0 && (
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-16 h-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{ width: `${p.avancePct}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-bold text-blue-400">
                            {p.avancePct}%
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="col-span-1 text-center text-xs text-[var(--text-secondary)]">
                      {p.unidad}
                    </div>
                    <div className="col-span-1 text-right text-xs font-mono text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                      {p.cantidad.toLocaleString("es-CL")}
                    </div>
                    <div className="col-span-1 text-right text-xs font-mono text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                      {formatCLP(p.precioUnitario)}
                    </div>
                    <div className="col-span-1 text-right text-[11px] font-mono font-bold text-blue-400">
                      {formatCLP(p.cantidad * p.precioUnitario)}
                    </div>

                    <div className="col-span-2 text-right text-[11px] font-mono font-bold text-emerald-400">
                      {formatCLP(p.costoIncurridoTotal || 0)}
                    </div>

                    <div className="col-span-1 text-right text-[10px] font-mono font-bold">
                      {(() => {
                        const saldo =
                          p.cantidad * p.precioUnitario -
                          (p.costoIncurridoTotal || 0);
                        const isNegative = saldo < 0;
                        return (
                          <span
                            className={
                              isNegative ? "text-red-400" : "text-[var(--text-secondary)]"
                            }
                          >
                            {formatCLP(saldo)}
                          </span>
                        );
                      })()}
                    </div>

                    <div className="col-span-1 flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => {
                          setEditId(p.id);
                          setEditData(p);
                        }}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-zinc-700 transition-colors"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        onClick={() => deletePartida(p.id)}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-400 hover:bg-zinc-700 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Totales — cierre financiero NCh 1156 completo (CD → GG → Imprevistos → Utilidad → IVA) */}
        {partidas.length > 0 && (
          <div className="border-t border-zinc-300 dark:border-zinc-700 bg-[var(--bg-base)] dark:bg-zinc-800/40 px-5 py-4 space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>Costo Directo</span>
              <span className="font-mono">{formatCLP(cierre.costoDirecto)}</span>
            </div>
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>Gastos Generales ({cierre.gastosGenerales.pct}%)</span>
              <span className="font-mono">
                {formatCLP(cierre.gastosGenerales.monto)}
              </span>
            </div>
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>Imprevistos ({cierre.imprevistos.pct}%)</span>
              <span className="font-mono">
                {formatCLP(cierre.imprevistos.monto)}
              </span>
            </div>
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>Utilidad ({cierre.utilidad.pct}%)</span>
              <span className="font-mono">{formatCLP(cierre.utilidad.monto)}</span>
            </div>
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)] pt-1.5 border-t border-zinc-300 dark:border-zinc-700">
              <span>Subtotal Neto</span>
              <span className="font-mono">{formatCLP(cierre.subtotalNeto)}</span>
            </div>
            <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>IVA ({cierre.ivaPct}%)</span>
              <span className="font-mono">{formatCLP(cierre.montoIva)}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-emerald-400 pt-1.5 border-t border-zinc-300 dark:border-zinc-700">
              <span className="uppercase tracking-wider">Total Presupuesto</span>
              <span className="font-mono">
                {formatCLP(cierre.totalPresupuesto)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* MODAL IMPORTAR APU */}
      <AnimatePresence>
        {showImportApu && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-default)]">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Catálogo de APUs
                </h3>
                <button
                  onClick={() => setShowImportApu(false)}
                  className="p-2 text-[var(--text-muted)] hover:text-white bg-zinc-800 rounded-lg"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto">
                {isLoadingApus ? (
                  <div className="text-center py-10 text-[var(--text-secondary)] text-sm">
                    Cargando APUs...
                  </div>
                ) : apusCatalog.length === 0 ? (
                  <div className="text-center py-10 text-[var(--text-secondary)] text-sm">
                    No hay APUs en el catálogo.
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {apusCatalog.map((apu) => (
                      <div
                        key={apu.id}
                        className="flex items-center justify-between p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl hover:bg-[var(--bg-elevated)] transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                              {apu.codigo}
                            </span>
                            <span className="text-xs font-bold text-[var(--text-primary)]">
                              {apu.descripcion}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
                            <span>Unidad: {apu.unidad}</span>
                            <span>
                              Costo Directo:{" "}
                              <strong className="text-emerald-400">
                                {formatCLP(apu.costoDirecto)}
                              </strong>
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => importApu(apu)}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-colors"
                        >
                          Importar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── EDP TAB ─────────────────────────────────────────────────────────────────
function EDPTab({
  edps,
  partidas,
  proyectoId,
}: {
  edps: EDP[];
  partidas: Partida[];
  proyectoId: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newObs, setNewObs] = useState("");

  const totalPagado = edps
    .filter((e) => e.estado === "pagado")
    .reduce((s, e) => s + e.montoTotal, 0);
  const totalAprobado = edps
    .filter((e) => e.estado === "aprobado")
    .reduce((s, e) => s + e.montoTotal, 0);

  const createEDP = async () => {
    const edpPartidas: EDPPartida[] = partidas.map((p) => {
      const ultEDP = [...edps]
        .reverse()
        .find((e) => e.partidas.find((ep) => ep.partidaId === p.id));
      const avanceAnterior =
        ultEDP?.partidas.find((ep) => ep.partidaId === p.id)?.avancePct ?? 0;
      return {
        partidaId: p.id,
        descripcion: p.descripcion,
        avancePct: avanceAnterior,
        avanceAnteriorPct: avanceAnterior,
        cantidadContrato: p.cantidad,
        precioUnitario: p.precioUnitario,
        montoEDP: 0,
      };
    });

    const nuevo: EDP = {
      id: crypto.randomUUID(),
      numero: edps.length + 1,
      fecha: new Date().toISOString().split("T")[0],
      estado: "borrador",
      partidas: edpPartidas,
      montoNeto: 0,
      iva: 0,
      montoTotal: 0,
      observaciones: newObs,
    };

    await presupuestoMaestroService.saveEDP(proyectoId, nuevo);

    setCreating(false);
    setNewObs("");
    setExpandedId(nuevo.id);
  };

  const updateEDPPartida = async (
    edp: EDP,
    partidaId: string,
    avancePct: number,
  ) => {
    const newPartidas = edp.partidas.map((ep) => {
      if (ep.partidaId !== partidaId) return ep;
      const deltaAvance = Math.max(0, avancePct - ep.avanceAnteriorPct);
      const monto =
        (deltaAvance / 100) * ep.cantidadContrato * ep.precioUnitario;
      return { ...ep, avancePct, montoEDP: monto };
    });
    const montoNeto = newPartidas.reduce((s, ep) => s + ep.montoEDP, 0);
    const updatedEDP = {
      ...edp,
      partidas: newPartidas,
      montoNeto,
      iva: montoNeto * IVA_TASA,
      montoTotal: montoNeto * IVA_DIVISOR_BRUTO,
    };

    await presupuestoMaestroService.saveEDP(proyectoId, updatedEDP);
  };

  const advanceEstado = async (edp: EDP) => {
    const order: EDP["estado"][] = [
      "borrador",
      "enviado",
      "aprobado",
      "pagado",
    ];
    const idx = order.indexOf(edp.estado);
    const newEstado = order[Math.min(idx + 1, 3)];
    await presupuestoMaestroService.updateEDPEstado(
      proyectoId,
      edp.id,
      newEstado,
    );
  };

  const exportEDP = (edp: EDP) => {
    const rows = edp.partidas
      .filter((ep) => ep.montoEDP > 0)
      .map(
        (ep) =>
          `<tr><td>${ep.descripcion}</td><td style="text-align:center">${ep.avanceAnteriorPct}%</td><td style="text-align:center">${ep.avancePct}%</td><td style="text-align:right">${formatCLP(ep.montoEDP)}</td></tr>`,
      )
      .join("");

    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>
    <style>body{font-family:Arial,sans-serif;font-size:10pt;padding:20mm;color:#1a1a2e}
    h1{font-size:18pt;color:#2D6BE4;border-bottom:3px solid #2D6BE4;padding-bottom:8px}
    table{width:100%;border-collapse:collapse;margin-top:16px}
    th{background:#F1F5F9;padding:8px 12px;text-align:left;font-size:8pt;font-weight:700;text-transform:uppercase;letter-spacing:.5px;border:1px solid #E2E8F0}
    td{padding:8px 12px;border:1px solid #E2E8F0;font-size:9pt}
    .total{font-weight:700;font-size:11pt;text-align:right;margin-top:12px}
    .estado{display:inline-block;padding:2px 10px;border-radius:20px;font-size:8pt;font-weight:700;text-transform:uppercase;background:#EFF6FF;color:#2D6BE4}</style>
    </head><body>
    <h1>Estado de Pago N° ${edp.numero}</h1>
    <p><strong>Fecha:</strong> ${edp.fecha} &nbsp;&nbsp; <span class="estado">${ESTADO_LABELS[edp.estado]}</span></p>
    <p><strong>Observaciones:</strong> ${edp.observaciones || "—"}</p>
    <table><thead><tr><th>Partida</th><th>Avance Anterior</th><th>Avance Actual</th><th>Monto EDP</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="total"><p>Monto Neto: ${formatCLP(edp.montoNeto)}</p><p>IVA (19%): ${formatCLP(edp.iva)}</p><p style="font-size:14pt;color:#2D6BE4">Total: ${formatCLP(edp.montoTotal)}</p></div>
    <p style="margin-top:32px;font-size:7pt;color:#94A3B8">Generado por ObraPro Chile · EDP N°${edp.numero}</p>
    </body></html>`;
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 400);
    }
  };

  return (
    <div className="space-y-4">
      {/* ⚠ Aviso: esta pestaña es un seguimiento simplificado, NO el motor
          legal de facturación. No calcula retención ni valida el
          Certificado F30-1 del subcontratista (responsabilidad solidaria,
          Ley de Subcontratación) antes de aprobar un pago — el motor real
          que sí aplica esas reglas vive en Finanzas > Estados de Pago
          (proyectos/{id}/finanzas/edp, edpService.ts). Usar esta pestaña
          para facturación real expone al proyecto a pagar sin retención o
          sin verificar cumplimiento legal del subcontratista. */}
      <div className="flex items-start gap-3 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10">
        <AlertTriangle
          size={16}
          className="text-amber-500 shrink-0 mt-0.5"
        />
        <div className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
          <p className="font-black uppercase tracking-wider">
            Vista simplificada — no es el motor oficial de facturación
          </p>
          <p>
            Estos EDPs no calculan retención ni verifican el Certificado
            F30-1 del subcontratista antes de aprobar el pago. Para generar
            Estados de Pago con retención y validación legal, usa{" "}
            <a
              href={`/dashboard/proyectos/${proyectoId}/finanzas/edp`}
              className="font-bold underline hover:no-underline"
            >
              Finanzas → Estados de Pago
            </a>
            .
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {[
          {
            label: "Total Pagado",
            value: totalPagado,
            color: "text-emerald-400",
          },
          {
            label: "En Aprobación",
            value: totalAprobado,
            color: "text-blue-400",
          },
          {
            label: "Nº EDPs",
            value: edps.length,
            color: "text-[var(--text-primary)] dark:text-zinc-300",
            isCnt: true,
          },
        ].map((k) => (
          <div
            key={k.label}
            className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
              {k.label}
            </p>
            <p className={cn("text-xl font-black font-mono", k.color)}>
              {k.isCnt ? k.value : formatCLP(k.value as number)}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
          Estados de Pago
        </p>
        <button
          onClick={() => setCreating(true)}
          disabled={creating || partidas.length === 0}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all disabled:opacity-40"
        >
          <Plus size={14} /> Nuevo EDP
        </button>
      </div>

      {partidas.length === 0 && (
        <div className="py-10 text-center border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl">
          <AlertTriangle size={32} className="mx-auto text-amber-500 mb-2" />
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            Debes agregar partidas al presupuesto antes de crear un EDP.
          </p>
        </div>
      )}

      {creating && (
        <div className="p-5 border border-blue-500/30 rounded-2xl bg-blue-600/5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">
            Nuevo Estado de Pago N° {edps.length + 1}
          </p>
          <textarea
            placeholder="Observaciones (opcional)"
            value={newObs}
            onChange={(e) => setNewObs(e.target.value)}
            rows={2}
            className="w-full bg-[var(--bg-base)] dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] dark:text-zinc-100 outline-none resize-none"
          />
          <div className="flex gap-3">
            <button
              onClick={createEDP}
              className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all"
            >
              Crear EDP
            </button>
            <button
              onClick={() => setCreating(false)}
              className="px-5 py-3 bg-[var(--bg-base)] dark:bg-zinc-800 text-[var(--text-secondary)] dark:text-[var(--text-muted)] rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-700 transition-all"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {edps.map((edp) => (
        <div
          key={edp.id}
          className="border border-[var(--border-default)] rounded-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-4 bg-[var(--bg-surface)]">
            <div className="flex items-center gap-4">
              <span
                className={cn(
                  "text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full",
                  ESTADO_COLORS[edp.estado],
                )}
              >
                {ESTADO_LABELS[edp.estado]}
              </span>
              <div>
                <p className="text-sm font-black text-[var(--text-primary)] dark:text-zinc-100">
                  EDP N° {edp.numero}
                </p>
                <p className="text-[10px] font-medium text-[var(--text-secondary)]">
                  {edp.fecha}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[9px] font-bold text-[var(--text-secondary)]">Total EDP</p>
                <p className="text-base font-black text-emerald-400 font-mono">
                  {formatCLP(edp.montoTotal)}
                </p>
              </div>
              <button
                onClick={() => exportEDP(edp)}
                className="p-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-zinc-600 transition-all"
              >
                <Download size={14} />
              </button>
              {edp.estado !== "pagado" && (
                <button
                  onClick={() => advanceEstado(edp)}
                  className="px-4 py-2 rounded-xl bg-blue-600/20 text-blue-400 text-[10px] font-black uppercase tracking-widest hover:bg-blue-600/30 transition-all whitespace-nowrap"
                >
                  →{" "}
                  {
                    ESTADO_LABELS[
                      (
                        {
                          borrador: "enviado",
                          enviado: "aprobado",
                          aprobado: "pagado",
                          pagado: "pagado",
                        } as Record<EDP["estado"], EDP["estado"]>
                      )[edp.estado]
                    ]
                  }
                </button>
              )}
              <button
                onClick={() =>
                  setExpandedId(expandedId === edp.id ? null : edp.id)
                }
                className="p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:text-zinc-300 transition-all"
              >
                {expandedId === edp.id ? (
                  <ChevronUp size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {expandedId === edp.id && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <div className="p-5 border-t border-[var(--border-default)] bg-[var(--bg-surface)]/50 space-y-3">
                  <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
                    Avance por Partida
                  </p>
                  {edp.partidas.map((ep) => (
                    <div
                      key={ep.partidaId}
                      className="flex items-center gap-4 py-2 border-b border-[var(--border-default)]/60 last:border-0"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] dark:text-zinc-300 truncate">
                          {ep.descripcion}
                        </p>
                        <p className="text-[9px] text-[var(--text-secondary)]">
                          Anterior: {ep.avanceAnteriorPct}%
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[9px] font-bold text-[var(--text-secondary)]">
                          Actual:
                        </span>
                        <input
                          type="number"
                          min={ep.avanceAnteriorPct}
                          max={100}
                          value={ep.avancePct}
                          onChange={(e) =>
                            updateEDPPartida(
                              edp,
                              ep.partidaId,
                              Math.min(
                                100,
                                Math.max(
                                  ep.avanceAnteriorPct,
                                  Number(e.target.value),
                                ),
                              ),
                            )
                          }
                          className="w-16 bg-[var(--bg-base)] dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-right"
                          disabled={edp.estado === "pagado"}
                        />
                        <span className="text-[10px] text-[var(--text-secondary)]">%</span>
                      </div>
                      <div className="w-28 text-right">
                        <p className="text-xs font-mono font-bold text-emerald-400">
                          {formatCLP(ep.montoEDP)}
                        </p>
                      </div>
                    </div>
                  ))}
                  {edp.observaciones && (
                    <div className="mt-2 p-3 bg-[var(--bg-base)] dark:bg-zinc-800/50 rounded-xl">
                      <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
                        Observaciones
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                        {edp.observaciones}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

// ─── MAIN PANEL ──────────────────────────────────────────────────────────────
interface Props {
  proyectoId: string | null;
  proyectoNombre?: string;
  presupuestoBase?: number;
}

export function PanelPresupuestoMaestro({
  proyectoId,
  proyectoNombre,
  presupuestoBase,
}: Props) {
  const { sesion } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>("partidas");
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [edps, setEdps] = useState<EDP[]>([]);
  const [configEconomica, setConfigEconomica] =
    useState<ConfiguracionEconomica | null>(null);
  const [gastosProyecto, setGastosProyecto] = useState<Gasto[]>([]);
  const [ocsProyecto, setOcsProyecto] = useState<OrdenCompra[]>([]);

  useEffect(() => {
    if (!proyectoId) return;

    // Suscribir a datos en tiempo real (Offline-first gracias a Firebase persistence cache)
    const unsubPartidas = presupuestoMaestroService.subscribeToPartidas(
      proyectoId,
      setPartidas,
    );
    const unsubEDPs = presupuestoMaestroService.subscribeToEDPs(
      proyectoId,
      setEdps,
    );

    return () => {
      unsubPartidas();
      unsubEDPs();
    };
  }, [proyectoId]);

  // Carga gastos y OC crudos. El CÁLCULO ya no vive aquí.
  //
  // Antes este efecto derivaba sus propias métricas con criterio propio:
  // `oc.total` (CON IVA) como comprometido, sin liberar lo ya recibido, y
  // `gastos.montoNeto` sumado entero al incurrido — que contaba dos veces el
  // material ya consumido por bodega. Eran cifras distintas de las que mostraba
  // `ResumenDisponibleObra` para la misma obra. Ahora solo se cargan los datos
  // y la aritmética la hace `calcularResumenCostos`, que es la fuente única.
  useEffect(() => {
    if (!proyectoId) return;
    let cancelado = false;
    const finRepo = new FinanzasRepository();
    finRepo
      .listGastos(proyectoId)
      .then((gastos) => {
        if (!cancelado) setGastosProyecto(gastos);
      })
      .catch((e) => console.error("Error cargando gastos para rollup:", e));
    if (sesion?.organizationId) {
      getOrdenesCompra(sesion.organizationId, { proyectoId })
        .then((ocs) => {
          if (!cancelado) setOcsProyecto(ocs);
        })
        .catch((e) => console.error("Error cargando OC para rollup:", e));
    }
    return () => {
      cancelado = true;
    };
  }, [proyectoId, sesion?.organizationId]);

  useEffect(() => {
    if (!proyectoId) return;
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then((cfg) => {
      if (!cancelado) setConfigEconomica(cfg);
    });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  const total = partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
  // ⚠️ NO cambiar a `flujoEstado` / `montoNetoCobrado`.
  //
  // Este panel NO usa `EstadoDePago` (@/types/finanzas). Usa el tipo `EDP` de
  // `presupuestoMaestroService` (líneas 54-64), que es un modelo distinto con
  // `estado: "borrador"|"enviado"|"aprobado"|"pagado"` y `montoNeto`. Sus
  // documentos los escribe el propio panel vía `presupuestoMaestroService.saveEDP`,
  // así que lectura y escritura son coherentes entre sí.
  //
  // Un intento de "corregir" esto a `flujoEstado`/`montoNetoCobrado` (2026-08-13)
  // produjo 3 errores TS2339 y se revirtió: eran campos inexistentes en ESTE tipo.
  // La confusión viene de que ObraPro tiene TRES modelos de EDP distintos:
  //   1. `EstadoDePago`  (@/types/finanzas)              → estados_de_pago
  //   2. `EdpDomain`     (@/lib/domain/edp)              → puente a CxC
  //   3. `EDP`           (presupuestoMaestroService)     → éste
  const totalEDPs = edps
    .filter((e) => e.estado === "pagado" || e.estado === "aprobado")
    .reduce((s, e) => s + (e.montoNeto || 0), 0);
  const avanceFinanciero =
    total > 0 ? Math.round((totalEDPs / total) * 100) : 0;

  // Incurrido real = costo de bodega+mano de obra imputado a partidas
  // (costoIncurridoTotal, alimentado por retiros de Bodega y horas de RRHH)
  // + facturas/boletas registradas como Gasto del proyecto. El compromiso de
  // Órdenes de Compra se muestra aparte para no duplicar el gasto cuando esa
  // OC ya generó su factura correspondiente.
  // Fuente ÚNICA de las métricas de costo — ver `calcularResumenCostos`.
  const resumenCostos = calcularResumenCostos(partidas, ocsProyecto, gastosProyecto);
  const incurridoTotal = resumenCostos.gastado;
  const comprometidoOC = resumenCostos.comprometidoTotal;
  const desviacion = total - incurridoTotal;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <DollarSign
                size={16}
                className="text-emerald-400"
                strokeWidth={1.5}
              />
            </div>
            <h2 className="text-lg font-black uppercase tracking-tighter text-[var(--text-primary)] dark:text-zinc-100">
              Presupuesto Maestro
            </h2>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            APU encadenado · Gantt · Estados de Pago
          </p>
        </div>

        {/* Avance financiero global */}
        <div className="flex items-center gap-5 px-5 py-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl">
          <div className="text-right">
            <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
              Avance Financiero
            </p>
            <p className="text-2xl font-black text-blue-400 font-mono">
              {avanceFinanciero}%
            </p>
          </div>
          <div className="w-24 h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <motion.div
              className="h-full bg-blue-500 rounded-full"
              animate={{ width: `${avanceFinanciero}%` }}
              transition={{ duration: 0.7 }}
            />
          </div>
          <div className="text-right">
            <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
              Presupuesto Total
            </p>
            <p className="text-base font-black text-emerald-400 font-mono">
              {formatCLP(total)}
            </p>
          </div>
        </div>
      </div>

      {/* Costo real ejecutado — Presupuestado vs. Incurrido (Bodega + RRHH + Facturas) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl">
          <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
            Presupuestado
          </p>
          <p className="text-[15px] font-black text-[var(--text-primary)] font-mono">{formatCLP(total)}</p>
        </div>
        <div className="px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl">
          <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
            Incurrido Real
          </p>
          <p className="text-[15px] font-black text-orange-400 font-mono">{formatCLP(incurridoTotal)}</p>
          <p className="text-[8px] text-[var(--text-secondary)] mt-0.5">Bodega + RRHH + Facturas</p>
        </div>
        <div className="px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl">
          <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
            Comprometido (OC)
          </p>
          <p className="text-[15px] font-black text-[var(--text-primary)] font-mono">{formatCLP(comprometidoOC)}</p>
          <p className="text-[8px] text-[var(--text-secondary)] mt-0.5">No incluido en Incurrido</p>
        </div>
        <div className={cn(
          "px-4 py-3 rounded-xl border",
          desviacion < 0
            ? "bg-red-500/10 border-red-500/30"
            : "bg-emerald-500/10 border-emerald-500/30",
        )}>
          <p className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">
            Desviación
          </p>
          <p className={cn("text-[15px] font-black font-mono", desviacion < 0 ? "text-red-400" : "text-emerald-400")}>
            {desviacion < 0 ? "−" : "+"}{formatCLP(Math.abs(desviacion))}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-1.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] gap-1">
        <TabButton
          id="partidas"
          label="Partidas y APU"
          icon={FileText}
          active={activeTab === "partidas"}
          onClick={() => setActiveTab("partidas")}
        />
        <TabButton
          id="edp"
          label="Estados de Pago"
          icon={Receipt}
          active={activeTab === "edp"}
          onClick={() => setActiveTab("edp")}
        />
        <TabButton
          id="gantt"
          label="Gantt de Obra"
          icon={CalendarRange}
          active={activeTab === "gantt"}
          onClick={() => setActiveTab("gantt")}
        />
      </div>

      {/* Content */}
      <AnimatePresence mode="wait">
        {activeTab === "partidas" && (
          <motion.div
            key="partidas"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <PartidasTab
              partidas={partidas}
              proyectoId={proyectoId ?? ""}
              proyectoNombre={proyectoNombre}
              configEconomica={configEconomica}
            />
          </motion.div>
        )}
        {activeTab === "edp" && (
          <motion.div
            key="edp"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <EDPTab
              edps={edps}
              partidas={partidas}
              proyectoId={proyectoId ?? ""}
            />
          </motion.div>
        )}
        {activeTab === "gantt" && (
          <motion.div
            key="gantt"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div
              className="rounded-2xl border border-[var(--border-default)] overflow-hidden"
              style={{ height: "600px" }}
            >
              {proyectoId ? (
                <GanttViewWrapper proyectoId={proyectoId} />
              ) : (
                <div className="flex items-center justify-center h-full text-[var(--text-secondary)]">
                  Sin proyecto
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Lazy wrapper para el Gantt
function GanttViewWrapper({ proyectoId }: { proyectoId: string }) {
  const [GanttView, setGanttView] = React.useState<React.ComponentType<{
    projectId: string;
  }> | null>(null);

  React.useEffect(() => {
    import("@/components/programacion/GanttView").then((m) =>
      setGanttView(() => m.default),
    );
  }, []);

  if (!GanttView) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
            Cargando Gantt...
          </p>
        </div>
      </div>
    );
  }

  return <GanttView projectId={proyectoId} />;
}
