"use client";

import { AlertTriangle, Package, Search } from "lucide-react";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BEmptyState, B2BLoadingState } from "@/components/b2b/B2BStates";
import { cn } from "@/lib/utils";
import { formatNumeroDecimal } from "@/lib/formato/moneda";
import type { AlertaBodega, ItemBodega } from "@/types/bodega";

interface Props {
  items: ItemBodega[];
  alertas: AlertaBodega[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
}

const COLUMNAS = [
  { id: "codigo", label: "Código", alineacion: "text-left" },
  { id: "descripcion", label: "Descripción", alineacion: "text-left" },
  { id: "unidad", label: "Unidad", alineacion: "text-center" },
  { id: "minimo", label: "Mínimo", alineacion: "text-right" },
  { id: "stock", label: "Stock actual", alineacion: "text-right" },
] as const;

/**
 * Tabla de inventario del pañol. El stock se muestra con el formateador
 * canónico para no mezclar coma y punto según la pantalla; la alerta se marca
 * con icono y etiqueta, no solo con color.
 */
export function TablaInventarioBodega({
  items,
  alertas,
  loading,
  search,
  onSearchChange,
}: Props) {
  const alertaIds = new Set(alertas.map((a) => a.itemId));
  const termino = search.trim().toLowerCase();
  const filtrados = items.filter(
    (item) =>
      contieneTexto(item.nombre, termino) ||
      (item.recursoCodigo ?? item.id).toLowerCase().includes(termino),
  );

  return (
    <B2BPanel>
      <div className="flex flex-col gap-4 border-b border-[var(--border-default)] p-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-cuerpo font-bold text-[var(--text-primary)]">
            <Package size={16} aria-hidden className="text-[var(--primary)]" />
            Inventario de materiales
          </h2>
          <p className="mt-2 text-caption text-[var(--text-secondary)]">
            Stock actual contra el mínimo operativo del proyecto.
          </p>
        </div>
        <div className="w-full @2xl:w-72">
          <B2BInput
            icon={Search}
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar material o código"
            aria-label="Buscar material o código"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)]">
              {COLUMNAS.map((columna) => (
                <th
                  key={columna.id}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-6 py-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]",
                    columna.alineacion,
                  )}
                >
                  {columna.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {loading && (
              <tr>
                <td colSpan={COLUMNAS.length}>
                  <B2BLoadingState mensaje="Cargando inventario" />
                </td>
              </tr>
            )}

            {!loading && filtrados.length === 0 && (
              <tr>
                <td colSpan={COLUMNAS.length}>
                  <B2BEmptyState
                    titulo={termino ? "Sin coincidencias" : "Pañol sin materiales"}
                    detalle={
                      termino
                        ? "Prueba con otro nombre o código de recurso."
                        : "Registra una entrada para empezar a controlar el stock."
                    }
                  />
                </td>
              </tr>
            )}

            {!loading &&
              filtrados.map((item) => {
                const critico = alertaIds.has(item.id);
                return (
                  <tr
                    key={item.id}
                    className="group transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-mono text-caption text-[var(--text-muted)]">
                      {item.recursoCodigo ?? "—"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-caption font-semibold text-[var(--text-primary)]">
                        {item.nombre}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.categoria && (
                          <span className="text-caption text-[var(--text-muted)]">
                            {item.categoria}
                          </span>
                        )}
                        {critico && (
                          <B2BBadge tono="alerta">Bajo mínimo</B2BBadge>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <B2BBadge tono="neutro">{item.unidad}</B2BBadge>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-mono text-caption tabular-nums text-[var(--text-muted)]">
                      {formatNumeroDecimal(item.stockCritico, 2)}
                    </td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-6 py-4 text-right font-mono text-caption font-bold tabular-nums",
                        critico
                          ? "text-[var(--status-error)]"
                          : "text-[var(--text-primary)]",
                      )}
                    >
                      <span className="inline-flex items-center gap-2">
                        {critico && (
                          <AlertTriangle size={13} aria-hidden />
                        )}
                        {formatNumeroDecimal(item.stockActual, 2)}
                      </span>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </B2BPanel>
  );
}
