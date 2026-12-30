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
 * `alerta` NO cambia el número ni el marco: solo el ícono y la nota toman el
 * acento. El dato es el mismo; lo que cambia es que exige atención, y eso se
 * lee sin un marco de color que grite (estilo sereno, 30-dic-2026).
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

/**
 * Una cifra nunca se parte en dos líneas: el tamaño sale de su largo y del ancho
 * de la tarjeta (0,62 em por carácter es lo que ocupa un dígito en Inter).
 */
function tamanoCifra(valor: React.ReactNode): React.CSSProperties | undefined {
  const texto = typeof valor === "string" || typeof valor === "number" ? String(valor) : "";
  const largo = texto.length;
  // Un nombre (proveedor, obra) sí puede bajar de línea.
  if (largo < 8 || /[^\d\s$.,%+−-]/.test(texto)) return undefined;
  return { fontSize: `clamp(14px, ${(100 / (largo * 0.62)).toFixed(1)}cqi, 32px)`, whiteSpace: "nowrap" };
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
    <B2BPanel relleno="normal" className={className}>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words text-[13px] font-medium text-[var(--text-secondary)]">
          {etiqueta}
        </span>
        {Icono && (
          <Icono
            size={16}
            className={cn("shrink-0", alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]")}
          />
        )}
      </div>

      <div className="mt-3 flex min-w-0 [container-type:inline-size] flex-wrap items-baseline gap-x-2 gap-y-1 @xl:mt-4">
        <span
          style={tamanoCifra(valor)}
          className="min-w-0 max-w-full break-words text-[clamp(24px,18cqi,34px)] font-bold leading-none tracking-[-0.02em] tabular-nums text-[var(--text-primary)]"
        >
          {valor}
        </span>
        {unidad && (
          <span className="text-[13px] text-[var(--text-muted)]">
            {unidad}
          </span>
        )}
      </div>

      {nota && (
        <p
          className={cn(
            "mt-2 text-[12px] @xl:mt-3",
            alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        >
          {nota}
        </p>
      )}
    </B2BPanel>
  );
}
