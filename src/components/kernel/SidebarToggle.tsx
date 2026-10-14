"use client";

import React from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { fijarColapso, useMenuColapsado } from "./sidebarColapso";

/**
 * Botón para colapsar/expandir el menú lateral. Solo existe desde `lg`: bajo
 * ese ancho el menú es un cajón y colapsarlo lo dejaría en 76 px sin etiquetas.
 * Lee el estado de `body.sidebar-collapsed` (no tiene estado propio), así que
 * el ícono siempre coincide con lo que se ve, también dentro de un proyecto.
 */
export default function SidebarToggle({ className }: { className?: string }) {
  const colapsado = useMenuColapsado();
  const etiqueta = colapsado ? "Expandir menú" : "Colapsar menú";

  return (
    <button
      type="button"
      onClick={() => fijarColapso(!colapsado)}
      className={
        "hidden h-9 w-9 shrink-0 items-center justify-center text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:flex " +
        (className ?? "")
      }
      aria-label={etiqueta}
      aria-pressed={colapsado}
      title={etiqueta}
    >
      {colapsado ? (
        <PanelLeftOpen size={18} strokeWidth={1.5} />
      ) : (
        <PanelLeftClose size={18} strokeWidth={1.5} />
      )}
    </button>
  );
}
