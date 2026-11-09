/**
 * Utilidades compartidas entre la página APU (page.tsx) y PartidaCard.tsx —
 * extraídas al dividir el archivo original de 2235 líneas (backlog P2,
 * ago-2026). Sin cambios de comportamiento, solo movimiento de código.
 */
import React from "react";

export const MONO = "'JetBrains Mono', ui-monospace, monospace";

export function pesos(n: number) {
  return `$ ${n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

// ── Sub-componente: encabezado de sección (flujo guiado 1→2→3) ────────────────

export function SectionHeader({
  step,
  title,
  hint,
}: {
  step: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 pt-4 pb-1 px-1 min-w-0">
      <span
        className="w-5 h-5 rounded-full flex items-center justify-center text-[10.5px] font-black flex-shrink-0"
        style={{ background: "var(--text-primary)", color: "var(--bg-surface)" }}
      >
        {step}
      </span>
      <h2
        className="text-[12.5px] font-black uppercase tracking-widest"
        style={{ color: "var(--text-primary)" }}
      >
        {title}
      </h2>
      {hint && (
        <span
          className="text-[10.5px] font-semibold truncate min-w-0"
          style={{ color: "var(--text-secondary)" }}
        >
          {hint}
        </span>
      )}
    </div>
  );
}
