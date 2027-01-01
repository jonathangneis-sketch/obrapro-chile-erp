"use client";

import React from "react";
import { Eye, Clock } from "lucide-react";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { OCStatusBadge } from "./OCStatusBadge";
import type { OrdenCompra } from "@/types/abastecimiento";
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface Props {
  ordenes: OrdenCompra[];
  loading: boolean;
  onSelectOC: (oc: OrdenCompra) => void;
  /** id de proyecto → nombre, para no mostrar el id crudo de Firestore. */
  nombresProyecto?: Record<string, string>;
}

export function DataGridOC({ ordenes, loading, onSelectOC, nombresProyecto }: Props) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 bg-[var(--bg-subtle)] rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!ordenes || ordenes.length === 0) {
    return (
      <div className="py-16 text-center border-2 border-dashed border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)]">
        <div className="w-14 h-14 mx-auto mb-4 bg-[var(--bg-relleno)] text-[var(--text-muted)] rounded-full flex items-center justify-center">
          <Clock size={26} aria-hidden />
        </div>
        <h3 className="text-titulo font-bold text-[var(--text-primary)]">No hay órdenes de compra</h3>
        <p className="text-[var(--text-secondary)] mt-2 max-w-sm mx-auto">
          No encontramos órdenes que coincidan con los filtros seleccionados.
        </p>
      </div>
    );
  }

  return (
    <B2BPanel className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left border-collapse">
        <thead>
          <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Correlativo</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Estado</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider hidden md:table-cell">Proyecto</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider hidden lg:table-cell">Proveedor</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Fecha</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider text-right">Monto</th>
            <th className="p-4 text-caption font-semibold text-[var(--text-secondary)] uppercase tracking-wider text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {ordenes.map((oc) => (
            <tr
              key={oc.id}
              className="hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer group"
              onClick={() => onSelectOC(oc)}
            >
              <td className="p-4 text-cuerpo font-medium text-[var(--text-primary)] whitespace-nowrap">
                {oc.numero || "Borrador"}
              </td>
              <td className="p-4">
                <OCStatusBadge estado={oc.estado} />
              </td>
              <td className="p-4 text-cuerpo text-[var(--text-secondary)] hidden md:table-cell truncate max-w-[150px]">
                {nombresProyecto?.[oc.proyectoId] ?? (oc.proyectoId || "—")}
              </td>
              <td className="p-4 text-cuerpo text-[var(--text-secondary)] hidden lg:table-cell truncate max-w-[200px]">
                {oc.proveedorNombre || "—"}
              </td>
              <td className="p-4 text-cuerpo text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                {formatFechaCL(oc.creadoEn, "N/A")}
              </td>
              <td className="p-4 text-cuerpo font-bold text-[var(--text-primary)] text-right whitespace-nowrap tabular-nums">
                {formatearMonto(oc.total ?? 0, oc.moneda ?? "CLP")}
              </td>
              <td className="p-4 text-right">
                <button
                  aria-label={`Ver detalle de ${oc.numero || "la OC"}`}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary-muted)] rounded-md transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectOC(oc);
                  }}
                >
                  <Eye size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </B2BPanel>
  );
}
