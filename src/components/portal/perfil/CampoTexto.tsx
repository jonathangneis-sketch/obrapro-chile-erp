"use client";

/**
 * Campos de formulario del portal. El kit (`ui.tsx`) no trae campos de texto:
 * este es el mismo lenguaje (esquinas rectas, borde fino, 48 px de alto, texto de
 * 16 px para que el celular no haga zoom al tocar).
 */

import React, { useId } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const CLASE_CAMPO =
  "block w-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-[16px] text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--pt-accent)] disabled:opacity-60";

interface BaseProps {
  etiqueta: string;
  ayuda?: string;
  className?: string;
}

export function CampoTexto({
  etiqueta,
  ayuda,
  className,
  id,
  ...resto
}: BaseProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "className">) {
  const auto = useId();
  const idCampo = id ?? auto;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={idCampo} className="text-[14px] font-medium text-[var(--pt-text)]">
        {etiqueta}
      </label>
      <input id={idCampo} aria-describedby={ayuda ? `${idCampo}-ayuda` : undefined} className={cx(CLASE_CAMPO, "min-h-12 py-2")} {...resto} />
      {ayuda && (
        <p id={`${idCampo}-ayuda`} className="text-[13px] text-[var(--pt-text-muted)]">
          {ayuda}
        </p>
      )}
    </div>
  );
}

export function AreaTexto({
  etiqueta,
  ayuda,
  className,
  id,
  ...resto
}: BaseProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const auto = useId();
  const idCampo = id ?? auto;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={idCampo} className="text-[14px] font-medium text-[var(--pt-text)]">
        {etiqueta}
      </label>
      <textarea
        id={idCampo}
        aria-describedby={ayuda ? `${idCampo}-ayuda` : undefined}
        className={cx(CLASE_CAMPO, "min-h-28 resize-y py-3 leading-relaxed")}
        {...resto}
      />
      {ayuda && (
        <p id={`${idCampo}-ayuda`} className="text-[13px] text-[var(--pt-text-muted)]">
          {ayuda}
        </p>
      )}
    </div>
  );
}
