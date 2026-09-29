"use client";

/**
 * ProjectSidebar — navegación contextual dentro de un proyecto.
 * Rediseño Brutalista B2B.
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
  Box,
  ChevronLeft
} from "lucide-react";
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
const ANCHO_ABIERTO = 240;
const ANCHO_CERRADO = 64;
const DUR_NORMAL = 0.2;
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
        "group flex items-center gap-3 transition-colors outline-none",
        colapsado ? "justify-center px-0 py-3 mx-1" : "px-4 py-2 mx-2",
        active
          ? "bg-orange-50/80 dark:bg-orange-900/10 text-[#F97316] font-bold border-l-[3px] border-[#F97316]"
          : "text-gray-500 border-l-[3px] border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800/50 hover:text-gray-900 dark:hover:text-gray-200",
      )}
    >
      <div className="flex items-center justify-center">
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
            className="truncate text-[12px] uppercase tracking-wider font-mono font-medium"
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

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(LS_KEY);
      if (guardado === "true" || guardado === "false") {
        setColapsado(guardado === "true");
      } else {
        const globalOculto =
          document.body.classList.contains("sidebar-collapsed") ||
          window.localStorage.getItem("obrapro_sidebar_collapsed_v2") === "true";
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

  return (
    <motion.aside
      initial={false}
      animate={{ width: colapsado ? ANCHO_CERRADO : ANCHO_ABIERTO }}
      transition={hidratado ? { duration: DUR_NORMAL, ease: "circOut" } : { duration: 0 }}
      className="sticky top-0 z-20 hidden shrink-0 self-start overflow-hidden md:block h-screen bg-white dark:bg-[#050505] border-r border-[var(--border-default)]"
      aria-label="Navegación del proyecto"
    >
      <div className="flex h-full flex-col">
        
        {/* Cabecera Brutalista */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-4 min-h-[72px] border-b border-[var(--border-default)] bg-white dark:bg-[#050505]",
            colapsado && "justify-center px-0",
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--border-default)]">
            <Box size={15} className="text-gray-500" />
          </div>
          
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
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-gray-500">
                  Módulos
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={alternar}
            className={cn(
              "flex h-7 w-7 flex-shrink-0 items-center justify-center border border-transparent text-gray-400 transition-colors hover:bg-gray-50 dark:hover:bg-zinc-800/50 hover:text-gray-700",
              colapsado && "h-10 w-10 border-[var(--border-default)] rounded-none"
            )}
          >
            {colapsado ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={14} />}
          </button>
        </div>

        {/* Navegación */}
        <nav
          className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden py-6 custom-scrollbar bg-white dark:bg-[#050505]",
          )}
        >
          <div className="mb-8">
            <Link
              href="/dashboard/proyectos"
              title={colapsado ? "Volver a Proyectos" : undefined}
              className={cn(
                "group flex items-center gap-3 transition-colors outline-none mx-2 py-2 bg-white dark:bg-[#050505] border border-[var(--border-default)] text-gray-500 hover:bg-orange-50/50 dark:hover:bg-orange-900/10 hover:text-[#F97316] hover:border-orange-200 dark:hover:border-orange-900/50",
                colapsado ? "justify-center px-0 mx-1" : "px-4",
              )}
            >
              <div className="flex items-center justify-center">
                <ChevronLeft
                  size={16}
                  strokeWidth={2.5}
                  className="flex-shrink-0"
                />
              </div>

              <AnimatePresence initial={false}>
                {!colapsado && (
                  <motion.span
                    initial={{ opacity: 0, x: -5 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -5 }}
                    transition={{ duration: DUR_FAST }}
                    className="truncate text-[12px] uppercase tracking-wider font-mono font-black"
                  >
                    PORTAFOLIO
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          </div>

          {NAV_SECTIONS.map((seccion, indice) => (
            <div key={seccion.id} className={indice === 0 ? "" : "mt-8"}>
              {colapsado ? (
                indice === 0 ? null : (
                  <div
                    className="mx-auto mb-4 h-px w-6 bg-[var(--text-primary)]"
                  />
                )
              ) : (
                <div className="px-5 pb-3 pt-1 flex items-center gap-2">
                  <span className="font-mono text-[10px] font-black uppercase tracking-[0.15em] text-[var(--text-muted)]">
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
