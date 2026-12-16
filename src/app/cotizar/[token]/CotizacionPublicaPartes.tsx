"use client";

import React from "react";
import { Truck, Clock, CreditCard } from "lucide-react";
import { formatCLP } from "@/lib/formato";
import { B2BPanel } from "@/components/b2b";

export interface ItemCotizacionForm {
  itemSolicitudId: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  cantidadDisponible: number;
  observaciones: string;
}

interface TablaItemsCotizacionProps {
  items: ItemCotizacionForm[];
  totalNeto: number;
  onPrecioChange: (index: number, valorStr: string) => void;
  onObsChange: (index: number, valor: string) => void;
}

export function TablaItemsCotizacion({
  items,
  totalNeto,
  onPrecioChange,
  onObsChange,
}: TablaItemsCotizacionProps) {
  return (
    <B2BPanel relleno="normal">
      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
        1. Ítems Requeridos ({items.length})
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-[10px] uppercase font-mono text-[var(--text-muted)]">
              <th className="py-2 px-3">Descripción</th>
              <th className="py-2 px-3 text-right">Cant. Solicitada</th>
              <th className="py-2 px-3">Unidad</th>
              <th className="py-2 px-3 text-right w-36">Precio Unit. Neto ($)</th>
              <th className="py-2 px-3 text-right w-36">Subtotal Neto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {items.map((it, idx) => {
              const subtotal = it.precioUnitario * it.cantidadDisponible;
              return (
                <tr key={it.itemSolicitudId} className="hover:bg-[var(--bg-elevated)]">
                  <td className="py-3 px-3">
                    <span className="font-medium text-[var(--text-primary)] block">
                      {it.descripcion}
                    </span>
                    <input aria-label="Observación técnica o marca (opcional)"
                      type="text"
                      placeholder="Observación técnica o marca (opcional)"
                      value={it.observaciones}
                      onChange={(e) => onObsChange(idx, e.target.value)}
                      style={{ background: "var(--bg-surface)" }}
                      className="mt-1 w-full text-[10.5px] px-2 py-1 border border-[var(--border-subtle)] text-[var(--text-secondary)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[var(--text-primary)]">
                    {it.cantidad}
                  </td>
                  <td className="py-3 px-3 font-mono text-[var(--text-muted)]">
                    {it.unidad}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={it.precioUnitario > 0 ? it.precioUnitario.toLocaleString("es-CL") : ""}
                      onChange={(e) => onPrecioChange(idx, e.target.value)}
                      style={{ background: "var(--bg-surface)" }}
                      className="w-full text-right font-mono text-xs px-2 py-1.5 border border-[var(--border-default)] text-[var(--text-primary)] font-bold focus:outline-none focus:border-[var(--primary)]"
                    />
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-[var(--text-primary)]">
                    {formatCLP(subtotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <td colSpan={4} className="py-3 px-3 text-right text-xs font-bold text-[var(--text-primary)] uppercase">
                Total Neto Cotizado:
              </td>
              <td className="py-3 px-3 text-right font-mono font-bold text-sm text-[var(--primary)]">
                {formatCLP(totalNeto)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </B2BPanel>
  );
}

interface CondicionesOfertaProps {
  plazoEntregaDias: number;
  validezOfertaDias: number;
  formaPago: string;
  notas: string;
  onPlazoChange: (val: number) => void;
  onValidezChange: (val: number) => void;
  onFormaPagoChange: (val: string) => void;
  onNotasChange: (val: string) => void;
}

export function CondicionesOfertaForm({
  plazoEntregaDias,
  validezOfertaDias,
  formaPago,
  notas,
  onPlazoChange,
  onValidezChange,
  onFormaPagoChange,
  onNotasChange,
}: CondicionesOfertaProps) {
  return (
    <B2BPanel relleno="normal">
      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
        2. Condiciones de la Oferta
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="cotizacion-publica-partes-plazo-de-entrega-dias" className="block text-[10px] uppercase font-mono text-[var(--text-muted)] mb-1">
            <Truck className="w-3 h-3 inline mr-1 text-[var(--primary)]" />
            Plazo de Entrega (días)
          </label>
          <input id="cotizacion-publica-partes-plazo-de-entrega-dias"
            type="number"
            min="1"
            max="180"
            value={plazoEntregaDias}
            onChange={(e) => onPlazoChange(parseInt(e.target.value, 10) || 1)}
            style={{ background: "var(--bg-surface)" }}
            className="w-full px-3 py-2 text-xs border border-[var(--border-default)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--primary)]"
            required
          />
        </div>

        <div>
          <label htmlFor="cotizacion-publica-partes-validez-de-oferta-dias" className="block text-[10px] uppercase font-mono text-[var(--text-muted)] mb-1">
            <Clock className="w-3 h-3 inline mr-1 text-[var(--primary)]" />
            Validez de Oferta (días)
          </label>
          <input id="cotizacion-publica-partes-validez-de-oferta-dias"
            type="number"
            min="1"
            max="120"
            value={validezOfertaDias}
            onChange={(e) => onValidezChange(parseInt(e.target.value, 10) || 1)}
            style={{ background: "var(--bg-surface)" }}
            className="w-full px-3 py-2 text-xs border border-[var(--border-default)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--primary)]"
            required
          />
        </div>

        <div>
          <label htmlFor="cotizacion-publica-partes-forma-de-pago" className="block text-[10px] uppercase font-mono text-[var(--text-muted)] mb-1">
            <CreditCard className="w-3 h-3 inline mr-1 text-[var(--primary)]" />
            Forma de Pago
          </label>
          <input id="cotizacion-publica-partes-forma-de-pago"
            type="text"
            value={formaPago}
            onChange={(e) => onFormaPagoChange(e.target.value)}
            style={{ background: "var(--bg-surface)" }}
            className="w-full px-3 py-2 text-xs border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            placeholder="ej. 30 días contra factura"
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="cotizacion-publica-partes-notas-observaciones-adicionales" className="block text-[10px] uppercase font-mono text-[var(--text-muted)] mb-1">
          Notas / Observaciones adicionales
        </label>
        <textarea id="cotizacion-publica-partes-notas-observaciones-adicionales"
          rows={3}
          value={notas}
          onChange={(e) => onNotasChange(e.target.value)}
          style={{ background: "var(--bg-surface)" }}
          placeholder="Indique si incluye flete, lugar de entrega, garantías u otras condiciones..."
          className="w-full px-3 py-2 text-xs border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
        />
      </div>
    </B2BPanel>
  );
}
