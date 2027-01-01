import React from "react";
import { ESTADO_OC_LABELS, ESTADO_OC_COLOR, EstadoOC } from "@/types/abastecimiento";

interface Props {
  estado: EstadoOC;
}

export function OCStatusBadge({ estado }: Props) {
  // `ESTADO_OC_COLOR` guarda valores CSS reales (`var(--primary)`, `#d97706`,
  // etc.), no nombres de color de Tailwind — interpolarlos en un className
  // (`bg-${color}-100`) generaba clases inválidas que Tailwind nunca compila
  // (JIT necesita el string completo en el código fuente), así que el badge
  // nunca mostraba el color pensado. Se aplican como estilo inline en vez de
  // intentar mapearlos a la escala de color de Tailwind.
  const color = ESTADO_OC_COLOR[estado] || "var(--text-muted)";
  const label = ESTADO_OC_LABELS[estado] || estado;

  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-caption font-medium capitalize border whitespace-nowrap"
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
