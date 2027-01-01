"use client";

import React from "react";
import type { Partida } from "@/lib/services/presupuestoMaestroService";

interface Props {
  partidas: Partida[];
  value: string | undefined;
  onChange: (partidaId: string | undefined) => void;
  loading?: boolean;
  disabled?: boolean;
  /** Texto de la opción vacía. */
  placeholder?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

/**
 * Select de partidas del presupuesto con estilo por tokens. El valor es el id
 * del documento de la partida (el mismo `partidaId` que consumen el Cost
 * Ledger y `procesarAprobacionCascade`).
 */
export function SelectorPartida({
  partidas,
  value,
  onChange,
  loading,
  disabled,
  placeholder = "Sin partida (no imputa costo)",
  style,
  ariaLabel = "Partida del presupuesto",
}: Props) {
  return (
    <select
      aria-label={ariaLabel}
      value={value ?? ""}
      disabled={disabled || loading}
      onChange={(e) => onChange(e.target.value || undefined)}
      style={{
        width: "100%",
        padding: "8px 10px",
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: 7,
        color: "var(--text-primary)",
        fontSize: "var(--tipo-caption)",
        outline: "none",
        minWidth: 160,
        ...style,
      }}
    >
      <option value="">
        {loading ? "Cargando partidas…" : partidas.length === 0 ? "Proyecto sin partidas" : placeholder}
      </option>
      {partidas.map((p) => (
        <option key={p.id} value={p.id}>
          {p.codigo ? `${p.codigo} · ` : ""}
          {p.descripcion}
        </option>
      ))}
    </select>
  );
}
