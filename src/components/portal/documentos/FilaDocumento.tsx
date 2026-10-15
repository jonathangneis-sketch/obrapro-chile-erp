"use client";

import React from "react";
import { Estado, type TonoEstado } from "@/components/portal/ui";

/**
 * Fila de un documento (título, estado, fechas, nota y acciones). Se usa dentro
 * de una `Lista` o de una `Tarjeta` sin relleno: ella no dibuja borde propio.
 */
export function FilaDocumento({
  titulo,
  detalle,
  meta = [],
  estado,
  nota,
  children,
}: {
  titulo: string;
  detalle?: string | null;
  /** Líneas pequeñas bajo el detalle («Inicio: 3 de marzo de 2026»). */
  meta?: string[];
  estado?: { tono: TonoEstado; texto: string } | null;
  nota?: string | null;
  /** Botones de acción. */
  children?: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold leading-snug text-[var(--pt-text)]">{titulo}</h3>
          {detalle && <p className="mt-0.5 text-[14px] leading-snug text-[var(--pt-text-soft)]">{detalle}</p>}
          {meta.map((m) => (
            <p key={m} className="mt-1 text-[13px] text-[var(--pt-text-muted)]">
              {m}
            </p>
          ))}
        </div>
        {estado && <Estado tono={estado.tono}>{estado.texto}</Estado>}
      </div>
      {nota && (
        <p className="border-l-2 border-[var(--pt-border)] pl-3 text-[13px] leading-relaxed text-[var(--pt-text-soft)]">{nota}</p>
      )}
      {children && <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{children}</div>}
    </article>
  );
}
