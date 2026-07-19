/**
 * OBRAPRO CHILE — BadgeEstado
 *
 * Componente kernel para etiquetar módulos incompletos en el sidebar.
 * Regla: nada visible en el menú sin motor real; lo incompleto lleva badge.
 */

import React from "react";

export type EstadoBadge = "beta" | "construccion" | "pronto";

interface BadgeEstadoProps {
  estado: EstadoBadge;
}

const BADGE_STYLES: Record<
  EstadoBadge,
  { bg: string; color: string; label: string }
> = {
  beta: {
    bg: "#DBEAFE",
    color: "#2563EB",
    label: "Beta",
  },
  construccion: {
    bg: "#FEF3C7",
    color: "#D97706",
    label: "En construcción",
  },
  pronto: {
    bg: "#F1F5F9",
    color: "#94A3B8",
    label: "Pronto",
  },
};

export function BadgeEstado({ estado }: BadgeEstadoProps) {
  const { bg, color, label } = BADGE_STYLES[estado];
  return (
    <span
      className="flex-shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded-full"
      style={{ background: bg, color, border: `1px solid ${color}33` }}
    >
      {label}
    </span>
  );
}
