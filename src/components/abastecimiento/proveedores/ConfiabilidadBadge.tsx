import React from "react";
import type { NivelConfiabilidad } from "@/lib/domain/abastecimiento/scorecardProveedor";

// Mismo patrón que `OCStatusBadge`: los colores son valores CSS reales
// (hex / var(--*)), nunca clases Tailwind (`bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)]` no compila si el
// string completo no está literal en el código — ver comentario en
// `OCStatusBadge.tsx`). Se aplican como estilo inline.
const COLOR: Record<NivelConfiabilidad, string> = {
  sin_datos: "var(--text-muted)",
  preliminar: "var(--status-warning)", // amber — hay dato, pero pocas muestras
  confiable: "var(--status-success)", // green
};

const LABEL: Record<NivelConfiabilidad, string> = {
  sin_datos: "Sin datos suficientes",
  preliminar: "Preliminar",
  confiable: "Confiable",
};

interface Props {
  nivel: NivelConfiabilidad;
}

/**
 * Badge que advierte cuándo el score de un proveedor todavía no es
 * representativo — el gate de `MUESTRAS_MINIMAS_CONFIABLE` del motor de
 * scorecard existe justamente para que un 100% con una sola entrega no se
 * muestre como si fuera un dato sólido (ver `scorecardProveedor.ts`).
 */
export function ConfiabilidadBadge({ nivel }: Props) {
  const color = COLOR[nivel];
  const label = LABEL[nivel];

  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-caption font-medium border whitespace-nowrap"
      style={{
        color,
        borderColor: color,
        backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
      }}
    >
      {label}
    </span>
  );
}
