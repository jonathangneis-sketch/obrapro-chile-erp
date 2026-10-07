"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { X, FileText, CheckCircle, XCircle, Download, PackageCheck, AlertTriangle, Send } from "lucide-react";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { OCStatusBadge } from "./OCStatusBadge";
import type { OrdenCompra } from "@/types/abastecimiento";
import { usePermissions } from "@/hooks/usePermissions";
import { printOC } from "@/lib/utils/ocPrint";

/** Estados desde los que la OC admite recepción de mercadería (ver TRANSICIONES_OC). */
const ESTADOS_RECEPCIONABLES: OrdenCompra["estado"][] = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
];

interface Props {
  oc: OrdenCompra | null;
  isOpen: boolean;
  onClose: () => void;
  onAprobar?: (id: string) => void;
  onRechazar?: (id: string) => void;
  /** Abre el flujo de recepción de mercadería (RecepcionOCModal) para esta OC. */
  onRecepcionar?: (oc: OrdenCompra) => void;
  /** BORRADOR → PENDIENTE_APROBACION (las OC generadas desde una cotización nacen en borrador). */
  onEnviarAprobacion?: (id: string) => void;
  /** APROBADA → ENVIADA (la OC ya se despachó al proveedor). */
  onMarcarEnviada?: (id: string) => void;
  /** Anula una OC que aún no recibió material (BORRADOR/APROBADA/ENVIADA). */
  onAnular?: (id: string) => void;
  /** Nombre del proyecto de la OC (si no se entrega se muestra el id). */
  nombreProyecto?: string;
}

export function OCSlideOver({
  oc,
  isOpen,
  onClose,
  onAprobar,
  onRechazar,
  onRecepcionar,
  onEnviarAprobacion,
  onMarcarEnviada,
  onAnular,
  nombreProyecto,
}: Props) {
  const { canWrite } = usePermissions();
  const puedeAprobarOC = canWrite("abastecimiento");
  // Anular con material ya recibido deja el costo incurrido sin respaldo (el
  // compromiso se revierte completo): solo se ofrece mientras no se ha recibido nada.
  const sinRecepciones = !oc?.items?.some((i) => (i.cantidadRecibidaAcumulada ?? 0) > 0);
  const puedeAnularOC =
    puedeAprobarOC &&
    sinRecepciones &&
    (oc?.estado === "BORRADOR" || oc?.estado === "APROBADA" || oc?.estado === "ENVIADA");

  return (
    <AnimatePresence>
      {isOpen && oc && (
        <>
          {/* Backdrop (solo visible en pantallas menores donde actúa más como modal, aunque en este patrón el slideover a veces no tiene backdrop) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[color-mix(in_srgb,var(--ink)_20%,transparent)] z-40 lg:bg-transparent"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: "100%", boxShadow: "none" }}
            animate={{ x: 0, boxShadow: "-10px 0 30px rgba(0,0,0,0.1)" }}
            exit={{ x: "100%", boxShadow: "none" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 bottom-[calc(76px+env(safe-area-inset-bottom))] lg:bottom-0 w-full sm:w-[500px] lg:w-[40%] lg:min-w-[500px] lg:max-w-[720px] bg-[var(--bg-elevated)] border-l border-[var(--border-default)] z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-[var(--border-default)]">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-2 break-all">
                  {oc.numero || "OC en Borrador"}
                  <OCStatusBadge estado={oc.estado} />
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1 break-words">
                  Emitida el {formatFechaCL(oc.creadoEn, "N/A")}
                  {oc.proveedorNombre ? ` · ${oc.proveedorNombre}` : ""}
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="Cerrar detalle"
                className="p-2 shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {oc.tieneDesviacion && (
                <div className="flex gap-2 p-3 rounded-lg border border-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]">
                  <AlertTriangle size={16} className="text-[var(--status-warning)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[var(--status-warning)] uppercase tracking-wider">Desviación presupuestaria</div>
                    <div className="text-sm text-[var(--text-primary)] mt-1">
                      {oc.mensajeDesviacion || "La OC supera el presupuesto de al menos una partida."}
                    </div>
                  </div>
                </div>
              )}

              {/* Resumen */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border-subtle)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Monto Total (con IVA)</div>
                  <div className="text-lg font-bold text-[var(--text-primary)] mt-1 tabular-nums break-words">
                    {formatearMonto(oc.total ?? 0, oc.moneda ?? "CLP")}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Neto {formatearMonto(oc.subtotal ?? 0, oc.moneda ?? "CLP")} · IVA {formatearMonto(oc.iva ?? 0, oc.moneda ?? "CLP")}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border-subtle)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Proyecto</div>
                  <div className="text-sm text-[var(--text-primary)] mt-1 truncate">
                    {nombreProyecto || oc.proyectoId || "—"}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Pago: {oc.condicionesPago || "—"} · Entrega: {formatFechaCL(oc.fechaEntregaEsperada)}
                  </div>
                </div>
              </div>

              {/* Ítems */}
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                  <FileText size={16} className="text-[var(--primary)]" />
                  Ítems de la Orden
                </h3>
                <div className="border border-[var(--border-subtle)] rounded-lg overflow-hidden bg-[var(--bg-surface)]">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="bg-[var(--bg-subtle)]">
                        <tr>
                          <th className="p-2 font-semibold text-[var(--text-secondary)]">Descripción</th>
                          <th className="p-2 font-semibold text-[var(--text-secondary)] text-right">Cant.</th>
                          <th className="p-2 font-semibold text-[var(--text-secondary)] text-right">Recibido</th>
                          <th className="p-2 font-semibold text-[var(--text-secondary)] text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {oc.items?.map((item, idx) => (
                          <tr key={idx}>
                            <td className="p-2 text-[var(--text-primary)] truncate max-w-[200px]" title={item.descripcion}>{item.descripcion}</td>
                            <td className="p-2 text-[var(--text-secondary)] text-right whitespace-nowrap tabular-nums">{item.cantidad} {item.unidad}</td>
                            <td className="p-2 text-[var(--text-secondary)] text-right whitespace-nowrap tabular-nums">{item.cantidadRecibidaAcumulada ?? 0}</td>
                            <td className="p-2 font-medium text-[var(--text-primary)] text-right whitespace-nowrap tabular-nums">{formatearMonto(item.total ?? 0, oc.moneda ?? "CLP")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 sm:p-6 border-t border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => {
                  if (!printOC(oc, nombreProyecto)) {
                    toast.error("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.");
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <Download size={16} />
                <span className="hidden sm:inline">Descargar PDF</span>
              </button>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                {puedeAnularOC && onAnular && (
                  <button
                    onClick={() => onAnular(oc.id)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-lg transition-colors"
                  >
                    <XCircle size={16} />
                    Anular
                  </button>
                )}
                {oc.estado === "BORRADOR" && puedeAprobarOC && onEnviarAprobacion && (
                  <button
                    onClick={() => onEnviarAprobacion(oc.id)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--text-inverse)] bg-[var(--primary)] hover:brightness-110 rounded-lg transition-colors"
                  >
                    <Send size={16} />
                    Enviar a aprobación
                  </button>
                )}
                {oc.estado === "APROBADA" && puedeAprobarOC && onMarcarEnviada && (
                  <button
                    onClick={() => onMarcarEnviada(oc.id)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Send size={16} />
                    Marcar enviada al proveedor
                  </button>
                )}
                {ESTADOS_RECEPCIONABLES.includes(oc.estado) && puedeAprobarOC && (
                  <button
                    onClick={() => onRecepcionar?.(oc)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--primary)] bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <PackageCheck size={16} />
                    Recepcionar
                  </button>
                )}
                {oc.estado === "PENDIENTE_APROBACION" && puedeAprobarOC && (
                  <>
                    <button
                      onClick={() => onRechazar?.(oc.id)}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-lg transition-colors"
                    >
                      <XCircle size={16} />
                      Rechazar
                    </button>
                    <button
                      onClick={() => onAprobar?.(oc.id)}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--text-inverse)] bg-[var(--status-success)] hover:brightness-110 rounded-lg transition-colors shadow-sm"
                    >
                      <CheckCircle size={16} />
                      Aprobar
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
