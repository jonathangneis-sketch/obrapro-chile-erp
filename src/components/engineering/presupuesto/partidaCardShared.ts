/**
 * Config y estilos compartidos entre los sub-componentes de PartidaCard —
 * extraídos al dividir PartidaCard.tsx (backlog H4 auditoría ago-2026,
 * 1286 líneas). Sin cambios de comportamiento, solo movimiento de código.
 */
import type React from "react";
import { Package, Users, Wrench } from "lucide-react";
import { MONO } from "./apuShared";

// Spreadsheet input style compartido entre las tablas de recursos
export const si: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "12.5px",
  color: "var(--text-primary)",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
  width: "100%",
};

// Tab config
export type APUTab = "mat" | "mo" | "herr";

export const TABS: {
  id: APUTab;
  label: string;
  icon: typeof Package;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "mat",
    label: "Materiales",
    icon: Package,
    color: "var(--text-primary)",
    bg: "var(--bg-elevated)",
    border: "var(--border-default)",
  },
  {
    id: "mo",
    label: "MO + LS",
    icon: Users,
    color: "var(--primary)",
    bg: "color-mix(in srgb, var(--primary) 8%, transparent)",
    border: "color-mix(in srgb, var(--primary) 25%, transparent)",
  },
  {
    id: "herr",
    label: "Herramientas",
    icon: Wrench,
    color: "var(--text-secondary)",
    bg: "var(--bg-elevated)",
    border: "var(--border-default)",
  },
];
