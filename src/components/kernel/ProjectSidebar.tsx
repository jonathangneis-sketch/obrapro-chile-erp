"use client";

/**
 * ProjectSidebar — navegación contextual dentro de un proyecto.
 *
 * Se monta desde `src/app/dashboard/proyectos/[id]/layout.tsx`, por lo que
 * está SIEMPRE dentro del `ProjectProvider` de ese layout: puede leer el
 * proyecto activo con `useProject()` sin props extra de datos.
 *
 * ── Contrato de rutas (crítico) ──────────────────────────────────────────
 * Cada href de este archivo corresponde a un `page.tsx` REAL verificado
 * bajo `src/app/dashboard/proyectos/[id]/`. Enlazar un directorio sin
 * página propia produce un 404 en runtime (mismo bug que motivó
 * `PARENT_OVERRIDES` en el layout, 07-ago-2026).
 *
 * Omitidos a propósito:
 *  - `/abastecimiento`  → es solo contenedor; su única página real es
 *                          `/abastecimiento/aprobaciones`, que es la que se
 *                          enlaza.
 *  - `/partidas`        → solo existe la ruta dinámica
 *                          `/partidas/[partidaId]/cubicaciones`, que exige un
 *                          id de partida que este menú no conoce.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  ShieldCheck,
  ShieldAlert,
  Package,
  Receipt,
  ShoppingCart,
  Stamp,
  FolderOpen,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { cn } from "@/lib/utils";

// ── Modelo de navegación ───────────────────────────────────────────────────

interface ProjectNavItem {
  /** Sufijo relativo a `/dashboard/proyectos/{id}`. Debe existir como page.tsx */
  suffix: string;
  label: string;
  /** Etiqueta corta para el estado colapsado (tooltip nativo). */
  icon: React.ElementType;
}

interface ProjectNavSection {
  id: string;
  label: string;
  items: ProjectNavItem[];
}

const NAV_SECTIONS: ProjectNavSection[] = [
  {
    id: "general",
    label: "General",
    items: [
      { suffix: "/resumen", label: "Resumen", icon: LayoutDashboard },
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
      { suffix: "/calidad", label: "Calidad", icon: ShieldCheck },
      { suffix: "/sso", label: "Prevención SSO", icon: ShieldAlert },
      { suffix: "/bodega", label: "Bodega y pañol", icon: Package },
    ],
  },
  {
    id: "administracion",
    label: "Administración",
    items: [
      { suffix: "/finanzas", label: "Finanzas", icon: Receipt },
      {
        suffix: "/abastecimiento/aprobaciones",
        label: "Aprobaciones OC",
        icon: ShoppingCart,
      },
      { suffix: "/permisos", label: "Permisos", icon: Stamp },
      { suffix: "/documentacion", label: "Documentación", icon: FolderOpen },
      { suffix: "/ia", label: "Asistente IA", icon: Sparkles },
    ],
  },
];

const LS_KEY = "obrapro_project_sidebar_collapsed";
const ANCHO_ABIERTO = 210;
const ANCHO_CERRADO = 52;
/** var(--duration-normal) = 175ms */
const DUR_NORMAL = 0.175;
/** var(--duration-fast) = 100ms */
const DUR_FAST = 0.1;

// ── Ítem ───────────────────────────────────────────────────────────────────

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
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-lg transition-colors duration-150 outline-none",
        colapsado ? "justify-center px-0 py-2" : "px-2.5 py-[7px]",
        active
          ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold"
          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
      )}
      style={
        active ? { boxShadow: "inset 0 0 0 1px var(--border-default)" } : undefined
      }
    >
      {active && (
        <motion.span
          layoutId="project-sidebar-active-bar"
          transition={{ duration: DUR_NORMAL, ease: "easeOut" }}
          className="absolute left-0 top-1/2 h-[60%] w-[2.5px] -translate-y-1/2 rounded-r-full"
          style={{ background: "var(--primary)" }}
        />
      )}
      <Icon
        size={14}
        strokeWidth={active ? 2.4 : 1.9}
        className="flex-shrink-0"
        style={{ color: active ? "var(--primary)" : "currentColor" }}
      />
      <AnimatePresence initial={false}>
        {!colapsado && (
          <motion.span
            key="label"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DUR_FAST }}
            className="truncate text-[11.5px] tracking-tight"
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
  const { activeProject } = useProject();
  const [colapsado, setColapsado] = useState(false);
  const [hidratado, setHidratado] = useState(false);

  /**
   * Estado inicial: si el usuario ya eligió, manda su preferencia. Si no,
   * se decide según el sidebar GLOBAL (`Sidebar.tsx` persiste su estado en
   * `obrapro_sidebar_collapsed` y refleja `body.sidebar-collapsed`):
   *  - Sidebar global visible → este riel arranca colapsado (solo iconos),
   *    para no apilar dos paneles de navegación del mismo ancho.
   *  - Sidebar global oculto  → este riel arranca abierto y pasa a ser la
   *    navegación principal del proyecto.
   */
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(LS_KEY);
      if (guardado === "true" || guardado === "false") {
        setColapsado(guardado === "true");
      } else {
        const globalOculto =
          document.body.classList.contains("sidebar-collapsed") ||
          window.localStorage.getItem("obrapro_sidebar_collapsed") === "true";
        setColapsado(!globalOculto);
      }
    } catch {
      /* almacenamiento no disponible (modo privado): se queda abierto */
    }
    setHidratado(true);
  }, []);

  const alternar = useCallback(() => {
    setColapsado((previo) => {
      const siguiente = !previo;
      try {
        window.localStorage.setItem(LS_KEY, String(siguiente));
      } catch {
        /* no-op */
      }
      return siguiente;
    });
  }, []);

  const base = `/dashboard/proyectos/${proyectoId}`;

  /**
   * Sufijo activo: se elige el MÁS LARGO que sea prefijo de la ruta actual,
   * para que `/abastecimiento/aprobaciones` no pierda contra un sufijo corto
   * y para que `/presupuesto/apu` marque «Presupuesto».
   */
  const sufijoActivo = useMemo(() => {
    if (!pathname) return null;
    const relativo = pathname.startsWith(base)
      ? pathname.slice(base.length) || "/"
      : null;
    if (relativo === null) return null;
    // La raíz del proyecto redirige a /resumen (page.tsx del [id]).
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

  const nombreProyecto = activeProject?.nombre?.trim();

  return (
    <motion.aside
      initial={false}
      animate={{ width: colapsado ? ANCHO_CERRADO : ANCHO_ABIERTO }}
      transition={hidratado ? { duration: DUR_NORMAL, ease: "easeOut" } : { duration: 0 }}
      className="sticky top-0 z-20 hidden shrink-0 self-start overflow-hidden md:block"
      style={{
        borderRight: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)",
      }}
      aria-label="Navegación del proyecto"
    >
      <div className="flex max-h-screen flex-col">
        {/* Cabecera: proyecto activo + toggle */}
        <div
          className={cn(
            "flex items-center gap-2 px-2.5 py-3",
            colapsado && "justify-center px-0",
          )}
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <AnimatePresence initial={false}>
            {!colapsado && (
              <motion.div
                key="titulo"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: DUR_FAST }}
                className="min-w-0 flex-1"
              >
                <div
                  className="text-[9.5px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: "var(--accent)" }}
                >
                  Proyecto
                </div>
                <div
                  className="mt-0.5 truncate text-[12px] font-bold leading-tight"
                  style={{ color: "var(--text-primary)" }}
                  title={nombreProyecto || undefined}
                >
                  {nombreProyecto || "Sin nombre"}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={alternar}
            aria-expanded={!colapsado}
            aria-label={
              colapsado
                ? "Expandir navegación del proyecto"
                : "Colapsar navegación del proyecto"
            }
            title={colapsado ? "Expandir" : "Colapsar"}
            className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {colapsado ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
          </button>
        </div>

        {/* Navegación */}
        <nav
          className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden py-2",
            colapsado ? "px-1.5" : "px-2",
          )}
        >
          {NAV_SECTIONS.map((seccion, indice) => (
            <div key={seccion.id} className={indice === 0 ? "" : "mt-3"}>
              {colapsado ? (
                indice === 0 ? null : (
                  <div
                    className="mx-auto mb-2 h-px w-5"
                    style={{ background: "var(--border-subtle)" }}
                  />
                )
              ) : (
                <div
                  className="px-2.5 pb-1 pt-1 text-[9.5px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {seccion.label}
                </div>
              )}
              <div className="space-y-[3px]">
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
            </div>
          ))}
        </nav>
      </div>
    </motion.aside>
  );
}
