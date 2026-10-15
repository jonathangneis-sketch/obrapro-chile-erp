"use client";

import React from "react";
import { Estado } from "@/components/portal/ui";
import { fechaCorta, hora } from "@/lib/portal/fechas";
import { codigoLegible, etiquetaMarca, type MarcaVista } from "./marcas";

/**
 * Comprobante de una marca: fecha, hora, tipo, obra y código de verificación.
 * El trabajador debe poder ver sus marcas; el código es el mismo que ve RRHH en el panel.
 */
export function ComprobanteMarca({ marca }: { marca: MarcaVista }) {
  return (
    <article className="px-4 py-3" aria-label={`${etiquetaMarca(marca.tipo)} a las ${hora(marca.timestamp)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-[var(--pt-text)]">{etiquetaMarca(marca.tipo)}</p>
          <p className="mt-0.5 text-[13px] text-[var(--pt-text-muted)]">
            {fechaCorta(marca.timestamp)} · {marca.obra ?? "Obra no registrada"}
          </p>
        </div>
        <p className="shrink-0 font-mono text-[24px] font-bold leading-none text-[var(--pt-text)] pt-num">{hora(marca.timestamp)}</p>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <p className="text-[13px] text-[var(--pt-text-muted)]">
          Código{" "}
          <span className="font-mono text-[14px] font-semibold tracking-[0.04em] text-[var(--pt-text)]">{codigoLegible(marca.codigo)}</span>
        </p>
        {marca.offline && <Estado tono="pendiente">Marcada sin conexión</Estado>}
      </div>

      {marca.hash && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--pt-text-muted)] hover:text-[var(--pt-text)]">
            Ver código completo
          </summary>
          <p className="break-all pb-1 font-mono text-[12px] leading-relaxed text-[var(--pt-text-soft)]">{marca.hash}</p>
        </details>
      )}
    </article>
  );
}
