import React from "react";
import { cn } from "@/lib/utils";

/**
 * Encabezado de sección numerado: `01 CAPITAL HUMANO ─────────── VER TODOS`.
 *
 * El número correlativo no es decoración: en una pantalla densa de ERP le da
 * al usuario un orden de lectura explícito, y en soporte permite decir "mira
 * el bloque 03" sin describir dónde está. Por eso el número es obligatorio.
 */
export interface B2BSectionTitleProps {
  /** Correlativo dentro de la pantalla: "01", "02", … Se muestra tal cual. */
  numero: string;
  titulo: string;
  /** Acción al extremo derecho ("VER TODOS", "VER REGISTRO"). */
  accion?: React.ReactNode;
  className?: string;
}

export function B2BSectionTitle({
  numero,
  titulo,
  accion,
  className,
}: B2BSectionTitleProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0", className)}>
      <span className="sr-only">
        {numero}
      </span>
      <span className="min-w-0 break-words text-titulo font-bold tracking-[-0.02em] text-[var(--text-primary)]">
        {titulo}
      </span>
      <span
        aria-hidden
        className="min-w-6 flex-1"
      />
      {accion && (
        <span className="text-caption font-medium text-[var(--text-secondary)]">
          {accion}
        </span>
      )}
    </div>
  );
}
