"use client";

import React, { useId } from "react";

const BASE =
  "w-full min-h-12 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-[16px] text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--pt-accent)]";

/** Campo de formulario con su etiqueta visible (el kit del portal todavía no trae uno). */
export function Campo({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  children: (props: { id: string; className: string; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const id = useId();
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold text-[var(--pt-text)]">
        {etiqueta}
      </label>
      {children({ id, className: BASE, "aria-describedby": idAyuda })}
      {ayuda && (
        <p id={idAyuda} className="text-[13px] leading-snug text-[var(--pt-text-muted)]">
          {ayuda}
        </p>
      )}
    </div>
  );
}
