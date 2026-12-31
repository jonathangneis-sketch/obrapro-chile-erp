"use client";

import React from "react";
import { Estado } from "@/components/portal/ui";
import { fechaCorta, hora } from "@/lib/portal/fechas";
import { codigoLegible, etiquetaMarca, type MarcaVista } from "./marcas";

/**
 * Una marca del historial: qué marcó, a qué hora, en qué obra.
 *
 * El código de comprobante ya no va a la vista (31-dic-2026): el trabajador no
 * sabía qué era ni lo necesita en el día a día. Sigue disponible, plegado y con
 * una explicación en simple, porque es la prueba de su marca si un día reclama
 * por sus horas (es el mismo código que ve RR.HH. y que pide la Dirección del
 * Trabajo en un reclamo).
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

      {marca.offline && (
        <div className="mt-2">
          <Estado tono="pendiente">Marcada sin conexión</Estado>
        </div>
      )}

      {(marca.codigo || marca.hash) && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-medium text-[var(--pt-text-muted)] hover:text-[var(--pt-text)]">
            Comprobante por si reclamas tus horas
          </summary>
          <div className="pb-1">
            <p className="text-[13px] leading-relaxed text-[var(--pt-text-soft)]">
              No necesitas anotarlo. Si algún día hay un problema con tus horas, este código prueba que marcaste a esta hora.
            </p>
            {marca.codigo && (
              <p className="mt-1.5 font-mono text-[14px] font-semibold tracking-[0.04em] text-[var(--pt-text)]">{codigoLegible(marca.codigo)}</p>
            )}
            {marca.hash && <p className="mt-1 break-all font-mono text-[11px] leading-relaxed text-[var(--pt-text-muted)]">{marca.hash}</p>}
          </div>
        </details>
      )}
    </article>
  );
}
