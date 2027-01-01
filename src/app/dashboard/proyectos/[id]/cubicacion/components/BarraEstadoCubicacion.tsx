"use client";

import { formatNumeroDecimal } from "@/lib/formato/moneda";
import type { TotalCubicacion } from "@/lib/engines/cubicacionEngine";

/** Barra de fórmula de la planilla de cubicación. */
export function BarraFormulaCubicacion({
  formulaSeleccionada,
}: {
  formulaSeleccionada: string;
}) {
  return (
    <div className="flex h-8 shrink-0 items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-2">
      <div className="flex w-8 shrink-0 items-center justify-center border-r border-[var(--border-default)] font-serif text-caption font-bold italic text-[var(--text-muted)]">
        fx
      </div>
      <div className="min-w-0 flex-1 truncate px-2 font-mono text-caption text-[var(--text-secondary)]">
        {formulaSeleccionada ||
          "Seleccione una fila para ver su fórmula de cálculo…"}
      </div>
    </div>
  );
}

/** Pie de totales de la planilla de cubicación. */
export function BarraEstadoCubicacion({
  registros,
  total,
}: {
  registros: number;
  total: TotalCubicacion;
}) {
  return (
    <div className="flex h-7 shrink-0 items-center justify-between gap-4 overflow-x-auto border-t border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-1 text-caption text-[var(--text-muted)] [&>div]:shrink-0">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 bg-[var(--status-success)]" aria-hidden />
          Listo
        </span>
        <span>Registros: {registros}</span>
      </div>
      <div className="flex items-center gap-4 font-mono font-bold">
        {total.subtotalesPorUnidad && total.subtotalesPorUnidad.length > 1 ? (
          // Con unidades distintas no hay un total único: se muestra cada una.
          total.subtotalesPorUnidad.map((u) => (
            <span key={u.unidad}>
              {u.unidad}: {formatNumeroDecimal(u.cantidadNeta, 2)}
              <span className="font-normal text-[var(--text-muted)]">
                {" "}(c/m {formatNumeroDecimal(u.cantidadCompra, 2)})
              </span>
            </span>
          ))
        ) : (
          <>
            <span>
              {total.unidad}: {formatNumeroDecimal(total.subtotalNeto, 2)}
            </span>
            <span>{formatNumeroDecimal(total.mermaPromedio, 0)} % merma</span>
            <span className="text-[var(--text-primary)]">
              Total c/m: {formatNumeroDecimal(total.totalConMerma, 2)}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
