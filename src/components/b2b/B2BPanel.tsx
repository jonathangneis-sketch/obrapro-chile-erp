import React from "react";
import { cn } from "@/lib/utils";

/**
 * Panel base del lenguaje visual del ERP: superficie con borde recto, sin
 * esquinas redondeadas.
 *
 * `marcas` dibuja las escuadras naranjas en las esquinas — el recurso que
 * distingue un panel "de instrumento" (tablero, jornada, liquidación) de una
 * tarjeta cualquiera. No ponerlas en todo: pierden el sentido si están en
 * todas partes.
 *
 * Usa los tokens de `globals.css` en vez de hex quemados. El kit antiguo
 * escribía "#050505" a mano y es justamente así como el proyecto terminó con
 * 206 archivos contradiciendo `--radius: 0px` con `rounded-3xl` propios.
 */
export interface B2BPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Escuadras naranjas en las esquinas. "top-right" y "bottom-left" es el par del diseño. */
  marcas?: boolean;
  /** Borde discontinuo — para estados vacíos ("SIN INFORMACIÓN"). */
  vacio?: boolean;
  children?: React.ReactNode;
}

export function B2BPanel({
  marcas = false,
  vacio = false,
  className,
  children,
  ...props
}: B2BPanelProps) {
  return (
    <div
      className={cn(
        "relative bg-[var(--bg-surface)] border border-[var(--border-default)]",
        vacio && "border-dashed bg-transparent",
        className,
      )}
      {...props}
    >
      {marcas && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute right-0 top-0 h-3.5 w-3.5 border-r-2 border-t-2 border-[var(--primary)]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-0 left-0 h-3.5 w-3.5 border-b-2 border-l-2 border-[var(--primary)]"
          />
        </>
      )}
      {children}
    </div>
  );
}
