"use client";

/**
 * ProjectSidebar — navegación contextual dentro de un proyecto.
 *
 * Mismo lenguaje visual que el menú global: Inter, rótulos de sección de 10 px,
 * íconos grises sin fondo y una barra de 2 px en `--primary` como ÚNICA marca
 * del ítem activo. Desde md es un riel lateral (colapsable); bajo md es una
 * fila de pestañas con scroll horizontal pegada bajo la barra superior.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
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
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { leerPreferenciaColapso } from "@/components/kernel/sidebarColapso";

// ── Modelo de navegación ───────────────────────────────────────────────────

interface ProjectNavItem {
  suffix: string;
  label: string;
  icon: React.ElementType;
}

interface ProjectNavSection {
  id: string;
  label: string;
  items: ProjectNavItem[];
}

export const NAV_SECTIONS: ProjectNavSection[] = [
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

const LS_KEY = "obrapro_project_sidebar_collapsed";
const ANCHO_ABIERTO = 240;
const ANCHO_CERRADO = 64;
const DUR_NORMAL = 0.2;
const DUR_FAST = 0.1;

// ── Ítem del riel ──────────────────────────────────────────────────────────

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  colapsado,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  active: boolean;
  colapsado: boolean;
}) {
  return (
    <Link
      href={href}
      title={colapsado ? label : undefined}
      aria-label={colapsado ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center text-[13px] outline-none foco-visible transition-colors",
        "focus-visible:bg-[var(--bg-subtle)]",
        colapsado ? "h-11 justify-center" : "h-10 gap-3 px-4",
        active
          ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
      )}
    >
      {active && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-[2px] bg-[var(--primary)]"
        />
      )}
      <Icon
        size={18}
        strokeWidth={1.5}
        className={cn(
          "shrink-0 transition-colors",
          active
            ? "text-[var(--text-primary)]"
            : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
        )}
      />
      <AnimatePresence initial={false}>
        {!colapsado && (
          <motion.span
            key="label"
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -5 }}
            transition={{ duration: DUR_FAST }}
            className="truncate"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
}

// ── Sidebar ────────────────────────────────────────────────────────────────

export default function ProjectSidebar({ proyectoId }: { proyectoId: string }) {
  const pathname = usePathname();
  const [colapsado, setColapsado] = useState(false);
  const [hidratado, setHidratado] = useState(false);
  const pestanasRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(LS_KEY);
      if (guardado === "true" || guardado === "false") {
        setColapsado(guardado === "true");
      } else {
        const globalOculto =
          document.body.classList.contains("sidebar-collapsed") ||
          leerPreferenciaColapso();
        setColapsado(!globalOculto);
      }
    } catch {
      // ignore
    }
    setHidratado(true);
  }, []);

  const alternar = useCallback(() => {
    setColapsado((previo) => {
      const siguiente = !previo;
      try {
        window.localStorage.setItem(LS_KEY, String(siguiente));
      } catch {}
      return siguiente;
    });
  }, []);

  const base = `/dashboard/proyectos/${proyectoId}`;

  const sufijoActivo = useMemo(() => {
    if (!pathname) return null;
    const relativo = pathname.startsWith(base)
      ? pathname.slice(base.length) || "/"
      : null;
    if (relativo === null) return null;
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
  }, [pathname, base]);

  // Bajo md: deja a la vista la pestaña activa dentro de la fila con scroll.
  useEffect(() => {
    const fila = pestanasRef.current;
    const activa = fila?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!fila || !activa) return;
    fila.scrollTo({
      left: activa.offsetLeft - (fila.clientWidth - activa.clientWidth) / 2,
    });
  }, [sufijoActivo]);

  return (
    <>
      {/* Bajo md: pestañas horizontales con scroll, pegadas bajo la barra superior. */}
      <nav
        aria-label="Secciones de la obra"
        className="sticky top-0 z-20 w-full border-b border-[var(--border-default)] bg-[var(--bg-surface)] md:hidden"
      >
        <ul
          ref={pestanasRef}
          className="pestanas-proyecto flex overflow-x-auto overscroll-x-contain"
        >
          {NAV_SECTIONS.flatMap((seccion) => seccion.items).map((item) => {
            const activo = sufijoActivo === item.suffix;
            const Icono = item.icon;
            return (
              <li key={item.suffix} className="shrink-0">
                <Link
                  href={`${base}${item.suffix}`}
                  aria-current={activo ? "page" : undefined}
                  className={cn(
                    "relative flex h-11 items-center gap-2 whitespace-nowrap px-4 text-[13px] outline-none foco-visible transition-colors",
                    "focus-visible:bg-[var(--bg-subtle)]",
                    activo
                      ? "font-semibold text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                  )}
                >
                  <Icono
                    size={16}
                    strokeWidth={1.5}
                    className={
                      activo
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }
                  />
                  {item.label}
                  {activo && (
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--primary)]"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Desde md: riel lateral. Su alto (ventana − barra superior, y − barra
          inferior bajo lg) está en shell.css (`.riel-proyecto`). */}
      <motion.aside
        initial={false}
        animate={{ width: colapsado ? ANCHO_CERRADO : ANCHO_ABIERTO }}
        transition={
          hidratado ? { duration: DUR_NORMAL, ease: "circOut" } : { duration: 0 }
        }
        className="riel-proyecto sticky top-0 z-20 hidden shrink-0 self-start overflow-hidden border-r border-[var(--border-default)] bg-[var(--bg-surface)] md:block"
        aria-label="Navegación del proyecto"
      >
        <div className="flex h-full flex-col">
          {/* Cabecera */}
          <div
            className={cn(
              "flex h-12 shrink-0 items-center border-b border-[var(--border-default)]",
              colapsado ? "justify-center" : "justify-between pl-4 pr-2",
            )}
          >
            <AnimatePresence initial={false}>
              {!colapsado && (
                <motion.span
                  key="titulo"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: DUR_FAST }}
                  className="truncate text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Módulos de la obra
                </motion.span>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={alternar}
              aria-label={
                colapsado ? "Expandir módulos de la obra" : "Colapsar módulos de la obra"
              }
              aria-expanded={!colapsado}
              title={colapsado ? "Expandir" : "Colapsar"}
              className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              {colapsado ? (
                <PanelLeftOpen size={18} strokeWidth={1.5} />
              ) : (
                <PanelLeftClose size={18} strokeWidth={1.5} />
              )}
            </button>
          </div>

          {/* Navegación */}
          <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-2 custom-scrollbar">
            {NAV_SECTIONS.map((seccion, indice) => (
              <div key={seccion.id}>
                {colapsado ? (
                  indice === 0 ? null : (
                    <div className="mx-auto my-2 h-px w-6 bg-[var(--border-default)]" />
                  )
                ) : (
                  <p
                    className={cn(
                      "px-4 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]",
                      indice === 0 ? "pt-3" : "pt-5",
                    )}
                  >
                    {seccion.label}
                  </p>
                )}
                {seccion.items.map((item) => (
                  <NavLink
                    key={item.suffix}
                    href={`${base}${item.suffix}`}
                    label={item.label}
                    icon={item.icon}
                    active={sufijoActivo === item.suffix}
                    colapsado={colapsado}
                  />
                ))}
              </div>
            ))}
          </nav>
        </div>
      </motion.aside>
    </>
  );
}
