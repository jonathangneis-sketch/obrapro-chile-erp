import React from "react";
import { cn } from "@/lib/utils";

/**
 * Panel base del lenguaje visual del ERP: superficie clara que se separa del
 * fondo por el tono (sin borde en el tema claro ni en el oscuro; el modo
 * terreno y el contraste alto lo devuelven con --borde-tarjeta), esquinas
 * suaves y una sombra apenas perceptible.
 *
 * `marcas` lo distingue con un borde algo más firme (antes, escuadras naranjas).
 *
 * Usa los tokens de `globals.css` en vez de hex quemados. El kit antiguo
 * escribía "#050505" a mano y es justamente así como el proyecto terminó con
 * 206 archivos contradiciendo `--radius: 0px` con `rounded-3xl` propios.
 */
/**
 * Relleno canónico de paneles y tarjetas. Un solo ritmo en toda la app:
 * compacto (12 px) para listas densas, normal (16 px; 24 px desde md) para
 * tarjetas y secciones, amplio (24 px; 32 px desde md) para bloques destacados.
 */
export const RELLENO_PANEL = {
  ninguno: "",
  compacto: "p-4",
  normal: "p-4 md:p-6",
  amplio: "p-6 md:p-8",
} as const;
export type RellenoPanel = keyof typeof RELLENO_PANEL;

export interface B2BPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Relleno canónico; sin indicarlo, el panel no agrega relleno (compatibilidad). */
  relleno?: RellenoPanel;
  /** Panel destacado: borde algo más firme. */
  marcas?: boolean;
  /** Borde discontinuo — para estados vacíos ("SIN INFORMACIÓN"). */
  vacio?: boolean;
  children?: React.ReactNode;
}

export function B2BPanel({
  relleno = "ninguno",
  marcas = false,
  vacio = false,
  className,
  children,
  ...props
}: B2BPanelProps) {
  return (
    <div
      className={cn(
        "relative rounded-xl border border-[var(--borde-tarjeta)] bg-[var(--bg-surface)] shadow-card",
        marcas && "border-[var(--border-default)]",
        vacio && "border-dashed border-[var(--border-default)] bg-transparent shadow-none",
        RELLENO_PANEL[relleno],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
