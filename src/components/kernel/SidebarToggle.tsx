"use client";

import React from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { fijarColapso, useMenuColapsado } from "./sidebarColapso";
import { cn } from "@/lib/utils";

/**
 * Botón para colapsar/expandir el menú lateral.
 * Diseñado con aspecto táctil y profesional, bordes nítidos y estados de hover.
 */
export default function SidebarToggle({ className }: { className?: string }) {
  const colapsado = useMenuColapsado();
  const etiqueta = colapsado
    ? "Expandir panel lateral"
    : "Colapsar panel lateral";

  return (
    <button
      type="button"
      onClick={() => fijarColapso(!colapsado)}
      className={cn(
        "hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-200 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer shadow-2xs",
        className,
      )}
      aria-label={etiqueta}
      aria-pressed={colapsado}
      title={etiqueta}
    >
      {colapsado ? (
        <PanelLeftOpen size={16} strokeWidth={1.8} />
      ) : (
        <PanelLeftClose size={16} strokeWidth={1.8} />
      )}
    </button>
  );
}
