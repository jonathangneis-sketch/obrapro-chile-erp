"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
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
  Sheet,
  Calculator,
  BarChart3,
  Layers,
  ExternalLink,
  Settings2,
  Info,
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
import EditarPartidaAPUModal from "./EditarPartidaAPUModal";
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
import NuevaPartidaAPUModal from "./NuevaPartidaAPUModal";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { IVA_TASA, IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";

type ActiveTab = "partidas" | "resumen" | "pie";

const ESTADO_COLORS: Record<EDP["estado"], string> = {
  borrador:
    "bg-[var(--bg-base)] text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
  enviado:
    "bg-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)]",
  aprobado:
    "bg-[color-mix(in_srgb,var(--status-info)_20%,transparent)] text-[var(--status-info)]",
  pagado:
    "bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)]",
};

const ESTADO_LABELS: Record<EDP["estado"], string> = {
  borrador: "Borrador",
  enviado: "Enviado",
  aprobado: "Aprobado",
  pagado: "Pagado ✓",
};

function formatCLP(n: number) {
  return formatCLPCanonical(n);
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
        "flex shrink-0 items-center gap-2.5 whitespace-nowrap px-4 py-4 @xl:px-6 text-[11px] font-bold uppercase tracking-widest transition-colors font-mono border-b-4",
        active
          ? "border-[var(--primary)] text-[var(--primary)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]"
          : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
      )}
    >
      <Icon size={16} className="shrink-0" />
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
  const [partidaToEditApu, setPartidaToEditApu] = useState<Partida | null>(
    null,
  );

  const [isSyncingCubicaciones, setIsSyncingCubicaciones] = useState(false);

  const syncCubicaciones = async () => {
    if (!proyectoId) return;
    setIsSyncingCubicaciones(true);
    try {
      const cubicaciones = await obtenerCubicacionesProyecto(proyectoId);
      if (!cubicaciones || cubicaciones.length === 0) {
        toast.info("No hay cubicaciones guardadas para este proyecto.");
        setIsSyncingCubicaciones(false);
        return;
      }

      const ultimaCubicacion = cubicaciones[0];
      const lineas: LineaCubicacion[] = ultimaCubicacion.lineas || [];

      if (lineas.length === 0) {
        toast.warning("La cubicación más reciente está vacía.");
        setIsSyncingCubicaciones(false);
        return;
      }

      let count = 0;
      for (const linea of lineas) {
        if (partidas.find((p) => p.descripcion === linea.partidaId)) continue;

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

      toast.success(
        `Se sincronizaron ${count} partidas desde Cubicaciones exitosamente. Recuerda asignarles un Precio Unitario (APU).`,
      );
    } catch (error) {
      console.error(error);
      toast.error("Error al sincronizar cubicaciones.");
    } finally {
      setIsSyncingCubicaciones(false);
    }
  };

  // Modal Importar APU
  const [showImportApu, setShowImportApu] = useState(false);
  const [showNuevaPartidaApu, setShowNuevaPartidaApu] = useState(false);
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
    setEditId(nueva.id);
    setEditData(nueva);
    toast.success("APU importado. Ajusta la cantidad.");
  };

  const handleSaveApu = async (apu: APU, precioUnitario: number) => {
    const nueva: Partida = {
      id: crypto.randomUUID(),
      codigo:
        apu.codigo || `P-${(partidas.length + 1).toString().padStart(3, "0")}`,
      descripcion: apu.descripcion,
      unidad: apu.unidad,
      cantidad: 1, // Por defecto 1, el usuario lo edita
      precioUnitario: precioUnitario,
      subtotal: precioUnitario,
      itemId: apu.id,
      avancePct: 0,
    };
    await presupuestoMaestroService.savePartida(proyectoId, nueva);
    setShowNuevaPartidaApu(false);
    setEditId(nueva.id);
    setEditData(nueva);
    toast.success("Partida creada. Ajusta la cantidad.");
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
      <div className="flex items-center justify-end mb-2">
        <div className="flex flex-wrap gap-2">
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
              className="flex items-center gap-2 px-4 py-2 border-2 border-[var(--status-success)] text-[var(--status-success)] text-[10px] font-bold uppercase tracking-widest hover:bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] transition-colors font-mono"
            >
              <FileText size={14} /> EXPORTAR PDF
            </button>
          )}
          <button
            onClick={() => {
              window.location.href = `/dashboard/proyectos/${proyectoId}/presupuesto/importar`;
            }}
            className="flex items-center gap-2 px-4 py-2 border-2 border-[var(--status-info)] text-[var(--status-info)] text-[10px] font-bold uppercase tracking-widest hover:bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] transition-colors font-mono"
          >
            <FileText size={14} /> IMPORTAR CSV
          </button>
          <button
            onClick={syncCubicaciones}
            disabled={isSyncingCubicaciones}
            className="flex items-center gap-2 px-4 py-2 border-2 border-[var(--primary)] text-[var(--primary)] text-[10px] font-bold uppercase tracking-widest hover:bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] transition-colors font-mono disabled:opacity-50"
          >
            {isSyncingCubicaciones ? (
              <span className="animate-spin">⌛</span>
            ) : (
              <RefreshCw size={14} />
            )}
            SYNC CUBICACIÓN
          </button>
          <button
            onClick={() => {
              setShowImportApu(true);
              loadApus();
            }}
            className="flex items-center gap-2 px-4 py-2 border-2 border-[var(--text-primary)] text-[var(--text-primary)] text-[10px] font-bold uppercase tracking-widest hover:bg-[var(--bg-base)] transition-colors font-mono"
          >
            <Download size={14} /> IMPORTAR APU
          </button>
          <button
            onClick={() => setShowNuevaPartidaApu(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--text-primary)] text-[var(--bg-surface)] border-2 border-[var(--text-primary)] text-[10px] font-bold uppercase tracking-widest hover:brightness-110 transition-colors font-mono"
          >
            <Plus size={14} /> NUEVA PARTIDA
          </button>
        </div>
      </div>

      <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]">
        {/* Header — AdO: Subtotal | Incurrido | Comprometido OC | Desviación */}
        <div className="overflow-x-auto">
          <div className="min-w-[1200px] grid grid-cols-12 gap-2 px-5 py-3 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] items-center font-mono">
            <div className="col-span-1">CÓDIGO</div>
            <div className="col-span-2">DESCRIPCIÓN</div>
            <div className="col-span-1 text-center">UNID.</div>
            <div className="col-span-1 text-right">CANT.</div>
            <div className="col-span-1 text-right">P. UNIT.</div>
            <div className="col-span-1 text-right">SUBTOTAL</div>
            <div className="col-span-1 text-right text-[var(--status-warning)]">
              INCURRIDO
            </div>
            <div className="col-span-1 text-right text-[var(--status-info)]">
              COMPROMETIDO
            </div>
            <div className="col-span-1 text-right">SALDO</div>
            <div className="col-span-1" />
          </div>

          {partidas.length === 0 ? (
            <div className="py-20 text-center bg-[var(--bg-surface)]">
              <DollarSign
                size={48}
                className="mx-auto text-[var(--text-muted)] mb-4"
              />
              <p className="text-sm font-bold text-[var(--text-muted)] font-mono uppercase tracking-widest">
                Sin partidas. Agrega la primera.
              </p>
            </div>
          ) : (
            <div className="divide-y-2 divide-[var(--border-subtle)]">
              {partidas.map((p) => {
                const subtotal = p.cantidad * p.precioUnitario;
                const incurrido = p.costoIncurridoTotal || 0;
                const comprometido = p.costoComprometido || 0;
                const saldo = subtotal - incurrido - comprometido;
                const consumoPct =
                  subtotal > 0
                    ? ((incurrido + comprometido) / subtotal) * 100
                    : 0;
                return (
                  <div key={p.id}>
                    {editId === p.id ? (
                      <div className="min-w-[1200px] grid grid-cols-12 gap-2 px-5 py-3 items-center bg-[var(--bg-base)]">
                        <input
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-1.5 text-xs font-mono text-[var(--text-primary)] outline-none"
                          value={editData.codigo ?? ""}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              codigo: e.target.value,
                            }))
                          }
                        />
                        <input
                          className="col-span-2 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                          value={editData.descripcion ?? ""}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              descripcion: e.target.value,
                            }))
                          }
                        />
                        <input
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none text-center"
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
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none text-right"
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
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none text-right"
                          value={editData.precioUnitario ?? 0}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              precioUnitario: Number(e.target.value),
                            }))
                          }
                        />
                        <div className="col-span-1 text-right text-xs font-mono text-[var(--status-info)]">
                          {formatCLP(
                            (editData.cantidad ?? 0) *
                              (editData.precioUnitario ?? 0),
                          )}
                        </div>
                        <div className="col-span-1 text-right text-xs font-mono text-[var(--status-warning)]">
                          {formatCLP(p.costoIncurridoTotal || 0)}
                        </div>
                        <div className="col-span-1 text-right text-xs font-mono text-[var(--status-info)]">
                          {formatCLP(p.costoComprometido || 0)}
                        </div>
                        <div className="col-span-1" />
                        <div className="col-span-1 flex gap-1 justify-end">
                          <button
                            onClick={saveEdit}
                            className="p-1.5 rounded-lg bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] hover:bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] transition-colors"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            onClick={() => setEditId(null)}
                            className="p-1.5 rounded-lg bg-[var(--text-secondary)] text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:brightness-110 transition-colors"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-[1200px] grid grid-cols-12 gap-2 px-5 py-3 items-center tabular-nums hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] bg-[var(--bg-surface)] transition-colors group">
                        <div className="col-span-1 text-[10px] font-bold font-mono text-[var(--text-muted)]">
                          {p.codigo}
                        </div>
                        <div className="col-span-2">
                          <p className="text-[11px] font-bold text-[var(--text-primary)] line-clamp-1 uppercase font-mono tracking-wide">
                            {p.descripcion}
                          </p>
                          {/* Barra de consumo: incurrido + comprometido vs subtotal */}
                          <div className="flex items-center gap-1.5 mt-1">
                            <div className="flex-1 h-1 bg-[var(--border-subtle)] overflow-hidden">
                              <div
                                className={cn(
                                  "h-full transition-all",
                                  consumoPct > 100
                                    ? "bg-[var(--status-error)]"
                                    : consumoPct > 80
                                      ? "bg-[var(--status-warning)]"
                                      : "bg-[var(--status-success)]",
                                )}
                                style={{
                                  width: `${Math.min(consumoPct, 100)}%`,
                                }}
                              />
                            </div>
                            <span
                              className={cn(
                                "text-[9.5px] font-black font-mono",
                                consumoPct > 100
                                  ? "text-[var(--status-error)]"
                                  : consumoPct > 80
                                    ? "text-[var(--status-warning)]"
                                    : "text-[var(--text-muted)]",
                              )}
                            >
                              {consumoPct.toFixed(0)}%
                            </span>
                          </div>
                        </div>
                        <div className="col-span-1 text-center text-[10px] font-bold text-[var(--text-muted)] font-mono">
                          {p.unidad}
                        </div>
                        <div className="col-span-1 text-right text-[11px] font-bold font-mono text-[var(--text-muted)]">
                          {p.cantidad.toLocaleString("es-CL")}
                        </div>
                        <div className="col-span-1 text-right text-[11px] font-bold font-mono text-[var(--text-muted)]">
                          {formatCLP(p.precioUnitario)}
                        </div>
                        <div className="col-span-1 text-right text-[11px] font-black font-mono text-[var(--text-primary)]">
                          {formatCLP(subtotal)}
                        </div>
                        {/* Incurrido: bodega + mano de obra + facturas imputadas */}
                        <div className="col-span-1 text-right text-[11px] font-black font-mono text-[var(--primary)]">
                          {incurrido > 0 ? (
                            formatCLP(incurrido)
                          ) : (
                            <span className="text-[var(--text-muted)] font-normal">
                              —
                            </span>
                          )}
                        </div>
                        {/* Comprometido: OC aprobada pendiente de recibir */}
                        <div className="col-span-1 text-right text-[11px] font-bold font-mono text-[var(--status-info)]">
                          {comprometido > 0 ? (
                            formatCLP(comprometido)
                          ) : (
                            <span className="text-[var(--text-muted)] font-normal">
                              —
                            </span>
                          )}
                        </div>
                        {/* Saldo: presupuesto - incurrido - comprometido */}
                        <div className="col-span-1 text-right text-[10px] font-mono font-black">
                          <span
                            className={
                              saldo < 0
                                ? "text-[var(--status-error)]"
                                : "text-[var(--status-success)]"
                            }
                          >
                            {saldo < 0 ? "−" : "+"}
                            {formatCLP(Math.abs(saldo))}
                          </span>
                        </div>
                        <div className="col-span-1 flex gap-1 justify-end opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            onClick={() => {
                              if (p.itemId) {
                                setPartidaToEditApu(p);
                              } else {
                                setEditId(p.id);
                                setEditData(p);
                              }
                            }}
                            className="p-1.5 border-2 border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] transition-colors"
                            title={
                              p.itemId
                                ? "Editar APU Estructurado"
                                : "Editar detalle (Sin APU)"
                            }
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            onClick={() => {
                              toast("¿Eliminar partida?", {
                                description:
                                  "Esta acción no se puede deshacer.",
                                action: {
                                  label: "Eliminar",
                                  onClick: () => deletePartida(p.id),
                                },
                              });
                            }}
                            className="p-1.5 border-2 border-[var(--status-error)] text-[var(--status-error)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] transition-colors"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Cierre financiero NCh 1156 completo + resumen de control de costos */}
          {partidas.length > 0 && (
            <>
              <div className="border-t-2 border-[var(--text-primary)] bg-[var(--bg-elevated)] px-5 py-4 space-y-1.5 font-mono">
                <div className="flex justify-between gap-3 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>COSTO DIRECTO</span>
                  <span className="text-[var(--text-primary)] font-black">
                    {formatCLP(cierre.costoDirecto)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>GASTOS GENERALES ({cierre.gastosGenerales.pct}%)</span>
                  <span>{formatCLP(cierre.gastosGenerales.monto)}</span>
                </div>
                <div className="flex justify-between gap-3 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>IMPREVISTOS ({cierre.imprevistos.pct}%)</span>
                  <span>{formatCLP(cierre.imprevistos.monto)}</span>
                </div>
                <div className="flex justify-between gap-3 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>UTILIDAD ({cierre.utilidad.pct}%)</span>
                  <span>{formatCLP(cierre.utilidad.monto)}</span>
                </div>
                <div className="flex justify-between gap-3 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest pt-2 mt-2 border-t-2 border-dashed border-[var(--border-default)]">
                  <span>SUBTOTAL NETO</span>
                  <span className="text-[var(--text-primary)] font-black">
                    {formatCLP(cierre.subtotalNeto)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>IVA ({cierre.ivaPct}%)</span>
                  <span>{formatCLP(cierre.montoIva)}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3 text-[14px] font-black text-[var(--text-primary)] pt-2 mt-2 border-t-2 border-[var(--text-primary)]">
                  <span className="uppercase tracking-widest">
                    TOTAL PRESUPUESTO
                  </span>
                  <span className="text-[var(--status-success)]">
                    {formatCLP(cierre.totalPresupuesto)}
                  </span>
                </div>
              </div>
              {/* Leyenda columnas para el AdO */}
              <div className="px-5 py-2 flex flex-wrap gap-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[9.5px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)]">
                <span>
                  ■ <span className="text-[var(--primary)]">INCURRIDO</span> =
                  Bodega + RRHH + Facturas imputadas
                </span>
                <span>
                  ■{" "}
                  <span className="text-[var(--status-info)]">
                    COMPROMETIDO
                  </span>{" "}
                  = OC aprobada pendiente de recibir
                </span>
                <span>
                  ■ <span className="text-[var(--status-success)]">SALDO</span>{" "}
                  = Presupuesto − Incurrido − Comprometido
                </span>
              </div>
            </>
          )}
        </div>{" "}
        {/* cierre overflow-x-auto */}
      </div>

      {/* MODAL IMPORTAR APU */}
      <AnimatePresence>
        {showImportApu && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--border-default)]">
                <h3 className="min-w-0 text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
                  Catálogo de APUs
                </h3>
                <button
                  onClick={() => setShowImportApu(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--text-muted)] hover:text-[var(--bg-surface)] bg-[var(--text-primary)] rounded-lg"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 sm:p-6 overflow-y-auto min-h-0">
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
                        className="flex items-center justify-between gap-3 p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl hover:bg-[var(--bg-elevated)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
                            <span className="text-[10px] font-mono text-[var(--text-secondary)] break-all">
                              {apu.codigo}
                            </span>
                            <span className="min-w-0 break-words text-xs font-bold text-[var(--text-primary)]">
                              {apu.descripcion}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                            <span>Unidad: {apu.unidad}</span>
                            <span>
                              Costo Directo:{" "}
                              <strong className="text-[var(--status-success)]">
                                {formatCLP(apu.costoDirecto)}
                              </strong>
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => importApu(apu)}
                          className="shrink-0 px-4 py-2 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] rounded-lg text-xs font-bold transition-colors"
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

      {showNuevaPartidaApu && (
        <NuevaPartidaAPUModal
          proyectoId={proyectoId}
          onClose={() => setShowNuevaPartidaApu(false)}
          onSave={handleSaveApu}
        />
      )}

      {partidaToEditApu && (
        <EditarPartidaAPUModal
          proyectoId={proyectoId}
          partida={partidaToEditApu}
          onClose={() => setPartidaToEditApu(null)}
        />
      )}
    </div>
  );
}

// Capítulos NCh 1156 para lookup de nombres
const CAPITULOS_NOMBRE: Record<string, string> = {
  "1": "Obras Provisionales y Demolición",
  "2": "Movimiento de Tierra",
  "3": "Obras de Hormigón",
  "4": "Estructura Metálica",
  "5": "Albañilería y Tabiques",
  "6": "Cubierta e Impermeabilización",
  "7": "Carpintería y Cerrajería",
  "8": "Instalaciones",
  "9": "Terminaciones",
  "10": "Pavimentos y Exteriores",
  CUB: "Partidas de Cubicación",
  O: "Sin clasificar",
};

// ─── RESUMEN CD TAB — Vista del Administrador de Obra ──────────────────────────
function ResumenCDTab({
  partidas,
  total,
}: {
  partidas: Partida[];
  total: number;
}) {
  const resumen = React.useMemo(() => {
    const map = new Map<
      string,
      {
        presupuestado: number;
        incurrido: number;
        comprometido: number;
        count: number;
      }
    >();
    partidas.forEach((p) => {
      // Partidas de Cubicación (CUB-001) → agrupamos como "CUB"
      let rawCap = p.codigo.split(".")[0] || "O";
      if (rawCap.startsWith("CUB")) rawCap = "CUB";
      if (!rawCap.trim()) rawCap = "O";
      const cap = rawCap;

      const act = map.get(cap) || {
        presupuestado: 0,
        incurrido: 0,
        comprometido: 0,
        count: 0,
      };
      map.set(cap, {
        presupuestado: act.presupuestado + p.cantidad * p.precioUnitario,
        incurrido: act.incurrido + (p.costoIncurridoTotal || 0),
        comprometido: act.comprometido + (p.costoComprometido || 0),
        count: act.count + 1,
      });
    });

    return Array.from(map.entries())
      .map(([cap, data]) => ({
        cap,
        nombre: CAPITULOS_NOMBRE[cap] ?? `Capítulo ${cap}`,
        presupuestado: data.presupuestado,
        incurrido: data.incurrido,
        comprometido: data.comprometido,
        comprometido_incurrido: data.incurrido + data.comprometido,
        saldo: data.presupuestado - data.incurrido - data.comprometido,
        count: data.count,
        pctPresupuesto: total > 0 ? (data.presupuestado / total) * 100 : 0,
        consumoPct:
          data.presupuestado > 0
            ? ((data.incurrido + data.comprometido) / data.presupuestado) * 100
            : 0,
      }))
      .sort((a, b) => b.presupuestado - a.presupuestado);
  }, [partidas, total]);

  const totalIncurrido = resumen.reduce((s, r) => s + r.incurrido, 0);
  const totalComprometido = resumen.reduce((s, r) => s + r.comprometido, 0);
  const totalSaldo = total - totalIncurrido - totalComprometido;

  return (
    <div className="space-y-4">
      {/* KPIs de control de costos del proyecto */}
      <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-3">
        {[
          {
            label: "Presupuestado CD",
            value: total,
            color: "text-[var(--text-primary)]",
          },
          {
            label: "Incurrido Real",
            value: totalIncurrido,
            color: "text-[var(--primary)]",
            sub: "Bodega + RRHH + Facturas",
          },
          {
            label: "Comprometido OC",
            value: totalComprometido,
            color: "text-[var(--status-info)]",
            sub: "Pendiente de recibir",
          },
          {
            label: (saldo: number) =>
              saldo < 0 ? "SOBREEJECUTADO" : "Saldo Disponible",
            value: totalSaldo,
            color:
              totalSaldo < 0
                ? "text-[var(--status-error)]"
                : "text-[var(--status-success)]",
          },
        ].map((k, i) => (
          <div
            key={i}
            className={cn(
              "min-w-0 p-4 bg-[var(--bg-surface)] border-2 flex flex-col gap-1",
              i === 3 && totalSaldo < 0
                ? "border-[var(--status-error)]"
                : i === 3
                  ? "border-[var(--status-success)]"
                  : "border-[var(--text-primary)]",
            )}
          >
            <p className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
              {typeof k.label === "function" ? k.label(totalSaldo) : k.label}
            </p>
            <p
              className={cn(
                "text-lg font-black font-mono tabular-nums break-words",
                k.color,
              )}
            >
              {formatCLP(k.value)}
            </p>
            {"sub" in k && k.sub && (
              <p className="text-[9.5px] font-mono text-[var(--text-muted)] uppercase">
                {k.sub}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Tabla por capítulo */}
      <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]">
        <div className="px-5 py-3 border-b-2 border-[var(--text-primary)] bg-[var(--bg-base)]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
            CONTROL DE COSTOS POR CAPÍTULO — Vista Administrador de Obra
          </p>
        </div>

        {resumen.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-xs font-mono text-[var(--text-muted)] uppercase">
              Sin partidas para analizar.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Header tabla */}
            <div className="min-w-[1100px] grid grid-cols-12 gap-2 px-5 py-2 border-b border-[var(--border-subtle)] text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
              <div className="col-span-3">Capítulo</div>
              <div className="col-span-1 text-center">Partidas</div>
              <div className="col-span-1 text-right">%Ppto.</div>
              <div className="col-span-2 text-right">Presupuestado</div>
              <div className="col-span-2 text-right text-[var(--status-warning)]">
                Incurrido
              </div>
              <div className="col-span-2 text-right text-[var(--status-info)]">
                Comprometido
              </div>
              <div className="col-span-1 text-right">Saldo</div>
            </div>
            <div className="min-w-[1100px] divide-y divide-[var(--border-subtle)]">
              {resumen.map((r) => (
                <div
                  key={r.cap}
                  className="grid grid-cols-12 gap-2 px-5 py-3 tabular-nums hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] transition-colors"
                >
                  <div className="col-span-3">
                    <p className="text-[10px] font-black font-mono text-[var(--text-primary)] uppercase">
                      {r.cap}
                    </p>
                    <p className="text-[9.5px] font-mono text-[var(--text-muted)] truncate">
                      {r.nombre}
                    </p>
                    {/* Barra de progreso de consumo */}
                    <div className="mt-1.5 w-full h-1.5 bg-[var(--bg-base)] overflow-hidden">
                      <div
                        className={cn(
                          "h-full transition-all",
                          r.consumoPct > 100
                            ? "bg-[var(--status-error)]"
                            : r.consumoPct > 80
                              ? "bg-[var(--status-warning)]"
                              : "bg-[var(--status-success)]",
                        )}
                        style={{ width: `${Math.min(r.consumoPct, 100)}%` }}
                      />
                    </div>
                    <p
                      className={cn(
                        "text-[9.5px] font-mono font-bold mt-0.5",
                        r.consumoPct > 100
                          ? "text-[var(--status-error)]"
                          : r.consumoPct > 80
                            ? "text-[var(--status-warning)]"
                            : "text-[var(--text-muted)]",
                      )}
                    >
                      {r.consumoPct.toFixed(1)}% consumido
                    </p>
                  </div>
                  <div className="col-span-1 text-center text-[10px] font-mono text-[var(--text-muted)]">
                    {r.count}
                  </div>
                  <div className="col-span-1 text-right text-[10px] font-mono text-[var(--status-warning)]">
                    {r.pctPresupuesto.toFixed(1)}%
                  </div>
                  <div className="col-span-2 text-right text-[11px] font-black font-mono text-[var(--text-primary)]">
                    {formatCLP(r.presupuestado)}
                  </div>
                  <div className="col-span-2 text-right text-[11px] font-bold font-mono text-[var(--primary)]">
                    {r.incurrido > 0 ? (
                      formatCLP(r.incurrido)
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </div>
                  <div className="col-span-2 text-right text-[11px] font-bold font-mono text-[var(--status-info)]">
                    {r.comprometido > 0 ? (
                      formatCLP(r.comprometido)
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </div>
                  <div className="col-span-1 text-right text-[10px] font-black font-mono">
                    <span
                      className={
                        r.saldo < 0
                          ? "text-[var(--status-error)]"
                          : "text-[var(--status-success)]"
                      }
                    >
                      {r.saldo < 0 ? "−" : "+"}
                      {formatCLP(Math.abs(r.saldo))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {/* Totales tabla */}
            <div className="min-w-[1100px] grid grid-cols-12 gap-2 px-5 py-3 tabular-nums border-t-2 border-[var(--text-primary)] bg-[var(--bg-base)] font-mono">
              <div className="col-span-3 text-[10px] font-black uppercase tracking-widest">
                TOTAL CD
              </div>
              <div className="col-span-1" />
              <div className="col-span-1 text-right text-[10px] font-bold text-[var(--status-warning)]">
                100%
              </div>
              <div className="col-span-2 text-right text-[11px] font-black">
                {formatCLP(total)}
              </div>
              <div className="col-span-2 text-right text-[11px] font-black text-[var(--primary)]">
                {formatCLP(totalIncurrido)}
              </div>
              <div className="col-span-2 text-right text-[11px] font-black text-[var(--status-info)]">
                {formatCLP(totalComprometido)}
              </div>
              <div className="col-span-1 text-right text-[11px] font-black">
                <span
                  className={
                    totalSaldo < 0
                      ? "text-[var(--status-error)]"
                      : "text-[var(--status-success)]"
                  }
                >
                  {totalSaldo < 0 ? "−" : "+"}
                  {formatCLP(Math.abs(totalSaldo))}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-2 border-[var(--status-warning)] text-[var(--status-warning)] font-mono text-[10px] uppercase tracking-widest flex items-start gap-3">
        <Info size={16} className="shrink-0 mt-0.5" />
        <p>
          <strong>Vista AdO:</strong> El <strong>Incurrido Real</strong>{" "}
          proviene de retiros de Bodega, horas de RRHH y facturas imputadas al
          proyecto. El <strong>Comprometido</strong> proviene de Órdenes de
          Compra aprobadas aún no recibidas. El <strong>Saldo</strong> es lo que
          queda disponible de cada capítulo.
        </p>
      </div>
    </div>
  );
}

// ─── PIE DE PRESUPUESTO INLINE TAB ───────────────────────────────────────────
function PieInlineTab({
  cierre,
  proyectoId,
}: {
  cierre: ReturnType<typeof calcularCierreFinanciero>;
  proyectoId: string;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-4">
        <div className="min-w-0 p-5 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-6">
            <p className="min-w-0 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
              CIERRE FINANCIERO (NCh 1156)
            </p>
            <a
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
              className="flex h-9 w-9 shrink-0 items-center justify-center hover:bg-[var(--bg-base)] transition-colors"
              title="Configurar Pie de Presupuesto"
            >
              <Settings2 size={16} />
            </a>
          </div>

          <div className="space-y-3 font-mono">
            <div className="flex justify-between gap-3 text-xs font-bold uppercase tracking-widest">
              <span>Costo Directo (CD)</span>
              <span>{formatCLP(cierre.costoDirecto)}</span>
            </div>
            <div className="flex justify-between gap-3 text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest pl-4">
              <span>+ Gastos Generales ({cierre.gastosGenerales.pct}%)</span>
              <span>{formatCLP(cierre.gastosGenerales.monto)}</span>
            </div>
            <div className="flex justify-between gap-3 text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest pl-4">
              <span>+ Imprevistos ({cierre.imprevistos.pct}%)</span>
              <span>{formatCLP(cierre.imprevistos.monto)}</span>
            </div>
            <div className="flex justify-between gap-3 text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest pl-4">
              <span>+ Utilidad ({cierre.utilidad.pct}%)</span>
              <span>{formatCLP(cierre.utilidad.monto)}</span>
            </div>

            <div className="border-t-2 border-dashed border-[var(--border-default)] pt-3 mt-3 flex justify-between gap-3 text-xs font-bold uppercase tracking-widest">
              <span>SUBTOTAL NETO</span>
              <span>{formatCLP(cierre.subtotalNeto)}</span>
            </div>
            <div className="flex justify-between gap-3 text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest pl-4 mt-2">
              <span>+ IVA ({cierre.ivaPct}%)</span>
              <span>{formatCLP(cierre.montoIva)}</span>
            </div>

            <div className="border-t-2 border-[var(--text-primary)] pt-3 mt-3 flex justify-between gap-3 text-sm font-black uppercase tracking-widest text-[var(--status-success)]">
              <span>TOTAL PRESUPUESTO</span>
              <span>{formatCLP(cierre.totalPresupuesto)}</span>
            </div>
          </div>
        </div>

        <div className="min-w-0 p-5 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-6">
            <p className="min-w-0 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
              ANÁLISIS DE GASTOS GENERALES (GG)
            </p>
            <a
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
              className="flex shrink-0 items-center gap-1 text-[10px] font-bold font-mono uppercase text-[var(--status-warning)] hover:text-[var(--status-warning)]"
            >
              Detallar <ExternalLink size={12} />
            </a>
          </div>

          <div className="space-y-4 font-mono">
            <p className="text-[11px] text-[var(--text-muted)]">
              Los Gastos Generales soportan la estructura de la obra y no se
              asignan a una partida específica. Típicamente incluyen:
            </p>
            <ul className="text-[11px] space-y-2 uppercase tracking-wide font-bold">
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-[var(--status-warning)]">
                Profesionales (Ad. Obra, Prevencionista, Topógrafo)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-[var(--status-warning)]">
                Seguros y Garantías (Fiel Cumplimiento)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-[var(--status-warning)]">
                Instalaciones de Faena (Oficinas, Bodegas, Baños)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-[var(--status-warning)]">
                Equipos Generales (Grúa Torre, Camionetas)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-[var(--status-warning)]">
                EPP, Útiles y Consumos (Agua, Luz, Laboratorio)
              </li>
            </ul>

            <div className="mt-auto pt-6">
              <a
                href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
                className="block w-full py-3 text-center bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold text-[10px] uppercase tracking-widest hover:brightness-110 transition-colors"
              >
                IR AL DESGLOSE DE GG Y CIERRE
              </a>
            </div>
          </div>
        </div>
      </div>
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
  const [configEconomica, setConfigEconomica] =
    useState<ConfiguracionEconomica | null>(null);
  const [gastosProyecto, setGastosProyecto] = useState<Gasto[]>([]);
  const [ocsProyecto, setOcsProyecto] = useState<OrdenCompra[]>([]);
  // ⚠️ DEBE estar aquí arriba — nunca debajo de cálculos que usen `const`.
  // Turbopack crea TDZ si un hook se declara después de una const derivada.
  const [exportingXlsx, setExportingXlsx] = useState(false);

  useEffect(() => {
    if (!proyectoId) return;
    // Suscribir a partidas en tiempo real (Offline-first gracias a Firebase persistence cache)
    const unsubPartidas = presupuestoMaestroService.subscribeToPartidas(
      proyectoId,
      setPartidas,
    );
    // EDP simplificado: ya no se usa en este panel — el motor oficial está
    // en Finanzas > Estados de Pago. Suscripción eliminada para evitar
    // lecturas Firestore innecesarias (auditoría C5, 2026-09-28).
    return () => {
      unsubPartidas();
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

  // Cierre financiero NCh 1156 (CD → GG → Imprevistos → Utilidad → IVA).
  // Debe declararse ANTES de avanceFinanciero para evitar ReferenceError.
  const cierre = calcularCierreFinanciero(
    total,
    configEconomica || CONFIGURACION_ECONOMICA_DEFAULT,
  );
  const presupuestoTotalReal = cierre.totalPresupuesto;

  // Fuente ÚNICA de las métricas de costo real — ver `calcularResumenCostos`.
  // incurridoTotal = Bodega + RRHH + Facturas imputadas a partidas.
  // comprometidoOC = OC aprobadas pendientes de recibir (excluye incurrido).
  const resumenCostos = calcularResumenCostos(
    partidas,
    ocsProyecto,
    gastosProyecto,
  );
  const incurridoTotal = resumenCostos.gastado;
  const comprometidoOC = resumenCostos.comprometidoTotal;
  const desviacion = total - incurridoTotal;

  // Avance Financiero: incurrido real / subtotal neto contractual (NCh 1156).
  // Medirlo contra el CD puro subvaloraba el % al no incluir el margen del
  // contratista (GG + Imprevistos + Utilidad). Fix C4: 2026-09-28.
  const avanceFinanciero =
    cierre.subtotalNeto > 0
      ? Math.min(100, Math.round((incurridoTotal / cierre.subtotalNeto) * 100))
      : 0;

  const handleExcelExport = async () => {
    setExportingXlsx(true);
    try {
      const { exportarPresupuestoMaestroExcel } =
        await import("@/lib/services/PresupuestoMaestroExcelExporter");
      await exportarPresupuestoMaestroExcel({
        proyectoId: proyectoId ?? "",
        proyectoNombre,
        partidas,
        edps: [], // Tab removido, exportar vacío (auditoría C5)
        configEconomica,
      });
    } catch (err) {
      console.error("Error al generar Excel:", err);
      toast.error("No se pudo generar el archivo Excel.");
    } finally {
      setExportingXlsx(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col @5xl:flex-row @5xl:items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="break-words text-xl @md:text-2xl font-black uppercase tracking-tight text-[var(--text-primary)] font-mono">
              PRESUPUESTO MAESTRO
            </h2>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
            Partidas APU · Costos Directos · Gastos Generales y Cierre NCh 1156
          </p>
        </div>

        {/* Acciones + Avance financiero global */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Botón Pie de Presupuesto */}
          <a
            href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
            className="flex items-center gap-2 px-4 py-2 text-[11px] font-black uppercase tracking-widest border-2 bg-[var(--bg-surface)] border-[var(--text-primary)] text-[var(--text-primary)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all font-mono"
          >
            <Settings2 size={14} />
            Configurar GG ⚙
          </a>

          {/* Botón Exportar Excel */}

          <button
            onClick={handleExcelExport}
            disabled={exportingXlsx || partidas.length === 0}
            title="Exportar Presupuesto + EDP + Control de Costos a Excel"
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-[11px] font-black uppercase tracking-widest border-2 transition-all font-mono",
              exportingXlsx || partidas.length === 0
                ? "opacity-50 cursor-not-allowed bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                : "bg-[var(--bg-surface)] border-[var(--text-primary)] text-[var(--text-primary)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
            )}
          >
            {exportingXlsx ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                GENERANDO…
              </>
            ) : (
              <>
                <Sheet size={14} />
                EXPORTAR EXCEL
              </>
            )}
          </button>

          {/* Avance financiero global */}
          <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 @md:w-auto @md:px-6 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)]">
            <div className="text-right">
              <p className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono mb-1">
                Avance Financiero
              </p>
              <p className="text-2xl font-black text-[var(--primary)] font-mono leading-none">
                {avanceFinanciero}%
              </p>
            </div>
            <div className="w-24 shrink-0 h-1.5 bg-[var(--border-subtle)] overflow-hidden">
              <motion.div
                className="h-full bg-[var(--primary)]"
                animate={{ width: `${avanceFinanciero}%` }}
                transition={{ duration: 0.7 }}
              />
            </div>
            <div className="text-right">
              <p className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono mb-1">
                Presupuesto Total
              </p>
              <p className="text-xl font-black text-[var(--text-primary)] font-mono leading-none tabular-nums whitespace-nowrap">
                {formatCLP(presupuestoTotalReal)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Costo real ejecutado — Presupuestado vs. Incurrido (Bodega + RRHH + Facturas) */}
      <div className="grid grid-cols-1 @md:grid-cols-2 @5xl:grid-cols-4 gap-4">
        <div className="min-w-0 p-5 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex flex-col transition-colors hover:border-[var(--primary)]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Presupuestado
          </p>
          <p className="text-xl @xl:text-2xl tabular-nums break-words font-black text-[var(--text-primary)] font-mono mt-auto">
            {formatCLP(total)}
          </p>
        </div>

        <div className="min-w-0 p-5 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex flex-col transition-colors hover:border-[var(--primary)]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Incurrido Real
          </p>
          <p className="text-xl @xl:text-2xl tabular-nums break-words font-black text-[var(--primary)] font-mono mt-auto">
            {formatCLP(incurridoTotal)}
          </p>
          <p className="text-[9.5px] text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
            Bodega + RRHH + Facturas
          </p>
        </div>

        <div className="min-w-0 p-5 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex flex-col transition-colors hover:border-[var(--primary)]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Comprometido (OC)
          </p>
          <p className="text-xl @xl:text-2xl tabular-nums break-words font-black text-[var(--text-primary)] font-mono mt-auto">
            {formatCLP(comprometidoOC)}
          </p>
          <p className="text-[9.5px] text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
            Excl. Incurrido
          </p>
        </div>

        <div
          className={cn(
            "min-w-0 p-5 flex flex-col border-2 transition-colors",
            desviacion < 0
              ? "bg-[var(--bg-surface)] border-[var(--status-error)] hover:border-[var(--status-error)]"
              : "bg-[var(--bg-surface)] border-[var(--status-success)] hover:border-[var(--status-success)]",
          )}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Desviación
          </p>
          <p
            className={cn(
              "text-xl @xl:text-2xl tabular-nums break-words font-black font-mono mt-auto",
              desviacion < 0
                ? "text-[var(--status-error)]"
                : "text-[var(--status-success)]",
            )}
          >
            {desviacion < 0 ? "−" : "+"}
            {formatCLP(Math.abs(desviacion))}
          </p>
        </div>
      </div>

      {/* Tabs — NCh 1156: Partidas CD → Resumen Capítulos → Pie */}
      <div className="flex overflow-x-auto border-b-2 border-[var(--text-primary)]">
        <TabButton
          id="partidas"
          label="Partidas y APU"
          icon={FileText}
          active={activeTab === "partidas"}
          onClick={() => setActiveTab("partidas")}
        />
        <TabButton
          id="resumen"
          label="Costos Directos"
          icon={BarChart3}
          active={activeTab === "resumen"}
          onClick={() => setActiveTab("resumen")}
        />
        <TabButton
          id="pie"
          label="Gastos Generales y Cierre"
          icon={Layers}
          active={activeTab === "pie"}
          onClick={() => setActiveTab("pie")}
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
            className="w-full min-w-0"
          >
            <PartidasTab
              partidas={partidas}
              proyectoId={proyectoId ?? ""}
              proyectoNombre={proyectoNombre}
              configEconomica={configEconomica}
            />
          </motion.div>
        )}
        {activeTab === "resumen" && (
          <motion.div
            key="resumen"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full min-w-0"
          >
            <ResumenCDTab partidas={partidas} total={total} />
          </motion.div>
        )}
        {activeTab === "pie" && (
          <motion.div
            key="pie"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full min-w-0"
          >
            <PieInlineTab cierre={cierre} proyectoId={proyectoId ?? ""} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
