/**
 * Menú de una obra: fuente única de sus secciones y de cómo se decide, a
 * partir de la ruta, si el panel lateral está dentro de una obra.
 *
 * No hay un segundo panel: el Sidebar del shell es el único. Cuando la ruta es
 * de un proyecto, ese mismo panel cambia su contenido por este menú.
 */

import type { ElementType } from "react";
import {
  LayoutDashboard,
  Ruler,
  Calculator,
  CalendarDays,
  Layers,
  HardHat,
  CalendarRange,
  ShieldAlert,
  BadgeCheck,
  FolderOpen,
  Package,
  Receipt,
  ShoppingBag,
  ClipboardCheck,
  Stamp,
  Sparkles,
  Bot,
} from "lucide-react";
import { CARPETAS_FIJAS_PROYECTOS } from "@/lib/navegacion/volver";

export interface ItemObra {
  suffix: string;
  label: string;
  icon: ElementType;
}

export interface SeccionObra {
  id: string;
  label: string;
  items: ItemObra[];
}

export const NAV_SECTIONS: SeccionObra[] = [
  {
    id: "general",
    label: "General",
    items: [
      { suffix: "/resumen", label: "Ficha de obra", icon: LayoutDashboard },
    ],
  },
  {
    id: "estudio",
    label: "Estudio y propuesta",
    items: [
      { suffix: "/cubicacion", label: "Cubicación", icon: Ruler },
      { suffix: "/presupuesto", label: "Presupuesto", icon: Calculator },
      { suffix: "/programacion", label: "Programación", icon: CalendarDays },
      { suffix: "/ingenieria", label: "Ingeniería", icon: Layers },
    ],
  },
  {
    id: "obra",
    label: "Obra",
    items: [
      { suffix: "/ejecucion", label: "Ejecución", icon: HardHat },
      { suffix: "/plan-semanal", label: "Plan semanal", icon: CalendarRange },
      { suffix: "/asistentes", label: "Asistentes", icon: Bot },
      { suffix: "/sso", label: "Prevención SSO", icon: ShieldAlert },
      { suffix: "/calidad", label: "Calidad", icon: BadgeCheck },
      { suffix: "/bodega", label: "Bodega y pañol", icon: Package },
    ],
  },
  {
    id: "administracion",
    label: "Administración",
    items: [
      { suffix: "/finanzas", label: "Finanzas", icon: Receipt },
      { suffix: "/compras", label: "Compras", icon: ShoppingBag },
      {
        suffix: "/abastecimiento/aprobaciones",
        label: "Aprobaciones OC",
        icon: ClipboardCheck,
      },
      { suffix: "/permisos", label: "Permisos", icon: Stamp },
      { suffix: "/documentacion", label: "Documentación", icon: FolderOpen },
      { suffix: "/ia", label: "Copiloto IA", icon: Sparkles },
    ],
  },
];

const RUTA_OBRA = /^\/dashboard\/proyectos\/([^/]+)/;

/**
 * Id de la obra si la ruta está dentro de una; null en el resto de la app.
 * Las carpetas fijas bajo /dashboard/proyectos (nuevo, mapa…) no son obras.
 */
export function proyectoDeRuta(pathname: string | null | undefined): string | null {
  const id = pathname?.match(RUTA_OBRA)?.[1];
  if (!id) return null;
  return (CARPETAS_FIJAS_PROYECTOS as readonly string[]).includes(id) ? null : id;
}

/** Sufijo del módulo actual dentro de la obra (p. ej. "/finanzas"), o null. */
export function sufijoActivoObra(
  pathname: string | null | undefined,
  proyectoId: string,
): string | null {
  if (!pathname) return null;
  const base = `/dashboard/proyectos/${proyectoId}`;
  if (!pathname.startsWith(base)) return null;
  const relativo = pathname.slice(base.length) || "/";
  if (relativo !== "/" && !relativo.startsWith("/")) return null;
  if (relativo === "/") return "/resumen";
  let mejor: string | null = null;
  for (const seccion of NAV_SECTIONS) {
    for (const item of seccion.items) {
      const coincide =
        relativo === item.suffix || relativo.startsWith(`${item.suffix}/`);
      if (coincide && (mejor === null || item.suffix.length > mejor.length)) {
        mejor = item.suffix;
      }
    }
  }
  return mejor;
}
