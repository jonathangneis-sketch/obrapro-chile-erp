"use client";

import React, { useId } from "react";
import { periodoLargo } from "@/lib/portal/fechas";

/**
 * Lista de meses (`yyyy-mm`) para elegir un periodo. Es una lista nativa y no
 * un calendario: en el celular abre la rueda del sistema, se toca con guantes y
 * solo ofrece meses que tienen liquidación.
 */
export function SelectorMes({
  etiqueta,
  valor,
  opciones,
  onChange,
}: {
  etiqueta: string;
  valor: string;
  opciones: readonly string[];
  onChange: (periodo: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-[var(--pt-text)]">
        {etiqueta}
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="block min-h-12 w-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-[16px] text-[var(--pt-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--pt-accent)]"
      >
        {opciones.map((p) => (
          <option key={p} value={p}>
            {periodoLargo(p, p)}
          </option>
        ))}
      </select>
    </div>
  );
}
