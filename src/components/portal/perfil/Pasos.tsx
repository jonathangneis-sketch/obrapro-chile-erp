import React from "react";

export interface Paso {
  titulo: string;
  detalle: React.ReactNode;
}

/**
 * Lista numerada de pasos (qué hacer en caso de accidente). Número en mono dentro
 * de un cuadro con borde, título en negrita y detalle en tipo oración.
 */
export function Pasos({ pasos }: { pasos: Paso[] }) {
  return (
    <ol className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface)]">
      {pasos.map((p, i) => (
        <li key={p.titulo} className="flex gap-3 px-4 py-4">
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--pt-ink)] font-mono text-[15px] font-bold text-[var(--pt-text)]"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-snug text-[var(--pt-text)]">
              <span className="sr-only">Paso {i + 1}: </span>
              {p.titulo}
            </p>
            <div className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">{p.detalle}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
