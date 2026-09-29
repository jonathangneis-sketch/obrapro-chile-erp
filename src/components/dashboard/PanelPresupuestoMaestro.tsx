"use client";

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
        "flex items-center gap-2.5 px-6 py-4 text-[11px] font-bold uppercase tracking-widest transition-colors font-mono border-b-4",
        active
          ? "border-[#F97316] text-[#F97316] bg-orange-50 dark:bg-orange-950/10"
          : "border-transparent text-gray-500 hover:text-black dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900/50",
      )}
    >
      <Icon size={16} />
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
  const [partidaToEditApu, setPartidaToEditApu] = useState<Partida | null>(null);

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

      toast.success(`Se sincronizaron ${count} partidas desde Cubicaciones exitosamente. Recuerda asignarles un Precio Unitario (APU).`);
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
      codigo: apu.codigo || `P-${(partidas.length + 1).toString().padStart(3, "0")}`,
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
              className="flex items-center gap-2 px-4 py-2 border-2 border-emerald-500 text-emerald-600 dark:text-emerald-500 text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-colors font-mono"
            >
              <FileText size={14} /> EXPORTAR PDF
            </button>
          )}
          <button
            onClick={() => {
              window.location.href = `/dashboard/proyectos/${proyectoId}/presupuesto/importar`;
            }}
            className="flex items-center gap-2 px-4 py-2 border-2 border-blue-500 text-blue-600 dark:text-blue-500 text-[10px] font-bold uppercase tracking-widest hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors font-mono"
          >
            <FileText size={14} /> IMPORTAR CSV
          </button>
          <button
            onClick={syncCubicaciones}
            disabled={isSyncingCubicaciones}
            className="flex items-center gap-2 px-4 py-2 border-2 border-purple-500 text-purple-600 dark:text-purple-500 text-[10px] font-bold uppercase tracking-widest hover:bg-purple-50 dark:hover:bg-purple-950/20 transition-colors font-mono disabled:opacity-50"
          >
            {isSyncingCubicaciones ? <span className="animate-spin">⌛</span> : <RefreshCw size={14} />}
            SYNC CUBICACIÓN
          </button>
          <button
            onClick={() => {
              setShowImportApu(true);
              loadApus();
            }}
            className="flex items-center gap-2 px-4 py-2 border-2 border-black dark:border-gray-600 text-black dark:text-gray-300 text-[10px] font-bold uppercase tracking-widest hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors font-mono"
          >
            <Download size={14} /> IMPORTAR APU
          </button>
          <button
            onClick={() => setShowNuevaPartidaApu(true)}
            className="flex items-center gap-2 px-4 py-2 bg-black dark:bg-white text-white dark:text-black border-2 border-black dark:border-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-mono"
          >
            <Plus size={14} /> NUEVA PARTIDA
          </button>
        </div>
      </div>

      <div className="border-2 border-black dark:border-gray-800 bg-white dark:bg-[#050505]">
        {/* Header — AdO: Subtotal | Incurrido | Comprometido OC | Desviación */}
        <div className="overflow-x-auto">
        <div className="min-w-[900px] grid grid-cols-12 gap-2 px-5 py-3 bg-gray-100 dark:bg-gray-900 border-b-2 border-black dark:border-gray-800 text-[10px] font-bold uppercase tracking-widest text-gray-500 items-center font-mono">
          <div className="col-span-1">CÓDIGO</div>
          <div className="col-span-2">DESCRIPCIÓN</div>
          <div className="col-span-1 text-center">UNID.</div>
          <div className="col-span-1 text-right">CANT.</div>
          <div className="col-span-1 text-right">P. UNIT.</div>
          <div className="col-span-1 text-right">SUBTOTAL</div>
          <div className="col-span-1 text-right text-orange-500">INCURRIDO</div>
          <div className="col-span-1 text-right text-blue-500">COMPROMETIDO</div>
          <div className="col-span-1 text-right">SALDO</div>
          <div className="col-span-1" />
        </div>

        {partidas.length === 0 ? (
          <div className="py-20 text-center bg-white dark:bg-[#050505]">
            <DollarSign size={48} className="mx-auto text-gray-300 dark:text-gray-800 mb-4" />
            <p className="text-sm font-bold text-gray-500 font-mono uppercase tracking-widest">
              Sin partidas. Agrega la primera.
            </p>
          </div>
        ) : (
          <div className="divide-y-2 divide-gray-200 dark:divide-gray-800">
            {partidas.map((p) => {
              const subtotal = p.cantidad * p.precioUnitario;
              const incurrido = p.costoIncurridoTotal || 0;
              const comprometido = p.costoComprometido || 0;
              const saldo = subtotal - incurrido - comprometido;
              const consumoPct = subtotal > 0 ? ((incurrido + comprometido) / subtotal) * 100 : 0;
              return (
                <div key={p.id}>
                  {editId === p.id ? (
                    <div className="min-w-[900px] grid grid-cols-12 gap-2 px-5 py-3 items-center bg-[var(--bg-base)] dark:bg-zinc-800/40">
                      <input
                        className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs font-mono text-[var(--text-primary)] dark:text-zinc-100 outline-none"
                        value={editData.codigo ?? ""}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, codigo: e.target.value }))
                        }
                      />
                      <input
                        className="col-span-2 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none"
                        value={editData.descripcion ?? ""}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, descripcion: e.target.value }))
                        }
                      />
                      <input
                        className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-center"
                        value={editData.unidad ?? ""}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, unidad: e.target.value }))
                        }
                      />
                      <input
                        type="number"
                        className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-right"
                        value={editData.cantidad ?? 0}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, cantidad: Number(e.target.value) }))
                        }
                      />
                      <input
                        type="number"
                        className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] dark:text-zinc-100 outline-none text-right"
                        value={editData.precioUnitario ?? 0}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, precioUnitario: Number(e.target.value) }))
                        }
                      />
                      <div className="col-span-1 text-right text-xs font-mono text-blue-400">
                        {formatCLP((editData.cantidad ?? 0) * (editData.precioUnitario ?? 0))}
                      </div>
                      <div className="col-span-1 text-right text-xs font-mono text-orange-400">
                        {formatCLP(p.costoIncurridoTotal || 0)}
                      </div>
                      <div className="col-span-1 text-right text-xs font-mono text-blue-400">
                        {formatCLP(p.costoComprometido || 0)}
                      </div>
                      <div className="col-span-1" />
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
                    <div className="min-w-[900px] grid grid-cols-12 gap-2 px-5 py-3 items-center hover:bg-orange-50 dark:hover:bg-orange-950/10 bg-white dark:bg-[#050505] transition-colors group">
                      <div className="col-span-1 text-[10px] font-bold font-mono text-gray-500">
                        {p.codigo}
                      </div>
                      <div className="col-span-2">
                        <p className="text-[11px] font-bold text-black dark:text-white line-clamp-1 uppercase font-mono tracking-wide">
                          {p.descripcion}
                        </p>
                        {/* Barra de consumo: incurrido + comprometido vs subtotal */}
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="flex-1 h-1 bg-gray-200 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className={cn(
                                "h-full transition-all",
                                consumoPct > 100 ? "bg-red-500" : consumoPct > 80 ? "bg-amber-500" : "bg-emerald-500"
                              )}
                              style={{ width: `${Math.min(consumoPct, 100)}%` }}
                            />
                          </div>
                          <span className={cn(
                            "text-[9px] font-black font-mono",
                            consumoPct > 100 ? "text-red-500" : consumoPct > 80 ? "text-amber-500" : "text-gray-400"
                          )}>
                            {consumoPct.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                      <div className="col-span-1 text-center text-[10px] font-bold text-gray-500 font-mono">
                        {p.unidad}
                      </div>
                      <div className="col-span-1 text-right text-[11px] font-bold font-mono text-gray-500">
                        {p.cantidad.toLocaleString("es-CL")}
                      </div>
                      <div className="col-span-1 text-right text-[11px] font-bold font-mono text-gray-500">
                        {formatCLP(p.precioUnitario)}
                      </div>
                      <div className="col-span-1 text-right text-[11px] font-black font-mono text-black dark:text-white">
                        {formatCLP(subtotal)}
                      </div>
                      {/* Incurrido: bodega + mano de obra + facturas imputadas */}
                      <div className="col-span-1 text-right text-[11px] font-black font-mono text-[#F97316]">
                        {incurrido > 0 ? formatCLP(incurrido) : <span className="text-gray-300 dark:text-gray-700 font-normal">—</span>}
                      </div>
                      {/* Comprometido: OC aprobada pendiente de recibir */}
                      <div className="col-span-1 text-right text-[11px] font-bold font-mono text-blue-500">
                        {comprometido > 0 ? formatCLP(comprometido) : <span className="text-gray-300 dark:text-gray-700 font-normal">—</span>}
                      </div>
                      {/* Saldo: presupuesto - incurrido - comprometido */}
                      <div className="col-span-1 text-right text-[10px] font-mono font-black">
                        <span className={saldo < 0 ? "text-red-500" : "text-emerald-500"}>
                          {saldo < 0 ? "−" : "+"}{formatCLP(Math.abs(saldo))}
                        </span>
                      </div>
                      <div className="col-span-1 flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            if (p.itemId) {
                              setPartidaToEditApu(p);
                            } else {
                              setEditId(p.id); 
                              setEditData(p);
                            }
                          }}
                          className="p-1.5 border-2 border-black dark:border-white text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
                          title={p.itemId ? "Editar APU Estructurado" : "Editar detalle (Sin APU)"}
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          onClick={() => {
                            toast("¿Eliminar partida?", {
                              description: "Esta acción no se puede deshacer.",
                              action: {
                                label: "Eliminar",
                                onClick: () => deletePartida(p.id),
                              },
                            });
                          }}
                          className="p-1.5 border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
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
          <div className="border-t-2 border-black dark:border-gray-800 bg-gray-50 dark:bg-[#0a0a0a] px-5 py-4 space-y-1.5 font-mono">
            <div className="flex justify-between text-[11px] font-bold text-gray-500 uppercase tracking-widest">
              <span>COSTO DIRECTO</span>
              <span className="text-black dark:text-white font-black">{formatCLP(cierre.costoDirecto)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              <span>GASTOS GENERALES ({cierre.gastosGenerales.pct}%)</span>
              <span>{formatCLP(cierre.gastosGenerales.monto)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              <span>IMPREVISTOS ({cierre.imprevistos.pct}%)</span>
              <span>{formatCLP(cierre.imprevistos.monto)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              <span>UTILIDAD ({cierre.utilidad.pct}%)</span>
              <span>{formatCLP(cierre.utilidad.monto)}</span>
            </div>
            <div className="flex justify-between text-[11px] font-bold text-gray-500 uppercase tracking-widest pt-2 mt-2 border-t-2 border-dashed border-gray-300 dark:border-gray-700">
              <span>SUBTOTAL NETO</span>
              <span className="text-black dark:text-white font-black">{formatCLP(cierre.subtotalNeto)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              <span>IVA ({cierre.ivaPct}%)</span>
              <span>{formatCLP(cierre.montoIva)}</span>
            </div>
            <div className="flex justify-between text-[14px] font-black text-black dark:text-white pt-2 mt-2 border-t-2 border-black dark:border-gray-800">
              <span className="uppercase tracking-widest">TOTAL PRESUPUESTO</span>
              <span className="text-emerald-600 dark:text-emerald-500">
                {formatCLP(cierre.totalPresupuesto)}
              </span>
            </div>
          </div>
          {/* Leyenda columnas para el AdO */}
          <div className="px-5 py-2 flex flex-wrap gap-5 border-t border-gray-100 dark:border-gray-900 bg-white dark:bg-[#050505] text-[9px] font-mono font-bold uppercase tracking-widest text-gray-400">
            <span>■ <span className="text-[#F97316]">INCURRIDO</span> = Bodega + RRHH + Facturas imputadas</span>
            <span>■ <span className="text-blue-500">COMPROMETIDO</span> = OC aprobada pendiente de recibir</span>
            <span>■ <span className="text-emerald-500">SALDO</span> = Presupuesto − Incurrido − Comprometido</span>
          </div>
          </>
        )}
        </div> {/* cierre overflow-x-auto */}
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
  "CUB": "Partidas de Cubicación",
  "O": "Sin clasificar",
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
    const map = new Map<string, { presupuestado: number; incurrido: number; comprometido: number; count: number }>();
    partidas.forEach((p) => {
      // Partidas de Cubicación (CUB-001) → agrupamos como "CUB"
      let rawCap = p.codigo.split(".")[0] || "O";
      if (rawCap.startsWith("CUB")) rawCap = "CUB";
      if (!rawCap.trim()) rawCap = "O";
      const cap = rawCap;

      const act = map.get(cap) || { presupuestado: 0, incurrido: 0, comprometido: 0, count: 0 };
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
        consumoPct: data.presupuestado > 0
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Presupuestado CD", value: total, color: "text-black dark:text-white" },
          { label: "Incurrido Real", value: totalIncurrido, color: "text-[#F97316]", sub: "Bodega + RRHH + Facturas" },
          { label: "Comprometido OC", value: totalComprometido, color: "text-blue-500", sub: "Pendiente de recibir" },
          { label: (saldo: number) => saldo < 0 ? "SOBREEJECUTADO" : "Saldo Disponible", value: totalSaldo, color: totalSaldo < 0 ? "text-red-500" : "text-emerald-500" },
        ].map((k, i) => (
          <div key={i} className={cn(
            "p-4 bg-white dark:bg-[#050505] border-2 flex flex-col gap-1",
            i === 3 && totalSaldo < 0 ? "border-red-500" : i === 3 ? "border-emerald-500" : "border-black dark:border-gray-800"
          )}>
            <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 font-mono">
              {typeof k.label === "function" ? k.label(totalSaldo) : k.label}
            </p>
            <p className={cn("text-lg font-black font-mono", k.color)}>{formatCLP(k.value)}</p>
            {"sub" in k && k.sub && <p className="text-[9px] font-mono text-gray-400 uppercase">{k.sub}</p>}
          </div>
        ))}
      </div>

      {/* Tabla por capítulo */}
      <div className="border-2 border-black dark:border-gray-800 bg-white dark:bg-[#050505]">
        <div className="px-5 py-3 border-b-2 border-black dark:border-gray-800 bg-gray-100 dark:bg-gray-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 font-mono">
            CONTROL DE COSTOS POR CAPÍTULO — Vista Administrador de Obra
          </p>
        </div>

        {resumen.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-xs font-mono text-gray-500 uppercase">Sin partidas para analizar.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
          {/* Header tabla */}
          <div className="min-w-[900px] grid grid-cols-12 gap-2 px-5 py-2 border-b border-gray-200 dark:border-gray-800 text-[9px] font-bold uppercase tracking-widest text-gray-400 font-mono">
            <div className="col-span-3">Capítulo</div>
            <div className="col-span-1 text-center">Partidas</div>
            <div className="col-span-1 text-right">%Ppto.</div>
            <div className="col-span-2 text-right">Presupuestado</div>
            <div className="col-span-2 text-right text-orange-500">Incurrido</div>
            <div className="col-span-2 text-right text-blue-500">Comprometido</div>
            <div className="col-span-1 text-right">Saldo</div>
          </div>
          <div className="min-w-[900px] divide-y divide-gray-100 dark:divide-gray-900">
            {resumen.map((r) => (
              <div key={r.cap} className="grid grid-cols-12 gap-2 px-5 py-3 hover:bg-orange-50 dark:hover:bg-orange-950/10 transition-colors">
                <div className="col-span-3">
                  <p className="text-[10px] font-black font-mono text-black dark:text-white uppercase">{r.cap}</p>
                  <p className="text-[9px] font-mono text-gray-500 truncate">{r.nombre}</p>
                  {/* Barra de progreso de consumo */}
                  <div className="mt-1.5 w-full h-1.5 bg-gray-100 dark:bg-zinc-900 overflow-hidden">
                    <div
                      className={cn(
                        "h-full transition-all",
                        r.consumoPct > 100 ? "bg-red-500" :
                        r.consumoPct > 80 ? "bg-amber-500" : "bg-emerald-500"
                      )}
                      style={{ width: `${Math.min(r.consumoPct, 100)}%` }}
                    />
                  </div>
                  <p className={cn("text-[9px] font-mono font-bold mt-0.5",
                    r.consumoPct > 100 ? "text-red-500" :
                    r.consumoPct > 80 ? "text-amber-500" : "text-gray-400"
                  )}>
                    {r.consumoPct.toFixed(1)}% consumido
                  </p>
                </div>
                <div className="col-span-1 text-center text-[10px] font-mono text-gray-500">
                  {r.count}
                </div>
                <div className="col-span-1 text-right text-[10px] font-mono text-orange-400">
                  {r.pctPresupuesto.toFixed(1)}%
                </div>
                <div className="col-span-2 text-right text-[11px] font-black font-mono text-black dark:text-white">
                  {formatCLP(r.presupuestado)}
                </div>
                <div className="col-span-2 text-right text-[11px] font-bold font-mono text-[#F97316]">
                  {r.incurrido > 0 ? formatCLP(r.incurrido) : <span className="text-gray-300 dark:text-gray-700">—</span>}
                </div>
                <div className="col-span-2 text-right text-[11px] font-bold font-mono text-blue-500">
                  {r.comprometido > 0 ? formatCLP(r.comprometido) : <span className="text-gray-300 dark:text-gray-700">—</span>}
                </div>
                <div className="col-span-1 text-right text-[10px] font-black font-mono">
                  <span className={r.saldo < 0 ? "text-red-500" : "text-emerald-500"}>
                    {r.saldo < 0 ? "−" : "+"}{formatCLP(Math.abs(r.saldo))}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {/* Totales tabla */}
          <div className="min-w-[900px] grid grid-cols-12 gap-2 px-5 py-3 border-t-2 border-black dark:border-gray-800 bg-gray-100 dark:bg-gray-900 font-mono">
            <div className="col-span-3 text-[10px] font-black uppercase tracking-widest">TOTAL CD</div>
            <div className="col-span-1" />
            <div className="col-span-1 text-right text-[10px] font-bold text-orange-500">100%</div>
            <div className="col-span-2 text-right text-[11px] font-black">{formatCLP(total)}</div>
            <div className="col-span-2 text-right text-[11px] font-black text-[#F97316]">{formatCLP(totalIncurrido)}</div>
            <div className="col-span-2 text-right text-[11px] font-black text-blue-500">{formatCLP(totalComprometido)}</div>
            <div className="col-span-1 text-right text-[11px] font-black">
              <span className={totalSaldo < 0 ? "text-red-500" : "text-emerald-500"}>
                {totalSaldo < 0 ? "−" : "+"}{formatCLP(Math.abs(totalSaldo))}
              </span>
            </div>
          </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-orange-50 dark:bg-orange-950/20 border-2 border-orange-500 text-orange-900 dark:text-orange-400 font-mono text-[10px] uppercase tracking-widest flex items-start gap-3">
        <Info size={16} className="shrink-0 mt-0.5" />
        <p>
          <strong>Vista AdO:</strong> El <strong>Incurrido Real</strong> proviene de retiros de Bodega, horas de RRHH y facturas imputadas al proyecto. El <strong>Comprometido</strong> proviene de Órdenes de Compra aprobadas aún no recibidas. El <strong>Saldo</strong> es lo que queda disponible de cada capítulo.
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 font-mono">
              CIERRE FINANCIERO (NCh 1156)
            </p>
            <a 
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
              title="Configurar Pie de Presupuesto"
            >
              <Settings2 size={16} />
            </a>
          </div>
          
          <div className="space-y-3 font-mono">
            <div className="flex justify-between text-xs font-bold uppercase tracking-widest">
              <span>Costo Directo (CD)</span>
              <span>{formatCLP(cierre.costoDirecto)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-widest pl-4">
              <span>+ Gastos Generales ({cierre.gastosGenerales.pct}%)</span>
              <span>{formatCLP(cierre.gastosGenerales.monto)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-widest pl-4">
              <span>+ Imprevistos ({cierre.imprevistos.pct}%)</span>
              <span>{formatCLP(cierre.imprevistos.monto)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-widest pl-4">
              <span>+ Utilidad ({cierre.utilidad.pct}%)</span>
              <span>{formatCLP(cierre.utilidad.monto)}</span>
            </div>
            
            <div className="border-t-2 border-dashed border-gray-300 dark:border-gray-700 pt-3 mt-3 flex justify-between text-xs font-bold uppercase tracking-widest">
              <span>SUBTOTAL NETO</span>
              <span>{formatCLP(cierre.subtotalNeto)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-widest pl-4 mt-2">
              <span>+ IVA ({cierre.ivaPct}%)</span>
              <span>{formatCLP(cierre.montoIva)}</span>
            </div>
            
            <div className="border-t-2 border-black dark:border-gray-800 pt-3 mt-3 flex justify-between text-sm font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-500">
              <span>TOTAL PRESUPUESTO</span>
              <span>{formatCLP(cierre.totalPresupuesto)}</span>
            </div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 font-mono">
              ANÁLISIS DE GASTOS GENERALES (GG)
            </p>
            <a 
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
              className="flex items-center gap-1 text-[10px] font-bold font-mono uppercase text-orange-500 hover:text-orange-600"
            >
              Detallar <ExternalLink size={12} />
            </a>
          </div>
          
          <div className="space-y-4 font-mono">
            <p className="text-[11px] text-gray-500">
              Los Gastos Generales soportan la estructura de la obra y no se asignan a una partida específica. Típicamente incluyen:
            </p>
            <ul className="text-[11px] space-y-2 uppercase tracking-wide font-bold">
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-orange-500">
                Profesionales (Ad. Obra, Prevencionista, Topógrafo)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-orange-500">
                Seguros y Garantías (Fiel Cumplimiento)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-orange-500">
                Instalaciones de Faena (Oficinas, Bodegas, Baños)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-orange-500">
                Equipos Generales (Grúa Torre, Camionetas)
              </li>
              <li className="flex items-center gap-2 before:content-[''] before:w-1.5 before:h-1.5 before:bg-orange-500">
                EPP, Útiles y Consumos (Agua, Luz, Laboratorio)
              </li>
            </ul>
            
            <div className="mt-auto pt-6">
              <a 
                href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
                className="block w-full py-3 text-center bg-black dark:bg-white text-white dark:text-black font-bold text-[10px] uppercase tracking-widest hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors"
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
    configEconomica || CONFIGURACION_ECONOMICA_DEFAULT
  );
  const presupuestoTotalReal = cierre.totalPresupuesto;

  // Fuente ÚNICA de las métricas de costo real — ver `calcularResumenCostos`.
  // incurridoTotal = Bodega + RRHH + Facturas imputadas a partidas.
  // comprometidoOC = OC aprobadas pendientes de recibir (excluye incurrido).
  const resumenCostos = calcularResumenCostos(partidas, ocsProyecto, gastosProyecto);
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
      const { exportarPresupuestoMaestroExcel } = await import(
        "@/lib/services/PresupuestoMaestroExcelExporter"
      );
      await exportarPresupuestoMaestroExcel({
        proyectoId:      proyectoId ?? "",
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-2xl font-black uppercase tracking-tight text-black dark:text-white font-mono">
              PRESUPUESTO MAESTRO
            </h2>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 font-mono">
            Partidas APU · Costos Directos · Gastos Generales y Cierre NCh 1156
          </p>
        </div>

        {/* Acciones + Avance financiero global */}
        <div className="flex items-center gap-3 flex-wrap">


          {/* Botón Pie de Presupuesto */}
          <a
            href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
            className="flex items-center gap-2 px-4 py-2 text-[11px] font-black uppercase tracking-widest border-2 bg-white dark:bg-[#050505] border-black dark:border-gray-800 text-black dark:text-white hover:border-[#F97316] hover:text-[#F97316] transition-all font-mono"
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
                ? "opacity-50 cursor-not-allowed bg-gray-100 border-gray-200 text-gray-400 dark:bg-zinc-800 dark:border-zinc-700"
                : "bg-white dark:bg-[#050505] border-black dark:border-gray-800 text-black dark:text-white hover:border-[#F97316] hover:text-[#F97316]",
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
          <div className="flex items-center gap-6 px-6 py-3 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800">
            <div className="text-right">
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 font-mono mb-1">
                Avance Financiero
              </p>
              <p className="text-2xl font-black text-[#F97316] font-mono leading-none">
                {avanceFinanciero}%
              </p>
            </div>
            <div className="w-24 h-1.5 bg-gray-200 dark:bg-gray-800 overflow-hidden">
              <motion.div
                className="h-full bg-[#F97316]"
                animate={{ width: `${avanceFinanciero}%` }}
                transition={{ duration: 0.7 }}
              />
            </div>
            <div className="text-right">
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 font-mono mb-1">
                Presupuesto Total
              </p>
              <p className="text-xl font-black text-black dark:text-white font-mono leading-none">
                {formatCLP(presupuestoTotalReal)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Costo real ejecutado — Presupuestado vs. Incurrido (Bodega + RRHH + Facturas) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800 flex flex-col transition-colors hover:border-[#F97316] dark:hover:border-[#F97316]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2 font-mono">
            Presupuestado
          </p>
          <p className="text-2xl font-black text-black dark:text-white font-mono mt-auto">{formatCLP(total)}</p>
        </div>
        
        <div className="p-5 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800 flex flex-col transition-colors hover:border-[#F97316] dark:hover:border-[#F97316]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2 font-mono">
            Incurrido Real
          </p>
          <p className="text-2xl font-black text-[#F97316] font-mono mt-auto">{formatCLP(incurridoTotal)}</p>
          <p className="text-[9px] text-gray-400 mt-2 uppercase font-mono tracking-widest">Bodega + RRHH + Facturas</p>
        </div>

        <div className="p-5 bg-white dark:bg-[#050505] border-2 border-black dark:border-gray-800 flex flex-col transition-colors hover:border-[#F97316] dark:hover:border-[#F97316]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2 font-mono">
            Comprometido (OC)
          </p>
          <p className="text-2xl font-black text-black dark:text-white font-mono mt-auto">{formatCLP(comprometidoOC)}</p>
          <p className="text-[9px] text-gray-400 mt-2 uppercase font-mono tracking-widest">Excl. Incurrido</p>
        </div>

        <div className={cn(
          "p-5 flex flex-col border-2 transition-colors",
          desviacion < 0
            ? "bg-white dark:bg-[#050505] border-red-500 hover:border-red-600"
            : "bg-white dark:bg-[#050505] border-emerald-500 hover:border-emerald-600",
        )}>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2 font-mono">
            Desviación
          </p>
          <p className={cn("text-2xl font-black font-mono mt-auto", desviacion < 0 ? "text-red-500" : "text-emerald-500")}>
            {desviacion < 0 ? "−" : "+"}{formatCLP(Math.abs(desviacion))}
          </p>
        </div>
      </div>

      {/* Tabs — NCh 1156: Partidas CD → Resumen Capítulos → Pie */}
      <div className="flex border-b-2 border-black dark:border-gray-800">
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
            <PieInlineTab
              cierre={cierre}
              proyectoId={proyectoId ?? ""}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
