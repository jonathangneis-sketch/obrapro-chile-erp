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

// Cápsula de tono suave sin raya (estilo sereno): el color está en el texto y
// en un fondo muy tenue, no en un borde que encierra.
const TONOS: Record<B2BBadgeTono, string> = {
  plan: "border-transparent bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]",
  pro: "border-transparent bg-[var(--primary-muted)] text-[var(--primary)]",
  neutro: "border-transparent bg-[var(--bg-relleno)] text-[var(--text-secondary)]",
  alerta: "border-transparent bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]",
  ok: "border-transparent bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]",
};

export function B2BBadge({ children, tono = "neutro", className }: B2BBadgeProps) {
  return (
    <span
      className={cn(
        // En las tablas de celular el texto se corta donde sea; una etiqueta no: solo entre palabras.
        "inline-flex items-center [overflow-wrap:normal] rounded-full border px-2.5 py-0.5 text-[12px] font-medium",
        TONOS[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}
