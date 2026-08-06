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
  color: "#1E3A5F",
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
    color: "#0EA5E9",
    bg: "rgba(14,165,233,0.08)",
    border: "rgba(14,165,233,0.25)",
  },
  {
    id: "mo",
    label: "MO + LS",
    icon: Users,
    color: "#F97316",
    bg: "rgba(249,115,22,0.08)",
    border: "rgba(249,115,22,0.25)",
  },
  {
    id: "herr",
    label: "Herramientas",
    icon: Wrench,
    color: "#A855F7",
    bg: "rgba(168,85,247,0.08)",
    border: "rgba(168,85,247,0.25)",
  },
];
