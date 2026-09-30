"use client";

import React from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import { X, FileText, CheckCircle, XCircle, Download, PackageCheck } from "lucide-react";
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
}

export function OCSlideOver({ oc, isOpen, onClose, onAprobar, onRechazar, onRecepcionar }: Props) {
  const { canWrite } = usePermissions();
  const puedeAprobarOC = canWrite("abastecimiento");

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
            className="fixed top-0 right-0 h-screen w-full sm:w-[500px] lg:w-[40%] bg-[var(--bg-elevated)] border-l border-[var(--border-default)] z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-[var(--border-default)]">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                  {oc.numero || "OC en Borrador"}
                  <OCStatusBadge estado={oc.estado} />
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Emitida el {oc.creadoEn ? format(new Date(oc.creadoEn), "dd 'de' MMMM, yyyy", { locale: es }) : "N/A"}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {/* Resumen */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border-subtle)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Monto Total</div>
                  <div className="text-lg font-bold text-[var(--text-primary)] mt-1">
                    ${oc.total?.toLocaleString("es-CL")}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border-subtle)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Proyecto</div>
                  <div className="text-sm text-[var(--text-primary)] mt-1 truncate">
                    {oc.proyectoId}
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
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[var(--bg-subtle)]">
                        <tr>
                          <th className="p-2 font-semibold text-[var(--text-secondary)]">Descripción</th>
                          <th className="p-2 font-semibold text-[var(--text-secondary)] text-right">Cant.</th>
                          <th className="p-2 font-semibold text-[var(--text-secondary)] text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {oc.items?.map((item, idx) => (
                          <tr key={idx}>
                            <td className="p-2 text-[var(--text-primary)] truncate max-w-[200px]">{item.descripcion}</td>
                            <td className="p-2 text-[var(--text-secondary)] text-right">{item.cantidad} {item.unidad}</td>
                            <td className="p-2 font-medium text-[var(--text-primary)] text-right">${item.total?.toLocaleString("es-CL")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 sm:p-6 border-t border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
              <button
                onClick={() => printOC(oc)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <Download size={16} />
                <span className="hidden sm:inline">Descargar PDF</span>
              </button>

              <div className="flex items-center gap-2">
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
                      className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-[var(--bg-surface)] bg-[var(--status-success)] hover:brightness-110 rounded-lg transition-colors shadow-sm"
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
