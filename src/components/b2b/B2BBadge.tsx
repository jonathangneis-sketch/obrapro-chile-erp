import React from "react";
import { cn } from "@/lib/utils";

/**
 * Etiqueta corta en mono: CORE / PRO en el menú, o un estado en una tabla.
 *
 * `tono` no se elige por gusto visual: "plan" marca lo que el cliente ya
 * tiene contratado, "pro" lo que está detrás del plan superior, y "alerta"
 * lo que exige acción. Mezclarlos hace que el usuario deje de distinguir
 * entre "esto no lo tengo" y "esto está malo".
 */
export type B2BBadgeTono = "plan" | "pro" | "neutro" | "alerta" | "ok";

export interface B2BBadgeProps {
  children: React.ReactNode;
  tono?: B2BBadgeTono;
  className?: string;
}

const TONOS: Record<B2BBadgeTono, string> = {
  plan: "border-[color-mix(in_srgb,var(--status-success)_40%,transparent)] text-[var(--status-success)]",
  pro: "border-[var(--primary)]/40 text-[var(--primary)]",
  neutro: "border-[var(--border-default)] text-[var(--text-muted)]",
  alerta: "border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] text-[var(--status-error)]",
  ok: "border-[color-mix(in_srgb,var(--status-success)_40%,transparent)] text-[var(--status-success)]",
};

export function B2BBadge({ children, tono = "neutro", className }: B2BBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-1.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-widest",
        TONOS[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}
