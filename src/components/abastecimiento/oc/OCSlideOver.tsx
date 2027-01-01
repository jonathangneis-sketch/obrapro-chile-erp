"use client";

import React from "react";
import { toast } from "sonner";
import { FileText, CheckCircle, XCircle, Download, PackageCheck, AlertTriangle, Send } from "lucide-react";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { OCStatusBadge } from "./OCStatusBadge";
import type { OrdenCompra } from "@/types/abastecimiento";
import { usePermissions } from "@/hooks/usePermissions";
import { printOC } from "@/lib/utils/ocPrint";
import { B2BButton, B2BModal, B2BPanel } from "@/components/b2b";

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

  if (!oc) return null;

  const descargarPdf = () => {
    if (!printOC(oc, nombreProyecto)) {
      toast.error("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.");
    }
  };

  return (
    <B2BModal
      abierto={isOpen}
      onCerrar={onClose}
      variante="lateral"
      tamano="md"
      titulo={
        <span className="flex flex-wrap items-center gap-2 break-all">
          {oc.numero || "OC en Borrador"}
          <OCStatusBadge estado={oc.estado} />
        </span>
      }
      descripcion={
        <span className="break-words">
          Emitida el {formatFechaCL(oc.creadoEn, "N/A")}
          {oc.proveedorNombre ? ` · ${oc.proveedorNombre}` : ""}
        </span>
      }
      claseCuerpo="space-y-6"
      pie={
        <>
          <B2BButton variant="ghost" icon={Download} onClick={descargarPdf} className="mr-auto" aria-label="Descargar PDF">
            <span className="hidden sm:inline">Descargar PDF</span>
          </B2BButton>
          {puedeAnularOC && onAnular && (
            <B2BButton variant="peligro" icon={XCircle} onClick={() => onAnular(oc.id)}>
              Anular
            </B2BButton>
          )}
          {oc.estado === "BORRADOR" && puedeAprobarOC && onEnviarAprobacion && (
            <B2BButton variant="primary" icon={Send} onClick={() => onEnviarAprobacion(oc.id)}>
              Enviar a aprobación
            </B2BButton>
          )}
          {oc.estado === "APROBADA" && puedeAprobarOC && onMarcarEnviada && (
            <B2BButton variant="outline" icon={Send} onClick={() => onMarcarEnviada(oc.id)}>
              Marcar enviada al proveedor
            </B2BButton>
          )}
          {ESTADOS_RECEPCIONABLES.includes(oc.estado) && puedeAprobarOC && (
            <B2BButton variant="primary" icon={PackageCheck} onClick={() => onRecepcionar?.(oc)}>
              Recepcionar
            </B2BButton>
          )}
          {oc.estado === "PENDIENTE_APROBACION" && puedeAprobarOC && (
            <>
              <B2BButton variant="peligro" icon={XCircle} onClick={() => onRechazar?.(oc.id)}>
                Rechazar
              </B2BButton>
              <B2BButton variant="primary" icon={CheckCircle} onClick={() => onAprobar?.(oc.id)}>
                Aprobar
              </B2BButton>
            </>
          )}
        </>
      }
    >
      {oc.tieneDesviacion && (
        <div className="flex gap-2 p-4 border border-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]">
          <AlertTriangle size={16} className="text-[var(--status-warning)] shrink-0 mt-2" />
          <div>
            <div className="text-caption font-bold text-[var(--status-warning)] uppercase tracking-wider">Desviación presupuestaria</div>
            <div className="text-cuerpo text-[var(--text-primary)] mt-2">
              {oc.mensajeDesviacion || "La OC supera el presupuesto de al menos una partida."}
            </div>
          </div>
        </div>
      )}

      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <B2BPanel relleno="compacto">
          <div className="text-caption font-semibold text-[var(--text-muted)] uppercase tracking-wider">Monto Total (con IVA)</div>
          <div className="text-titulo font-bold text-[var(--text-primary)] mt-2 tabular-nums break-words">
            {formatearMonto(oc.total ?? 0, oc.moneda ?? "CLP")}
          </div>
          <div className="text-caption text-[var(--text-muted)] mt-2">
            Neto {formatearMonto(oc.subtotal ?? 0, oc.moneda ?? "CLP")} · IVA {formatearMonto(oc.iva ?? 0, oc.moneda ?? "CLP")}
          </div>
        </B2BPanel>
        <B2BPanel relleno="compacto">
          <div className="text-caption font-semibold text-[var(--text-muted)] uppercase tracking-wider">Proyecto</div>
          <div className="text-cuerpo text-[var(--text-primary)] mt-2 truncate">
            {nombreProyecto || oc.proyectoId || "—"}
          </div>
          <div className="text-caption text-[var(--text-muted)] mt-2">
            Pago: {oc.condicionesPago || "—"} · Entrega: {formatFechaCL(oc.fechaEntregaEsperada)}
          </div>
        </B2BPanel>
      </div>

      {/* Ítems */}
      <div>
        <h3 className="text-cuerpo font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
          <FileText size={16} className="text-[var(--primary)]" />
          Ítems de la Orden
        </h3>
        <B2BPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-cuerpo">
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
        </B2BPanel>
      </div>
    </B2BModal>
  );
}
