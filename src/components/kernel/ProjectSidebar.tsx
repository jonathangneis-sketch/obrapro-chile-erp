"use client";

/**
 * ProjectSidebar — navegación contextual dentro de un proyecto.
 * Rediseño Premium: Integra glassmorphism, tipografía mejorada y micro-animaciones.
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
  suffix: string;
  label: string;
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
      { suffix: "/abastecimiento/aprobaciones", label: "Aprobaciones OC", icon: ShoppingCart },
      { suffix: "/permisos", label: "Permisos", icon: Stamp },
      { suffix: "/documentacion", label: "Documentación", icon: FolderOpen },
      { suffix: "/ia", label: "Asistente IA", icon: Sparkles },
    ],
  },
];

const LS_KEY = "obrapro_project_sidebar_collapsed";
const ANCHO_ABIERTO = 240; // Levemente más ancho para premium feel
const ANCHO_CERRADO = 64;
const DUR_NORMAL = 0.25; // Más suave
const DUR_FAST = 0.15;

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
        "relative flex items-center gap-3 rounded-[12px] transition-all duration-300 outline-none group overflow-hidden",
        colapsado ? "justify-center px-0 py-2.5 mx-1" : "px-3 py-2 mx-2",
        active
          ? "bg-blue-50/80 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
          : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/5",
      )}
    >
      {active && (
        <motion.span
          layoutId="project-sidebar-active-bar"
          transition={{ duration: DUR_NORMAL, ease: "circOut" }}
          className="absolute left-0 top-1/2 h-[60%] w-[3px] -translate-y-1/2 rounded-r-full bg-blue-600 dark:bg-blue-500"
        />
      )}
      
      {/* Icon Wrapper for micro-animations */}
      <div className={cn(
        "flex items-center justify-center transition-transform duration-300 ease-out",
        !active && "group-hover:scale-110",
        active && "scale-105"
      )}>
        <Icon
          size={16}
          strokeWidth={active ? 2.5 : 2}
          className="flex-shrink-0"
        />
      </div>

      <AnimatePresence initial={false}>
        {!colapsado && (
          <motion.span
            key="label"
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -5 }}
            transition={{ duration: DUR_FAST }}
            className="truncate text-[12px] tracking-tight"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Hover Light Effect */}
      {!active && !colapsado && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out pointer-events-none" />
      )}
    </Link>
  );
}

// ── Sidebar ────────────────────────────────────────────────────────────────

export default function ProjectSidebar({ proyectoId }: { proyectoId: string }) {
  const pathname = usePathname();
  const { activeProject } = useProject();
  const [colapsado, setColapsado] = useState(false);
  const [hidratado, setHidratado] = useState(false);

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

  const nombreProyecto = activeProject?.nombre?.trim();

  return (
    <motion.aside
      initial={false}
      animate={{ width: colapsado ? ANCHO_CERRADO : ANCHO_ABIERTO }}
      transition={hidratado ? { duration: DUR_NORMAL, ease: "circOut" } : { duration: 0 }}
      className="sticky top-0 z-20 hidden shrink-0 self-start overflow-hidden md:block h-screen"
      style={{
        borderRight: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)",
      }}
      aria-label="Navegación del proyecto"
    >
      <div className="flex h-full flex-col backdrop-blur-2xl bg-white/50 dark:bg-[#050505]/50">
        
        {/* Cabecera: proyecto activo + toggle */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-4 min-h-[72px]",
            colapsado && "justify-center px-0 flex-col gap-1",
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
                className="min-w-0 flex-1 flex flex-col justify-center"
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500">
                    Centro de Mando
                  </span>
                </div>
                <div
                  className="truncate text-[13px] font-bold text-zinc-900 dark:text-zinc-100"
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
            className={cn(
              "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-white",
              colapsado && "h-10 w-10 bg-black/5 dark:bg-white/5 rounded-[12px]"
            )}
          >
            {colapsado ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={14} />}
          </button>
        </div>

        {/* Navegación */}
        <nav
          className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden py-4 custom-scrollbar",
          )}
        >
          {NAV_SECTIONS.map((seccion, indice) => (
            <div key={seccion.id} className={indice === 0 ? "" : "mt-5"}>
              {colapsado ? (
                indice === 0 ? null : (
                  <div
                    className="mx-auto mb-3 h-px w-6 rounded-full bg-zinc-200 dark:bg-zinc-800"
                  />
                )
              ) : (
                <div className="px-5 pb-2 pt-1 flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 dark:text-zinc-500">
                    {seccion.label}
                  </span>
                </div>
              )}
              <div className="space-y-1">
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
