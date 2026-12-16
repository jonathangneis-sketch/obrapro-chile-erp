import React from "react";
import { cn } from "@/lib/utils";
import { B2BPanel } from "./B2BPanel";

/**
 * Tarjeta de indicador: etiqueta en mono arriba, cifra grande, nota abajo.
 *
 * La cifra va en mono a propósito. En un tablero de ERP las cifras se leen en
 * columna y se comparan entre sí; con tipografía proporcional los dígitos
 * bailan de ancho y la comparación vertical se pierde.
 *
 * `alerta` NO cambia el número, solo el marco y la nota: el dato es el mismo,
 * lo que cambia es que exige atención.
 */
export interface B2BKpiProps {
  etiqueta: string;
  valor: React.ReactNode;
  /** Unidad o detalle al lado de la cifra ("/ 31", "emitidas", "%"). */
  unidad?: React.ReactNode;
  nota?: React.ReactNode;
  icono?: React.ElementType;
  alerta?: boolean;
  className?: string;
}

export function B2BKpi({
  etiqueta,
  valor,
  unidad,
  nota,
  icono: Icono,
  alerta = false,
  className,
}: B2BKpiProps) {
  return (
    <B2BPanel relleno="normal"
      className={cn(
        
        alerta && "border-[var(--primary)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          {etiqueta}
        </span>
        {Icono && (
          <Icono
            size={16}
            className={cn("shrink-0", alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]")}
          />
        )}
      </div>

      <div className="mt-2 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 @xl:mt-4">
        <span className="min-w-0 max-w-full break-words font-mono text-[clamp(22px,9cqi,32px)] font-black leading-none tracking-tight tabular-nums text-[var(--text-primary)]">
          {valor}
        </span>
        {unidad && (
          <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            {unidad}
          </span>
        )}
      </div>

      {nota && (
        <p
          className={cn(
            "mt-2 font-mono text-[10.5px] uppercase tracking-wide @xl:mt-3",
            alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        >
          {nota}
        </p>
      )}
    </B2BPanel>
  );
}
