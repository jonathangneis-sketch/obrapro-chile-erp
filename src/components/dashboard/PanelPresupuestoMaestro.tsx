"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign,
  Plus,
  Trash2,
  Check,
  FileText,
  Download,
  Edit3,
  X,
  RefreshCw,
  Sheet,
  BarChart3,
  Layers,
  Settings2,
  Info,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { EstructuraPrecio } from "@/components/presupuesto/EstructuraPrecio";
import { cn } from "@/lib/utils";
import { B2BButton, B2BConfirmModal, B2BModal, B2BPanel } from "@/components/b2b";
import {
  presupuestoMaestroService,
  Partida,
} from "@/lib/services/presupuestoMaestroService";
import { obtenerCubicacionesProyecto } from "@/lib/repositories/cubicacionRepo";
import { PLANTILLAS, type LineaCubicacion } from "@/lib/engines/cubicacionEngine";
import {
  agruparCubicacionParaPresupuesto,
  cambiarPartida,
  aLineaConciliable,
  indicePartidasPorClave,
  contarPartidasSinPrecio,
  textoPartidasSinPrecio,
  motivoNoBorrarPartida,
  PartidaNoBorrableError,
} from "@/lib/domain/presupuesto";
import { APURepository } from "@/lib/repositories/APURepository";
import EditarPartidaAPUModal from "./EditarPartidaAPUModal";
import { APU } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { calcularResumenCostos } from "@/components/finanzas/ResumenDisponibleObra";
import type { Gasto } from "@/types/finanzas";
import type { OrdenCompra } from "@/types/abastecimiento";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import type { Presupuesto } from "@/types/presupuestos";
import NuevaPartidaAPUModal from "./NuevaPartidaAPUModal";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { claveCapitulo, nombreDeCapitulo } from "@/lib/domain/presupuesto/capitulos";

/** Columnas de monto con ancho fijo: con 12 iguales, sobre $100.000 millones se encimaban. */
const COLUMNAS_PARTIDAS =
  "@5xl:min-w-[1036px] @5xl:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1fr)_2.5rem_4.75rem_5.5rem_6.75rem_6.75rem_6.75rem_6.75rem_5.75rem]";

type ActiveTab = "partidas" | "resumen" | "pie";

function formatCLP(n: number) {
  return formatCLPCanonical(n);
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────
function TabButton({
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
        "flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-4 @xl:px-6 text-caption font-bold uppercase tracking-widest transition-colors font-mono border-b-4",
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

      // Suma TODAS las líneas de cada elemento con la cantidad NETA: la
      // merma ya la aplica el APU (consumo y % merma). Antes se tomaba solo
      // la primera línea de cada elemento y su cantidad de compra, con lo que
      // el presupuesto quedaba corto o cobraba la merma dos veces.
      const { grupos, unidadesMixtas } = agruparCubicacionParaPresupuesto(lineas.map(aLineaConciliable));
      const buscar = indicePartidasPorClave(partidas);
      let count = 0;
      for (const g of grupos) {
        if (buscar(g.clave)) continue;

        const nueva: Partida = {
          id: crypto.randomUUID(),
          codigo: `CUB-${(partidas.length + count + 1).toString().padStart(3, "0")}`,
          descripcion: PLANTILLAS[g.clave]?.nombre ?? g.clave,
          unidad: g.unidad,
          cantidad: g.cantidadNeta,
          precioUnitario: 0,
          subtotal: 0,
          itemId: "",
          avancePct: 0,
          claveCubicacion: g.clave,
        };
        await presupuestoMaestroService.savePartida(proyectoId, nueva);
        count++;
      }

      if (unidadesMixtas.length > 0) {
        toast.warning(
          `No se sincronizaron ${unidadesMixtas.length} elemento(s) con líneas en unidades distintas: revísalos en Cubicación.`,
        );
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
    try {
      await presupuestoMaestroService.savePartida(proyectoId, nueva);
    } catch (error) {
      console.error("[presupuesto] no se pudo importar el APU", error);
      toast.error("No se pudo importar el APU. Inténtalo de nuevo.");
      return; // el modal queda abierto y la partida no pasa a edición
    }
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
    try {
      await presupuestoMaestroService.savePartida(proyectoId, nueva);
    } catch (error) {
      console.error("[presupuesto] no se pudo crear la partida", error);
      toast.error("No se pudo crear la partida. Inténtalo de nuevo.");
      return; // el modal queda abierto y la partida no pasa a edición
    }
    setShowNuevaPartidaApu(false);
    setEditId(nueva.id);
    setEditData(nueva);
    toast.success("Partida creada. Ajusta la cantidad.");
  };

  const saveEdit = async () => {
    if (!editId) return;
    const base = partidas.find((p) => p.id === editId);
    if (base) {
      const { codigo, descripcion, unidad, cantidad, precioUnitario } = editData;
      const r = cambiarPartida(base, { codigo, descripcion, unidad, cantidad, precioUnitario });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      try {
        await presupuestoMaestroService.actualizarPartida(proyectoId, editId, r.cambios);
      } catch (error) {
        console.error("[presupuesto] no se pudo guardar la partida", error);
        toast.error("No se pudo guardar la partida. Inténtalo de nuevo.");
        return;
      }
      if (r.aviso) toast.warning(r.aviso);
    }
    setEditId(null);
    setEditData({});
  };

  // Una partida con avance, costo o cobros no se borra: dejaría huérfanos el
  // costo incurrido, las OC y los EDP. El servicio repite la regla leyendo el
  // documento (la fila puede estar desactualizada).
  const deletePartida = async (id: string) => {
    const p = partidas.find((x) => x.id === id);
    const motivo = p ? motivoNoBorrarPartida(p) : null;
    if (motivo) {
      toast.error(motivo);
      return;
    }
    try {
      await presupuestoMaestroService.deletePartida(proyectoId, id);
    } catch (error) {
      if (error instanceof PartidaNoBorrableError) {
        toast.error(error.motivo);
        return;
      }
      console.error("[presupuesto] no se pudo eliminar la partida", error);
      toast.error("No se pudo eliminar la partida. Inténtalo de nuevo.");
    }
  };

  const total = partidas.reduce(
    (s, p) => s + (Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0),
    0,
  );
  // Cierre financiero real (CD → GG → Imprevistos → Utilidad → IVA),
  // usando el único motor de dominio (calcularCierreFinanciero). Antes esta
  // pestaña calculaba "Total con IVA" como costoDirecto*1.19 directo, sin
  // Gastos Generales, Utilidad ni Imprevistos — un presupuesto contractual
  // real jamás es solo CD+IVA; esa cifra subvaloraba el total en el margen
  // completo del contratista (típicamente 15-30%+ del CD).
  const cierre = calcularCierreFinanciero(
    total,
    configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT,
  );

  // Propuesta exportable — broche del wedge (21-jul-2026).
  // Mapea partidas + cierre al contrato Presupuesto
  // que consume PDFService.generateBudgetPDF.
  // jsPDF y ExcelJS pesan cientos de KB: se cargan al pulsar el botón, no al abrir la pantalla.
  const exportarPdf = async () => {
    // Sin la configuración económica el PDF saldría con GG y utilidad por defecto.
    if (configEconomica === null) return;
    const { PDFService } = await import("@/lib/services/pdfService");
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
          ...(cierre.desglose ? { costosIndirectos: cierre.costosIndirectos.pct } : {}),
          gastosGenerales: cierre.gastosGenerales.pct,
          utilidad: cierre.utilidad.pct,
          imprevistos: cierre.imprevistos.pct,
          iva: cierre.ivaPct,
        },
        totales: {
          costoDirecto: cierre.costoDirecto,
          ...(cierre.desglose ? { montoCostosIndirectos: cierre.costosIndirectos.monto } : {}),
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
  };

  // Partidas con precio 0 suman $0: se avisa y se pide confirmar antes de exportar.
  const sinPrecio = contarPartidasSinPrecio(partidas);
  const [exportPendiente, setExportPendiente] = useState<(() => void) | null>(null);
  const pedirExportar = (accion: () => void) => {
    if (sinPrecio > 0) setExportPendiente(() => accion);
    else accion();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        {sinPrecio > 0 ? (
          <p
            role="status"
            className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--status-warning)]"
          >
            {textoPartidasSinPrecio(sinPrecio)}
          </p>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-2">
          {partidas.length > 0 && (
            <B2BButton variant="outline" tamano="sm"
              onClick={() => pedirExportar(exportarPdf)}
              disabled={configEconomica === null}
              title={configEconomica === null ? "Cargando gastos generales y utilidad de la obra…" : undefined}
              className="flex"
            >
              <FileText size={14} /> Exportar PDF
            </B2BButton>
          )}
          <B2BButton variant="outline" tamano="sm"
            onClick={() => {
              window.location.href = `/dashboard/proyectos/${proyectoId}/presupuesto/importar`;
            }}
            className="flex"
          >
            <FileText size={14} /> Importar CSV
          </B2BButton>
          <B2BButton variant="outline" tamano="sm"
            onClick={syncCubicaciones}
            disabled={isSyncingCubicaciones}
            className="flex"
          >
            {isSyncingCubicaciones ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            Sync cubicación
          </B2BButton>
          <B2BButton variant="outline" tamano="sm"
            onClick={() => {
              setShowImportApu(true);
              loadApus();
            }}
            className="flex"
          >
            <Download size={14} /> Importar APU
          </B2BButton>
          <B2BButton tamano="sm"
            onClick={() => setShowNuevaPartidaApu(true)}
            className="flex"
          >
            <Plus size={14} /> Nueva partida
          </B2BButton>
        </div>
      </div>

      <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]">
        {/* Header — AdO: Subtotal | Incurrido | Comprometido OC | Desviación */}
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Partidas del presupuesto">
          <div className={cn(COLUMNAS_PARTIDAS, "hidden @5xl:grid gap-2 px-6 py-4 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] items-center font-mono")}>
            <div className="col-span-1">Código</div>
            <div className="col-span-2">Descripción</div>
            <div className="col-span-1 text-center">Unid.</div>
            <div className="col-span-1 text-right">Cant.</div>
            <div className="col-span-1 text-right">P. unit.</div>
            <div className="col-span-1 text-right">Subtotal</div>
            <div className="col-span-1 text-right text-[var(--status-warning)]">
              Incurrido
            </div>
            <div className="col-span-1 text-right text-[var(--status-info)]">
              Comprometido
            </div>
            <div className="col-span-1 text-right">Saldo</div>
            <div className="col-span-1" />
          </div>

          {partidas.length === 0 ? (
            <div className="py-20 text-center bg-[var(--bg-surface)]">
              <DollarSign
                size={48}
                className="mx-auto text-[var(--text-muted)] mb-4"
              />
              <p className="text-cuerpo font-bold text-[var(--text-muted)] font-mono uppercase tracking-widest">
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
                      <div className={cn(COLUMNAS_PARTIDAS, "grid grid-cols-2 gap-2 px-4 @5xl:px-6 py-4 items-center bg-[var(--bg-base)]")}>
                        <input
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-2 text-caption font-mono text-[var(--text-primary)] outline-none foco-visible"
                          value={editData.codigo ?? ""}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              codigo: e.target.value,
                            }))
                          }
                        />
                        <input
                          className="col-span-2 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-2 text-caption text-[var(--text-primary)] outline-none foco-visible"
                          value={editData.descripcion ?? ""}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              descripcion: e.target.value,
                            }))
                          }
                        />
                        <input
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-2 text-caption text-[var(--text-primary)] outline-none foco-visible text-center"
                          aria-label="Unidad"
                          readOnly={Boolean(p.itemId)}
                          title={p.itemId ? "La unidad sale del APU" : undefined}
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
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-2 text-caption text-[var(--text-primary)] outline-none foco-visible text-right"
                          aria-label="Cantidad"
                          min={0}
                          step="any"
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
                          className="col-span-1 bg-[var(--text-secondary)] border border-[var(--border-strong)] rounded-lg px-2 py-2 text-caption text-[var(--text-primary)] outline-none foco-visible text-right"
                          aria-label="Precio unitario"
                          readOnly={Boolean(p.itemId)}
                          title={p.itemId ? "El precio sale del APU: cámbialo con «Editar APU»" : undefined}
                          value={editData.precioUnitario ?? 0}
                          onChange={(e) =>
                            setEditData((prev) => ({
                              ...prev,
                              precioUnitario: Number(e.target.value),
                            }))
                          }
                        />
                        <div className="col-span-1 text-right text-caption font-mono text-[var(--status-info)]">
                          {formatCLP(
                            (editData.cantidad ?? 0) *
                              (editData.precioUnitario ?? 0),
                          )}
                        </div>
                        <div className="col-span-1 text-right text-caption font-mono text-[var(--status-warning)]">
                          {formatCLP(p.costoIncurridoTotal || 0)}
                        </div>
                        <div className="col-span-1 text-right text-caption font-mono text-[var(--status-info)]">
                          {formatCLP(p.costoComprometido || 0)}
                        </div>
                        <div className="hidden @5xl:block @5xl:col-span-1" />
                        <div className="col-span-2 @5xl:col-span-1 flex gap-2 justify-end">
                          <button
                            aria-label="Guardar cambios"
                            onClick={saveEdit}
                            className="p-2 rounded-lg bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] hover:bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] transition-colors"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            aria-label="Cancelar"
                            onClick={() => setEditId(null)}
                            className="p-2 rounded-lg bg-[var(--text-secondary)] text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:brightness-110 transition-colors"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={cn(COLUMNAS_PARTIDAS, "grid grid-cols-2 gap-2 px-4 @5xl:px-6 py-4 items-center tabular-nums hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] bg-[var(--bg-surface)] transition-colors group")}>
                        <div className="col-span-2 @5xl:col-span-1 text-caption font-bold font-mono text-[var(--text-muted)]">
                          {p.codigo}
                        </div>
                        <div className="col-span-2 min-w-0">
                          <p className="text-caption font-bold text-[var(--text-primary)] line-clamp-2 uppercase font-mono tracking-wide">
                            {p.descripcion}
                          </p>
                          {/* Barra de consumo: incurrido + comprometido vs subtotal */}
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex-1 h-1 bg-[var(--border-subtle)] overflow-hidden">
                              <div
                                className={cn(
                                  "h-full transition-[width]",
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
                                "text-caption font-black font-mono",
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
                        <div className="col-span-1 min-w-0 @5xl:text-center text-caption font-bold text-[var(--text-muted)] font-mono">
                          <span className="block @5xl:hidden text-caption font-normal uppercase">Unid.</span>
                          {p.unidad}
                        </div>
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-bold font-mono text-[var(--text-muted)]">
                          <span className="block @5xl:hidden text-caption font-normal uppercase">Cant.</span>
                          {p.cantidad.toLocaleString("es-CL")}
                        </div>
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-bold font-mono text-[var(--text-muted)]">
                          <span className="block @5xl:hidden text-caption font-normal uppercase">P. Unit.</span>
                          {formatCLP(p.precioUnitario)}
                        </div>
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-black font-mono text-[var(--text-primary)]">
                          <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Subtotal</span>
                          {formatCLP(subtotal)}
                        </div>
                        {/* Incurrido: bodega + mano de obra + facturas imputadas */}
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-black font-mono text-[var(--primary)]">
                          <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Incurrido</span>
                          {incurrido > 0 ? (
                            formatCLP(incurrido)
                          ) : (
                            <span className="text-[var(--text-muted)] font-normal">
                              —
                            </span>
                          )}
                        </div>
                        {/* Comprometido: OC aprobada pendiente de recibir */}
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-bold font-mono text-[var(--status-info)]">
                          <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Comprometido</span>
                          {comprometido > 0 ? (
                            formatCLP(comprometido)
                          ) : (
                            <span className="text-[var(--text-muted)] font-normal">
                              —
                            </span>
                          )}
                        </div>
                        {/* Saldo: presupuesto - incurrido - comprometido */}
                        <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-mono font-black">
                          <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Saldo</span>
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
                        <div className="col-span-2 @5xl:col-span-1 flex gap-2 justify-end opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            aria-label={p.itemId ? `Corregir la cantidad de ${p.descripcion}` : `Editar ${p.descripcion}`}
                            title={p.itemId ? "Corregir cantidad" : "Editar detalle (Sin APU)"}
                            onClick={() => {
                              setEditId(p.id);
                              setEditData(p);
                            }}
                            className="p-2 border-2 border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] transition-colors"
                          >
                            <Edit3 size={12} />
                          </button>
                          {p.itemId && (
                            <button
                              aria-label={`Editar el APU de ${p.descripcion}`}
                              title="Editar APU"
                              onClick={() => setPartidaToEditApu(p)}
                              className="p-2 border-2 border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] transition-colors"
                            >
                              <Layers size={12} />
                            </button>
                          )}
                          <button
                            aria-label={`Eliminar ${p.descripcion}`}
                            onClick={() => {
                              const motivo = motivoNoBorrarPartida(p);
                              if (motivo) {
                                toast.error(motivo);
                                return;
                              }
                              toast("¿Eliminar partida?", {
                                description:
                                  "Esta acción no se puede deshacer.",
                                action: {
                                  label: "Eliminar",
                                  onClick: () => deletePartida(p.id),
                                },
                              });
                            }}
                            className="p-2 border-2 border-[var(--status-error)] text-[var(--status-error)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] transition-colors"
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

          {/* Cierre financiero completo + resumen de control de costos */}
          {partidas.length > 0 && (
            <>
              <div className="border-t-2 border-[var(--text-primary)] bg-[var(--bg-elevated)] px-6 py-4 space-y-2 font-mono">
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>Costo directo</span>
                  <span className="text-[var(--text-primary)] font-black">
                    {formatCLP(cierre.costoDirecto)}
                  </span>
                </div>
                {cierre.desglose && (
                  <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                    <span>
                      COSTOS INDIRECTOS ({cierre.costosIndirectos.pct.toLocaleString("es-CL", { maximumFractionDigits: 2 })}%)
                    </span>
                    <span>{formatCLP(cierre.costosIndirectos.monto)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>
                    GASTOS GENERALES ({cierre.gastosGenerales.pct.toLocaleString("es-CL", { maximumFractionDigits: 2 })}%)
                  </span>
                  <span>{formatCLP(cierre.gastosGenerales.monto)}</span>
                </div>
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>IMPREVISTOS ({cierre.imprevistos.pct}%)</span>
                  <span>{formatCLP(cierre.imprevistos.monto)}</span>
                </div>
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>UTILIDAD ({cierre.utilidad.pct}%)</span>
                  <span>{formatCLP(cierre.utilidad.monto)}</span>
                </div>
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest pt-2 mt-2 border-t-2 border-dashed border-[var(--border-default)]">
                  <span>Subtotal neto</span>
                  <span className="text-[var(--text-primary)] font-black">
                    {formatCLP(cierre.subtotalNeto)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest">
                  <span>IVA ({cierre.ivaPct}%)</span>
                  <span>{formatCLP(cierre.montoIva)}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 text-cuerpo font-black text-[var(--text-primary)] pt-2 mt-2 border-t-2 border-[var(--text-primary)]">
                  <span className="uppercase tracking-widest">
                    Total presupuesto
                  </span>
                  <span className="text-[var(--status-success)]">
                    {formatCLP(cierre.totalPresupuesto)}
                  </span>
                </div>
              </div>
              {/* Leyenda columnas para el AdO */}
              <div className="px-6 py-2 flex flex-wrap gap-6 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-muted)]">
                <span>
                  ■ <span className="text-[var(--primary)]">Incurrido</span> =
                  Bodega + RRHH + Facturas imputadas
                </span>
                <span>
                  ■{" "}
                  <span className="text-[var(--status-info)]">
                    Comprometido
                  </span>{" "}
                  = OC aprobada pendiente de recibir
                </span>
                <span>
                  ■ <span className="text-[var(--status-success)]">Saldo</span>{" "}
                  = Presupuesto − Incurrido − Comprometido
                </span>
              </div>
            </>
          )}
        </div>{" "}
        {/* cierre overflow-x-auto */}
      </div>

      <B2BConfirmModal
        abierto={exportPendiente !== null}
        onCerrar={() => setExportPendiente(null)}
        onConfirmar={() => {
          const accion = exportPendiente;
          setExportPendiente(null);
          accion?.();
        }}
        variante="primary"
        titulo="Hay partidas sin precio"
        mensaje={`${textoPartidasSinPrecio(sinPrecio)}. Se exportarán con valor $0 y el total quedará más bajo que el real. ¿Exportar de todos modos?`}
        textoConfirmar="Exportar igual"
        textoCancelar="Volver a revisar"
      />

      {/* MODAL IMPORTAR APU */}
      <B2BModal
        abierto={showImportApu}
        onCerrar={() => setShowImportApu(false)}
        titulo="Catálogo de APUs"
        tamano="md"
      >
        {isLoadingApus ? (
          <div className="text-center py-10 text-[var(--text-secondary)] text-cuerpo">
            Cargando APUs...
          </div>
        ) : apusCatalog.length === 0 ? (
          <div className="text-center py-10 text-[var(--text-secondary)] text-cuerpo">
            No hay APUs en el catálogo.
          </div>
        ) : (
          <div className="grid gap-4">
            {apusCatalog.map((apu) => (
              <div
                key={apu.id}
                className="flex items-center justify-between gap-4 p-4 border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-2 mb-2">
                    <span className="text-caption font-mono text-[var(--text-secondary)] break-all">
                      {apu.codigo}
                    </span>
                    <span className="min-w-0 break-words text-caption font-bold text-[var(--text-primary)]">
                      {apu.descripcion}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-[var(--text-muted)]">
                    <span>Unidad: {apu.unidad}</span>
                    <span>
                      Costo Directo:{" "}
                      <strong className="text-[var(--status-success)]">
                        {formatCLP(apu.costoDirecto)}
                      </strong>
                    </span>
                  </div>
                </div>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  onClick={() => importApu(apu)}
                >
                  Importar
                </B2BButton>
              </div>
            ))}
          </div>
        )}
      </B2BModal>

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
      const cap = claveCapitulo(p.codigo);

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
        nombre: nombreDeCapitulo(cap, partidas),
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
      <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-4">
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
              "min-w-0 p-4 bg-[var(--bg-surface)] border-2 flex flex-col gap-2",
              i === 3 && totalSaldo < 0
                ? "border-[var(--status-error)]"
                : i === 3
                  ? "border-[var(--status-success)]"
                  : "border-[var(--text-primary)]",
            )}
          >
            <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
              {typeof k.label === "function" ? k.label(totalSaldo) : k.label}
            </p>
            <p
              className={cn(
                "text-titulo font-black font-mono tabular-nums break-words",
                k.color,
              )}
            >
              {formatCLP(k.value)}
            </p>
            {"sub" in k && k.sub && (
              <p className="text-caption font-mono text-[var(--text-muted)] uppercase">
                {k.sub}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Tabla por capítulo */}
      <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]">
        <div className="px-6 py-4 border-b-2 border-[var(--text-primary)] bg-[var(--bg-base)]">
          <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
            CONTROL DE COSTOS POR CAPÍTULO — Vista Administrador de Obra
          </p>
        </div>

        {resumen.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-caption font-mono text-[var(--text-muted)] uppercase">
              Sin partidas para analizar.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Header tabla */}
            <div className="hidden @5xl:grid @5xl:min-w-[1100px] @5xl:grid-cols-12 gap-2 px-6 py-2 border-b border-[var(--border-subtle)] text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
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
            <div className="@5xl:min-w-[1100px] divide-y divide-[var(--border-subtle)]">
              {resumen.map((r) => (
                <div
                  key={r.cap}
                  className="grid grid-cols-2 @5xl:grid-cols-12 gap-2 px-4 @5xl:px-6 py-4 tabular-nums hover:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] transition-colors"
                >
                  <div className="col-span-2 @5xl:col-span-3 min-w-0">
                    <p className="text-caption font-black font-mono text-[var(--text-primary)] uppercase">
                      {r.cap}
                    </p>
                    <p className="text-caption font-mono text-[var(--text-muted)] truncate">
                      {r.nombre}
                    </p>
                    {/* Barra de progreso de consumo */}
                    <div className="mt-2 w-full h-1.5 bg-[var(--bg-base)] overflow-hidden">
                      <div
                        className={cn(
                          "h-full transition-[width]",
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
                        "text-caption font-mono font-bold mt-2",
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
                  <div className="col-span-1 min-w-0 @5xl:text-center text-caption font-mono text-[var(--text-muted)]">
                    <span className="block @5xl:hidden text-caption uppercase">Partidas</span>
                    {r.count}
                  </div>
                  <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-mono text-[var(--status-warning)]">
                    <span className="block @5xl:hidden text-caption uppercase text-[var(--text-muted)]">%Ppto.</span>
                    {r.pctPresupuesto.toFixed(1)}%
                  </div>
                  <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-black font-mono text-[var(--text-primary)]">
                    <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Presupuestado</span>
                    {formatCLP(r.presupuestado)}
                  </div>
                  <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-bold font-mono text-[var(--primary)]">
                    <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Incurrido</span>
                    {r.incurrido > 0 ? (
                      formatCLP(r.incurrido)
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </div>
                  <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-bold font-mono text-[var(--status-info)]">
                    <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Comprometido</span>
                    {r.comprometido > 0 ? (
                      formatCLP(r.comprometido)
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </div>
                  <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-black font-mono">
                    <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Saldo</span>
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
            <div className="grid grid-cols-2 @5xl:min-w-[1100px] @5xl:grid-cols-12 gap-2 px-4 @5xl:px-6 py-4 tabular-nums border-t-2 border-[var(--text-primary)] bg-[var(--bg-base)] font-mono">
              <div className="col-span-2 @5xl:col-span-3 text-caption font-black uppercase tracking-widest">
                Total CD
              </div>
              <div className="hidden @5xl:block @5xl:col-span-1" />
              <div className="hidden @5xl:block @5xl:col-span-1 text-right text-caption font-bold text-[var(--status-warning)]">
                100%
              </div>
              <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-black">
                <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Presupuestado</span>
                {formatCLP(total)}
              </div>
              <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-black text-[var(--primary)]">
                <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Incurrido</span>
                {formatCLP(totalIncurrido)}
              </div>
              <div className="col-span-1 @5xl:col-span-2 min-w-0 @5xl:text-right text-caption font-black text-[var(--status-info)]">
                <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Comprometido</span>
                {formatCLP(totalComprometido)}
              </div>
              <div className="col-span-1 min-w-0 @5xl:text-right text-caption font-black">
                <span className="block @5xl:hidden text-caption font-normal uppercase text-[var(--text-muted)]">Saldo</span>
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

      <div className="p-4 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-2 border-[var(--status-warning)] text-[var(--status-warning)] font-mono text-caption uppercase tracking-widest flex items-start gap-4">
        <Info size={16} className="shrink-0 mt-2" />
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
  const itemizado = !!cierre.desglose;
  return (
    <div className="grid gap-4 @4xl:grid-cols-2">
      <EstructuraPrecio cierre={cierre} />
      <B2BPanel relleno="normal" className="flex flex-col gap-4">
        <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Costos indirectos y gastos generales
        </p>
        <p className="text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          {itemizado
            ? "Esta obra tiene separados los costos indirectos de obra (supervisión en terreno, faena, consumos y equipos generales, según el plazo) de los gastos generales de la empresa (oficina central, garantías, seguros y costos financieros)."
            : "Hoy un solo porcentaje fijo del costo directo agrupa los costos indirectos de la obra y los gastos generales de la empresa. Itemízalos por separado: los indirectos dependen del plazo real, no del monto de la obra."}
        </p>
        <a
          href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
          className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
        >
          <Settings2 size={14} aria-hidden />
          {itemizado ? "Editar indirectos y gastos generales" : "Itemizar indirectos y gastos generales"}
        </a>
      </B2BPanel>
    </div>
  );
}

// ─── MAIN PANEL ──────────────────────────────────────────────────────────────
interface Props {
  proyectoId: string | null;
  proyectoNombre?: string;
}

export function PanelPresupuestoMaestro({
  proyectoId,
  proyectoNombre,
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
  const [confirmarExcel, setConfirmarExcel] = useState(false);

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
    const finRepo = finanzasApplicationService;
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
    configuracionEconomicaService
      .getVigente(proyectoId)
      .then((cfg) => {
        if (!cancelado) setConfigEconomica(cfg);
      })
      .catch((error) => {
        // Sin configuración, PDF y Excel siguen desactivados: exportar con los
        // porcentajes por defecto daría un total de contrato falso.
        console.error("[presupuesto] no se pudo cargar la configuración económica", error);
        if (!cancelado) toast.error("No se pudo cargar la configuración económica. Recarga la página para exportar.");
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  const total = partidas.reduce(
    (s, p) => s + (Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0),
    0,
  );

  // Cierre financiero (CD → GG → Imprevistos → Utilidad → IVA).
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
  // Misma definición que la tabla: Presupuesto − Incurrido − Comprometido.
  const saldo = total - incurridoTotal - comprometidoOC;
  // Sin gasto ni compromisos no hay saldo «favorable»: es solo que aún no hay costos.
  const sinCostosRegistrados = incurridoTotal === 0 && comprometidoOC === 0;

  // Avance Financiero: incurrido real / subtotal neto contractual.
  // Medirlo contra el CD puro subvaloraba el % al no incluir el margen del
  // contratista (GG + Imprevistos + Utilidad). Fix C4: 2026-09-28.
  const avanceFinanciero =
    cierre.subtotalNeto > 0
      ? Math.min(100, Math.round((incurridoTotal / cierre.subtotalNeto) * 100))
      : 0;

  const sinPrecioExcel = contarPartidasSinPrecio(partidas);

  const handleExcelExport = async () => {
    setConfirmarExcel(false);
    // Sin la configuración económica el Excel saldría con GG y utilidad por defecto.
    if (configEconomica === null) return;
    setExportingXlsx(true);
    try {
      const { exportarPresupuestoMaestroExcel } =
        await import("@/lib/services/PresupuestoMaestroExcelExporter");
      await exportarPresupuestoMaestroExcel({
        proyectoId: proyectoId ?? "",
        proyectoNombre,
        partidas,
        edps: [], // Los estados de pago viven en Finanzas; el Excel no los incluye (auditoría C5)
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
      <EncabezadoPagina
        icono={Sheet}
        seccion="Estudio y propuesta"
        titulo="Presupuesto maestro"
        descripcion="Partidas APU, costos directos, gastos generales y cierre."
        acciones={
          <>
            <a
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/analisis`}
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <BarChart3 size={14} aria-hidden />
              Análisis
            </a>
            <a
              href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <Settings2 size={14} aria-hidden />
              Indirectos y GG
            </a>
            <B2BButton
              variant="outline"
              icon={Sheet}
              cargando={exportingXlsx}
              onClick={() => {
                if (sinPrecioExcel > 0) setConfirmarExcel(true);
                else void handleExcelExport();
              }}
              disabled={partidas.length === 0 || configEconomica === null}
              title={
                configEconomica === null
                  ? "Cargando gastos generales y utilidad de la obra…"
                  : "Exporta el presupuesto y el control de costos por partida. Los estados de pago se ven y exportan desde Finanzas."
              }
            >
              {exportingXlsx ? "Generando…" : "Exportar Excel"}
            </B2BButton>
          </>
        }
      >
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div>
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Presupuesto total (con cierre)
            </p>
            <p className="whitespace-nowrap font-mono text-titulo font-bold tabular-nums leading-none text-[var(--text-primary)]">
              {formatCLP(presupuestoTotalReal)}
            </p>
          </div>
          <div className="min-w-[12rem]">
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Avance financiero · {avanceFinanciero}%
            </p>
            <div className="h-1.5 w-full overflow-hidden bg-[var(--border-subtle)]">
              <motion.div
                className="h-full bg-[var(--text-primary)]"
                animate={{ width: `${avanceFinanciero}%` }}
                transition={{ duration: 0.7 }}
              />
            </div>
          </div>
        </div>
      </EncabezadoPagina>

      <B2BConfirmModal
        abierto={confirmarExcel}
        onCerrar={() => setConfirmarExcel(false)}
        onConfirmar={handleExcelExport}
        variante="primary"
        titulo="Hay partidas sin precio"
        mensaje={`${textoPartidasSinPrecio(sinPrecioExcel)}. Se exportarán con valor $0 y el total quedará más bajo que el real. ¿Exportar de todos modos?`}
        textoConfirmar="Exportar igual"
        textoCancelar="Volver a revisar"
      />

      {/* Costo real ejecutado — Presupuestado vs. Incurrido (Bodega + RRHH + Facturas) */}
      <div className="grid grid-cols-1 @md:grid-cols-2 @5xl:grid-cols-4 gap-4">
        <div className="min-w-0 p-6 bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-col">
          <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Presupuestado
          </p>
          <p className="text-titulo @xl:text-titulo @7xl:text-titulo tabular-nums whitespace-nowrap font-black text-[var(--text-primary)] font-mono mt-auto">
            {formatCLP(total)}
          </p>
        </div>

        <div className="min-w-0 p-6 bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-col">
          <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Incurrido Real
          </p>
          <p className="text-titulo @xl:text-titulo @7xl:text-titulo tabular-nums whitespace-nowrap font-black text-[var(--text-primary)] font-mono mt-auto">
            {formatCLP(incurridoTotal)}
          </p>
          <p className="text-caption text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
            Bodega + RRHH + Facturas
          </p>
        </div>

        <div className="min-w-0 p-6 bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-col">
          <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Comprometido (OC)
          </p>
          <p className="text-titulo @xl:text-titulo @7xl:text-titulo tabular-nums whitespace-nowrap font-black text-[var(--text-primary)] font-mono mt-auto">
            {formatCLP(comprometidoOC)}
          </p>
          <p className="text-caption text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
            Excl. Incurrido
          </p>
          {resumenCostos.ocsEnOtraMoneda > 0 && (
            <p className="text-caption text-[var(--status-warning)] mt-2">
              Sin contar {resumenCostos.ocsEnOtraMoneda} OC en UF o dólares
            </p>
          )}
        </div>

        <div
          className={cn(
            "min-w-0 p-6 flex flex-col border bg-[var(--bg-surface)]",
            sinCostosRegistrados
              ? "border-[var(--border-default)]"
              : saldo < 0
                ? "border-[var(--status-error)]"
                : "border-[var(--status-success)]",
          )}
        >
          <p className="text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 font-mono">
            Saldo por gastar
          </p>
          <p
            className={cn(
              "text-titulo @xl:text-titulo @7xl:text-titulo tabular-nums whitespace-nowrap font-black font-mono mt-auto",
              sinCostosRegistrados
                ? "text-[var(--text-primary)]"
                : saldo < 0
                  ? "text-[var(--status-error)]"
                  : "text-[var(--status-success)]",
            )}
          >
            {saldo < 0 ? "−" : ""}
            {formatCLP(Math.abs(saldo))}
          </p>
          {sinCostosRegistrados && (
            <p className="text-caption text-[var(--text-muted)] mt-2 uppercase font-mono tracking-widest">
              Sin costos registrados aún
            </p>
          )}
        </div>
      </div>

      {/* Tabs — Partidas CD → Resumen Capítulos → Pie */}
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
          label="Costo directo por capítulo"
          icon={BarChart3}
          active={activeTab === "resumen"}
          onClick={() => setActiveTab("resumen")}
        />
        <TabButton
          id="pie"
          label="Indirectos, GG y cierre"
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
