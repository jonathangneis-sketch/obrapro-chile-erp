"use client";

/**
 * ObraPro Chile — Panel Lateral Izquierdo (Alta Gama / Executive Enterprise).
 *
 * Arquitectura y Calidad Visual:
 *  1. Cabecera: Logotipo ObraPro + Toggle + Regla con acento arquitectónico
 *  2. Buscador ⌘K integrado y refinado
 *  3. Las 5 Secciones Corporativas en tarjetas táctiles con doble contenedor:
 *     - Gestión operativa (Proyectos, obras y comerciales)
 *     - Cadena de suministro (Abastecimiento, contratos y activos)
 *     - Personas y finanzas (Personal, pagos y tesorería)
 *     - Reportes e IA (Indicadores y asistente)
 *     - Cuenta y empresa (Perfil, equipo y suscripción)
 *     Con el panel angosto cada sección abre sus destinos en un menú al
 *     costado del ícono. Dentro de una obra el mismo panel muestra el menú de
 *     la obra (NavegacionObra) en lugar de las secciones.
 *  4. Subítems con marca activa de borde y guía vertical. "PRO" aparece solo
 *     cuando el plan de la empresa no incluye el módulo.
 *  5. Footer Ejecutivo:
 *     - Workspace / Usuario con avatar púrpura (#7c3aed), nombre, email y chevron.
 *     - Monospace "OBRAPRO CHILE V1.0 © 2026" con selector de tema modal y logout.
 *
 * Hay un solo panel lateral: fuera de una obra muestra el menú global; dentro
 * de una obra cambia su contenido por el menú de la obra. Ctrl+B / Cmd+B lo
 * oculta o lo muestra.
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { usePermissions } from "@/hooks/usePermissions";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { planIncluyeModulo, type ModuloPlan } from "@/lib/domain/billing/moduloAcceso";
import { planLimits, type Plan } from "@/types/billing";
import { sidebarConfig } from "@/config/sidebarConfig";
import SidebarToggle from "@/components/kernel/SidebarToggle";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import { BotonRecorridoIntro } from "@/components/kernel/RecorridoIntro";
import { cn } from "@/lib/utils";
import {
  FolderOpen,
  FolderKanban,
  LayoutDashboard,
  Gavel,
  Calculator,
  Briefcase,
  Box,
  ShoppingCart,
  Tractor,
  Building2,
  Users,
  DollarSign,
  Sparkles,
  Bot,
  PieChart,
  SlidersHorizontal,
  Hexagon,
  CreditCard,
  ChevronRight,
  ChevronDown,
  User,
  Palette,
  LogOut,
  X,
  Check,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CLASE_COLAPSADO,
  fijarColapso,
  leerPreferenciaColapso,
  menuColapsado,
  useMediaQuery,
  useMenuColapsado,
} from "@/components/kernel/sidebarColapso";
import NavegacionObra from "@/components/kernel/NavegacionObra";
import { proyectoDeRuta } from "@/components/kernel/menuObra";
import { useProject } from "@/contexts/ProjectContext";
import { ETIQUETA_FASE, faseDeProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import {
  EVENTO_ABRIR_MENU,
} from "@/components/kernel/eventosShell";
import BarraInferiorMovil from "@/components/kernel/BarraInferiorMovil";

// ── Tipos y Configuración ──────────────────────────────────────────────────

interface SubItemNav {
  id: string;
  name: string;
  href: string;
  icon: React.ElementType;
  permission?: string;
  /** Lo que el plan debe incluir; si no, se marca "PRO". */
  requierePlan?: ModuloPlan | "ia";
  matchPrefix?: string[];
  exact?: boolean;
}

interface SeccionNavCard {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  accent: {
    bg: string;
    border: string;
    text: string;
    hoverBorder: string;
  };
  sub: SubItemNav[];
}

const ACCENT_SOBRIO = {
  bg: "bg-[var(--bg-subtle)]",
  border: "border-[var(--border-default)]",
  text: "text-[var(--text-secondary)]",
  hoverBorder: "group-hover:border-[var(--border-strong)]",
};

export const SECCIONES_GLOBALES: SeccionNavCard[] = [
  {
    id: "sec_operativa",
    name: "Gestión operativa",
    description: "Proyectos, obras y comerciales",
    icon: FolderOpen,
    accent: ACCENT_SOBRIO,
    sub: [
      {
        id: "proyectos",
        name: "Portafolio de Proyectos",
        href: "/dashboard/proyectos",
        icon: FolderKanban,
        permission: "proyectos",
        matchPrefix: ["/dashboard/proyectos"],
      },
      {
        // El RouteGuard protege /apu con el módulo "proyectos" (ALIAS_MODULO_RUTA).
        id: "apu",
        name: "Precios Unitarios (APU)",
        href: "/dashboard/apu",
        icon: Calculator,
        permission: "proyectos",
        matchPrefix: ["/dashboard/apu", "/dashboard/apus", "/dashboard/catalogo"],
      },
      {
        id: "licitacion",
        name: "Licitaciones y Estudios",
        href: "/dashboard/licitaciones-estudios",
        icon: Gavel,
        permission: "licitaciones",
        matchPrefix: [
          "/dashboard/licitaciones-estudios",
          "/dashboard/licitacion",
        ],
      },
      {
        id: "crm",
        name: "Clientes y negocios",
        href: "/dashboard/crm",
        icon: Briefcase,
        permission: "crm",
        matchPrefix: ["/dashboard/crm"],
      },
    ],
  },
  {
    id: "sec_abastecimiento",
    name: "Cadena de suministro",
    description: "Compras, bodega y activos",
    icon: Box,
    accent: ACCENT_SOBRIO,
    sub: [
      {
        id: "abastecimiento-hub",
        name: "Centro de Abastecimiento",
        href: "/dashboard/abastecimiento",
        icon: ShoppingCart,
        permission: "abastecimiento",
        requierePlan: "abastecimiento",
        matchPrefix: ["/dashboard/abastecimiento"],
      },
      {
        id: "activos",
        name: "Activos y Maquinaria",
        href: "/dashboard/activos",
        icon: Tractor,
        permission: "activos",
        requierePlan: "activos",
        matchPrefix: ["/dashboard/activos"],
      },
    ],
  },
  {
    id: "sec_administracion",
    name: "Personas y finanzas",
    description: "Personal, pagos y tesorería",
    icon: Building2,
    accent: ACCENT_SOBRIO,
    sub: [
      {
        id: "rrhh",
        name: "Capital Humano",
        href: "/dashboard/rrhh",
        icon: Users,
        permission: "rrhh",
        requierePlan: "rrhh",
        matchPrefix: ["/dashboard/rrhh"],
      },
      {
        id: "finanzas",
        name: "Finanzas y Tesorería",
        href: "/dashboard/finanzas",
        icon: DollarSign,
        permission: "finanzas",
        requierePlan: "finanzas",
        matchPrefix: ["/dashboard/finanzas"],
      },
    ],
  },
  {
    id: "sec_inteligencia",
    name: "Reportes e IA",
    description: "Indicadores y asistente",
    icon: Sparkles,
    accent: ACCENT_SOBRIO,
    sub: [
      {
        id: "reportes",
        name: "Reportes y BI",
        href: "/dashboard/reportes/dashboard",
        icon: PieChart,
        permission: "reportes",
        requierePlan: "bi",
        matchPrefix: ["/dashboard/reportes"],
      },
      {
        id: "ia",
        name: "Asistente IA Normativo",
        href: "/dashboard/ia",
        icon: Bot,
        // Sin esto el menú lo mostraba a todos los roles y el RouteGuard
        // expulsaba a quien no tiene el módulo "ia".
        permission: "ia",
        requierePlan: "ia",
        matchPrefix: ["/dashboard/ia"],
      },
    ],
  },
  {
    id: "sec_config",
    name: "Cuenta y empresa",
    description: "Perfil, equipo y suscripción",
    icon: SlidersHorizontal,
    accent: ACCENT_SOBRIO,
    sub: [
      {
        id: "perfil",
        name: "Mi Cuenta",
        href: "/dashboard/perfil",
        icon: Hexagon,
        matchPrefix: ["/dashboard/perfil"],
      },
      {
        id: "empresa-hub",
        name: "Organización",
        href: "/dashboard/empresa",
        icon: Building2,
        // Sin permiso: el RouteGuard la deja abierta a cualquier miembro.
        matchPrefix: ["/dashboard/empresa"],
      },
      {
        id: "configuracion",
        name: "Configuración",
        href: "/dashboard/configuracion",
        icon: Users,
        permission: "configuracion",
        matchPrefix: ["/dashboard/configuracion"],
      },
      {
        id: "billing",
        name: "Suscripción y Pagos",
        href: "/dashboard/billing",
        icon: CreditCard,
        matchPrefix: ["/dashboard/billing"],
      },
    ],
  },
];

/** Menú que sale del panel: el de cada sección (angosto) y el de la cuenta. */
const CLASE_MENU =
  "w-64 p-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xl";

const CLASE_ACCION_CUENTA =
  "flex w-full items-center gap-2 px-3 py-2 rounded-lg text-[12px] text-left text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]";

const CLASES_ENLACE = (activo: boolean) =>
  cn(
    "relative flex items-center justify-between h-9 px-3 rounded-lg text-[12.5px] transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
    activo
      ? "bg-[var(--bg-subtle)] font-bold text-[var(--text-primary)] shadow-xs"
      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/70",
  );

// ── Insignia de plan ───────────────────────────────────────────────────────

function InsigniaPro() {
  return (
    <span
      title="Tu plan actual no incluye este módulo"
      className="text-[9.5px] font-mono font-semibold px-1.5 py-0.5 tracking-wider uppercase shrink-0 bg-transparent text-[var(--text-primary)] border border-[var(--border-strong)]"
    >
      PRO
    </span>
  );
}

function faltaEnPlan(sub: SubItemNav, plan: Plan): boolean {
  if (!sub.requierePlan) return false;
  return sub.requierePlan === "ia"
    ? !planLimits(plan).ia
    : !planIncluyeModulo(plan, sub.requierePlan);
}

/** Destino del panel. El mismo en la lista abierta y en el menú del panel angosto. */
function EnlaceDestino({
  sub,
  activo,
  marcarPro,
  onNavegar,
}: {
  sub: SubItemNav;
  activo: boolean;
  marcarPro: boolean;
  onNavegar: () => void;
}) {
  const IconoSub = sub.icon;
  return (
    <Link
      href={sub.href}
      onClick={onNavegar}
      aria-current={activo ? "page" : undefined}
      className={CLASES_ENLACE(activo)}
    >
      {/* Marca vertical izquierda de ítem activo */}
      {activo && (
        <span
          aria-hidden
          className="absolute inset-y-1.5 left-0 w-[2px] bg-[var(--primary)] rounded-full"
        />
      )}
      <div className="flex items-center gap-2.5 min-w-0">
        <IconoSub
          size={15}
          strokeWidth={activo ? 2.2 : 1.75}
          className={cn(
            "shrink-0 transition-colors",
            activo ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        />
        <span className="truncate">{sub.name}</span>
      </div>
      {marcarPro && <InsigniaPro />}
    </Link>
  );
}

// ── Hook: estado de ocultar el panel ───────────────────────────────────────
// Un solo estado para toda la app, también dentro de una obra: lo que el
// usuario oculta se mantiene al entrar y salir de un proyecto, y al recargar.

function useColapsoInicial() {
  useEffect(() => {
    document.body.classList.toggle(CLASE_COLAPSADO, leerPreferenciaColapso());
    return () => document.body.classList.remove(CLASE_COLAPSADO);
  }, []);
}

// ── Componente Principal ───────────────────────────────────────────────────

export default function Sidebar() {
  useColapsoInicial();

  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { workspaces, workspaceActivo, switchWorkspace } = useWorkspace();
  const { canAccess } = usePermissions();
  const { activeProject } = useProject();

  // Dentro de una obra, este mismo panel muestra el menú de la obra.
  const proyectoId = proyectoDeRuta(pathname);
  const obra =
    proyectoId && activeProject?.id === proyectoId ? activeProject : null;
  const nombreObra =
    obra && obra.nombre !== "Cargando..." ? obra.nombre : null;
  const etiquetaEstado = obra
    ? ETIQUETA_FASE[faseDeProyecto({ estado: obra.estado })]
    : null;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [temaAbierto, setTemaAbierto] = useState(false);
  const [userDropdownAbierto, setUserDropdownAbierto] = useState(false);
  /** Sección cuyo menú está abierto al costado (solo con el panel angosto). */
  const [seccionFlotante, setSeccionFlotante] = useState<string | null>(null);

  const { plan, loading: cargandoPlan } = usePlanCompartido();
  const marcarPro = (sub: SubItemNav) => !cargandoPlan && faltaEnPlan(sub, plan);

  // Bajo 1024 px el panel es un cajón a ancho completo: ahí nunca es angosto.
  const esEscritorio = useMediaQuery("(min-width: 1024px)");
  const colapsado = useMenuColapsado();
  const angosto = esEscritorio && colapsado;

  const cerrarTodo = () => {
    setUserDropdownAbierto(false);
    setMobileOpen(false);
  };

  // El menú del costado no sobrevive a un cambio de pantalla o de ancho: sin
  // esto reaparecía abierto al volver con "atrás" y entrar a otra obra.
  const [rutaPrevia, setRutaPrevia] = useState(pathname);
  if (rutaPrevia !== pathname) {
    setRutaPrevia(pathname);
    setSeccionFlotante(null);
  }
  if (!angosto && seccionFlotante !== null) setSeccionFlotante(null);

  // Estado de apertura de secciones — idéntico en SSR y cliente para evitar hydration mismatch
  const [seccionesAbiertas, setSeccionesAbiertas] = useState<
    Record<string, boolean>
  >({
    sec_operativa: true,
    sec_abastecimiento: false,
    sec_administracion: false,
    sec_inteligencia: false,
    sec_config: false,
  });

  // Restaurar estado guardado exclusivamente en el cliente tras el montaje
  useEffect(() => {
    try {
      const raw = localStorage.getItem("obrapro_sidebar_secciones_v2");
      if (raw) {
        const guardado = JSON.parse(raw);
        setSeccionesAbiertas((prev) => ({ ...prev, ...guardado }));
      }
    } catch {
      /* no-op */
    }
  }, []);

  // Auto-expandir la sección que contiene la ruta activa
  useEffect(() => {
    for (const seccion of SECCIONES_GLOBALES) {
      const match = seccion.sub.some((sub) => {
        if (sub.exact) return pathname === sub.href;
        if (sub.matchPrefix?.some((p) => pathname?.startsWith(p))) return true;
        return pathname === sub.href;
      });
      if (match) {
        setSeccionesAbiertas((prev) => {
          if (prev[seccion.id]) return prev;
          const next = { ...prev, [seccion.id]: true };
          try {
            localStorage.setItem(
              "obrapro_sidebar_secciones_v2",
              JSON.stringify(next),
            );
          } catch {}
          return next;
        });
        break;
      }
    }
  }, [pathname]);

  const toggleSeccion = (id: string) => {
    setSeccionesAbiertas((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(
          "obrapro_sidebar_secciones_v2",
          JSON.stringify(next),
        );
      } catch {}
      return next;
    });
  };

  // Filtrado de permisos
  const seccionesVisibles = useMemo(() => {
    return SECCIONES_GLOBALES.map((seccion) => {
      const subVisibles = seccion.sub.filter((s) => {
        if (sidebarConfig.hidden.includes(s.id)) return false;
        if (s.permission && !canAccess(s.permission)) return false;
        return true;
      });
      if (subVisibles.length === 0) return null;
      return {
        ...seccion,
        sub: subVisibles,
      };
    }).filter(Boolean) as SeccionNavCard[];
  }, [canAccess]);

  const esSubActivo = (sub: SubItemNav) => {
    if (sub.exact) return pathname === sub.href;
    if (sub.matchPrefix?.some((p) => pathname?.startsWith(p))) return true;
    return pathname === sub.href;
  };

  useEffect(() => {
    const alAbrir = () => setMobileOpen(true);
    window.addEventListener(EVENTO_ABRIR_MENU, alAbrir);
    return () => window.removeEventListener(EVENTO_ABRIR_MENU, alAbrir);
  }, []);

  // Cajón del celular: el foco entra al abrir, Escape cierra y el foco vuelve
  // al botón que lo abrió.
  const botonCerrarRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const previo = document.activeElement as HTMLElement | null;
    botonCerrarRef.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      // Si hay un menú o el selector de tema encima, Escape cierra eso primero.
      const encima = document.querySelector('[data-slot="popover-content"], [role="dialog"]');
      if (e.key === "Escape" && !encima) setMobileOpen(false);
    };
    window.addEventListener("keydown", alTeclear);
    return () => {
      window.removeEventListener("keydown", alTeclear);
      previo?.focus?.();
    };
  }, [mobileOpen]);

  // Ctrl+B / Cmd+B: oculta o muestra el panel. En escritorio es la misma
  // preferencia que el botón junto al logo; en el celular abre o cierra el
  // cajón. No actúa mientras se escribe en un campo.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if ((e.key ?? "").toLowerCase() !== "b") return;
      const destino = e.target;
      if (
        destino instanceof HTMLElement &&
        (destino.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(destino.tagName))
      ) {
        return;
      }
      e.preventDefault();
      if (window.matchMedia("(min-width: 1024px)").matches) {
        fijarColapso(!menuColapsado());
      } else {
        setMobileOpen((abierto) => !abierto);
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  const nombreUsuario =
    workspaceActivo?.nombre ||
    user?.displayName ||
    (user?.email ? user.email.split("@")[0] : "Mi cuenta");

  const emailUsuario = user?.email || "";

  return (
    <>
      <ThemeSelector
        isOpen={temaAbierto}
        onClose={() => setTemaAbierto(false)}
      />

      {/* Backdrop móvil con desenfoque de cristal */}
      {mobileOpen && (
        <div
          aria-hidden
          className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id="main-sidebar-aside"
        aria-label="Panel lateral"
        // Cajón cerrado: fuera de pantalla y fuera del recorrido con teclado.
        inert={!esEscritorio && !mobileOpen}
        className={cn(
          "fixed inset-y-0 left-0 z-[80] flex h-full shrink-0 flex-col overflow-hidden",
          "border-r border-[var(--border-default)] bg-[var(--bg-surface)]",
          "transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          "lg:static lg:z-auto lg:translate-x-0 lg:transition-none",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* ── Cabecera: Logotipo + Toggle ── */}
        <div className="sb-cabecera flex h-[var(--shell-header-h)] shrink-0 items-center justify-between border-b border-[var(--border-default)] px-5 bg-[var(--bg-surface)]">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center text-[var(--text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] min-w-0"
            aria-label="Ir al inicio"
          >
            <span className="sb-logo-completo block transition-opacity duration-200">
              <ObraProLogo variante="logotipo" alto={27} />
            </span>
            <span className="sb-logo-isotipo hidden transition-opacity duration-200">
              <ObraProLogo variante="isotipo" alto={25} />
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <SidebarToggle className="sb-toggle-cabecera" />

            <button
              ref={botonCerrarRef}
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
              className="flex h-11 w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] lg:hidden"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* ── Navegación Principal: Centro de Operaciones + Secciones Corporativas ── */}
        {!proyectoId && (
        <nav
          aria-label="Secciones corporativas"
          data-recorrido="menu"
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-2.5 space-y-2"
        >
          {/* Master Item: Centro de Operaciones (Dashboard Ejecutivo Global) */}
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            title="Centro de Operaciones"
            className={cn(
              "sb-fila w-full flex items-center justify-between p-2 rounded-xl transition-colors duration-200 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] cursor-pointer group",
              pathname === "/dashboard"
                ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold shadow-xs"
                : "hover:bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 transition-transform duration-200 shadow-2xs",
                  pathname === "/dashboard"
                    ? "bg-[var(--primary)]/[0.08] border-[var(--primary)]/35 text-[var(--primary)] scale-[1.03]"
                    : "bg-[var(--bg-subtle)] border-[var(--border-default)] text-[var(--text-secondary)] group-hover:border-[var(--border-strong)] group-hover:text-[var(--text-primary)]",
                )}
              >
                <LayoutDashboard size={17} strokeWidth={1.8} />
              </div>
              <div className="sidebar-label flex-1 min-w-0 text-left">
                <div className="text-[13px] font-semibold font-sora text-[var(--text-primary)] uppercase truncate leading-tight opacity-95">
                  Centro de Operaciones
                </div>
                <div className="text-[10px] text-[var(--text-muted)] font-medium truncate mt-0.5 leading-snug">
                  Visión ejecutiva del negocio
                </div>
              </div>
            </div>
          </Link>

          {/* Divisor arquitectónico entre Dashboard y Áreas Operativas */}
          <div className="sidebar-label px-2 py-1">
            <div className="h-px bg-[var(--border-subtle)] w-full opacity-60" />
          </div>
          <div className="sb-linea-rotulo" />

          {seccionesVisibles.map((seccion) => {
            const abierta = seccionesAbiertas[seccion.id] ?? false;
            const tieneSubActivo = seccion.sub.some(esSubActivo);
            const IconoSeccion = seccion.icon;
            const clasesFila = cn(
                    "sb-fila w-full flex items-center justify-between p-2 rounded-xl transition-colors duration-200 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] cursor-pointer",
                    tieneSubActivo
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                      : "hover:bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                  );
            const contenidoFila = (
              <>
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Caja de ícono sobrio y profesional de alta gama */}
                    <div
                      className={cn(
                        "w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 transition-transform duration-200 shadow-2xs",
                        tieneSubActivo
                          ? "bg-[var(--primary)]/[0.08] border-[var(--primary)]/35 text-[var(--primary)] scale-[1.03]"
                          : "bg-[var(--bg-subtle)] border-[var(--border-default)] text-[var(--text-secondary)] group-hover:border-[var(--border-strong)] group-hover:text-[var(--text-primary)]",
                      )}
                    >
                      <IconoSeccion size={17} strokeWidth={1.8} />
                    </div>

                    {/* Título en Sora mayúsculas con espaciado técnico + Subtítulo */}
                    <div className="sidebar-label flex-1 min-w-0 text-left">
                      <div className="text-[13px] font-semibold font-sora text-[var(--text-primary)] uppercase truncate leading-tight opacity-95">
                        {seccion.name}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] font-medium truncate mt-0.5 leading-snug">
                        {seccion.description}
                      </div>
                    </div>
                  </div>

                  {/* Flecha chevron idéntica al screenshot con rotación suave */}
                  <div className="sidebar-label shrink-0 pl-1">
                    <ChevronRight
                      size={14}
                      className={cn(
                        "text-[var(--text-muted)] transition-transform duration-200 flex-shrink-0",
                        abierta
                          ? "rotate-90 text-[var(--text-primary)] opacity-90"
                          : "rotate-0 opacity-60",
                      )}
                    />
                  </div>
              </>
            );

            return (
              <div key={seccion.id} className="group">
                {/* ── Fila de Sección con Clic Táctil y Caja de Ícono de Alta Gama ── */}
                {angosto ? (
                  <Popover
                    open={seccionFlotante === seccion.id}
                    onOpenChange={(abrir) => setSeccionFlotante(abrir ? seccion.id : null)}
                  >
                    <PopoverTrigger
                      title={seccion.name}
                      aria-label={seccion.name}
                      className={clasesFila}
                    >
                      {contenidoFila}
                    </PopoverTrigger>
                    <PopoverContent
                      side="right"
                      align="start"
                      sideOffset={12}
                      data-testid={`menu-flotante-${seccion.id}`}
                      className={cn(CLASE_MENU, "gap-1")}
                    >
                      <p className="px-3 pt-1.5 pb-1 text-[10.5px] font-bold font-sora uppercase tracking-[0.11em] text-[var(--text-primary)]">
                        {seccion.name}
                      </p>
                      {seccion.sub.map((sub) => (
                        <EnlaceDestino
                          key={sub.id}
                          sub={sub}
                          activo={esSubActivo(sub)}
                          marcarPro={marcarPro(sub)}
                          onNavegar={() => setSeccionFlotante(null)}
                        />
                      ))}
                    </PopoverContent>
                  </Popover>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleSeccion(seccion.id)}
                    aria-expanded={abierta}
                    title={seccion.name}
                    className={clasesFila}
                  >
                    {contenidoFila}
                  </button>
                )}

                {/* ── Subítems al expandir con línea vertical y badges ── */}
                {abierta && !angosto && (
                  <div className="sb-subitems mt-1.5 mb-2 ml-4 pl-2.5 border-l border-[var(--border-subtle)] space-y-1">
                    {seccion.sub.map((sub) => (
                      <EnlaceDestino
                        key={sub.id}
                        sub={sub}
                        activo={esSubActivo(sub)}
                        marcarPro={marcarPro(sub)}
                        onNavegar={() => setMobileOpen(false)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        )}

        {/* ── Dentro de una obra: el menú de la obra reemplaza al global ── */}
        {proyectoId && (
          <div className="flex min-h-0 flex-1 flex-col px-3.5 py-2.5">
            <NavegacionObra
              proyectoId={proyectoId}
              pathname={pathname}
              nombre={nombreObra}
              etiquetaEstado={etiquetaEstado}
              onNavegar={() => setMobileOpen(false)}
              angosto={angosto}
            />
          </div>
        )}

        {/* ── Footer Corporativo Alta Gama ── */}
        <div className="shrink-0 border-t border-[var(--border-default)] p-3.5 bg-[var(--bg-surface)]">
          {/* Tarjeta de Usuario con Popover */}
          <Popover
            open={userDropdownAbierto}
            onOpenChange={setUserDropdownAbierto}
          >
            <PopoverTrigger
              className={cn(
                "sb-fila w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors duration-200 outline-none foco-visible cursor-pointer border border-transparent",
                "hover:bg-[var(--bg-subtle)] hover:border-[var(--border-subtle)] focus-visible:bg-[var(--bg-subtle)]",
              )}
              aria-label={`Menú de ${nombreUsuario}`}
              data-recorrido="cuenta"
            >
              {/* Avatar sobrio ejecutivo de alta gama */}
              <div className="w-8 h-8 bg-[var(--text-primary)] text-[var(--bg-surface)] border border-[var(--text-primary)] flex items-center justify-center shrink-0 font-mono text-[11px] font-bold">
                <User size={15} strokeWidth={1.8} />
              </div>

              <div className="sidebar-label flex-1 min-w-0">
                <div className="text-[12px] font-bold text-[var(--text-primary)] truncate leading-tight">
                  {nombreUsuario}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5 font-medium">
                  {emailUsuario}
                </div>
              </div>

              <ChevronDown
                size={14}
                className="sidebar-label shrink-0 text-[var(--text-muted)] opacity-70 group-hover:opacity-100 transition-opacity"
              />
            </PopoverTrigger>

            <PopoverContent
              side="top"
              align="start"
              sideOffset={8}
              className={CLASE_MENU}
              // El cajón del celular está en z-80: con la capa normal el menú
              // se abría detrás y no se podía usar.
              positionerClassName="z-[90]"
            >
              <div className="px-3 py-2 border-b border-[var(--border-subtle)]">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Espacios de trabajo
                </div>
              </div>
              <div className="py-1 max-h-48 overflow-y-auto">
                {workspaces.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => {
                      setUserDropdownAbierto(false);
                      void switchWorkspace(org.id);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2 rounded-lg text-[12px] transition-colors",
                      org.id === workspaceActivo?.id
                        ? "bg-[var(--bg-subtle)] font-bold text-[var(--primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    <span className="truncate">{org.nombre}</span>
                    {org.id === workspaceActivo?.id && <Check size={14} />}
                  </button>
                ))}
              </div>
              <div className="pt-1 border-t border-[var(--border-subtle)]">
                <Link
                  href="/dashboard/perfil"
                  onClick={cerrarTodo}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Hexagon size={14} />
                  <span>Mi Cuenta</span>
                </Link>
                <Link
                  href="/dashboard/empresa"
                  onClick={cerrarTodo}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Building2 size={14} />
                  <span>Organización</span>
                </Link>
                <BotonRecorridoIntro onAbrir={() => setUserDropdownAbierto(false)} />
                {/* Con el panel angosto los botones del pie no se ven: el tema y
                    la salida tienen que estar también aquí. */}
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownAbierto(false);
                    setTemaAbierto(true);
                  }}
                  className={CLASE_ACCION_CUENTA}
                >
                  <Palette size={14} />
                  <span>Cambiar tema de color</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut?.()}
                  className={CLASE_ACCION_CUENTA}
                >
                  <LogOut size={14} />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </PopoverContent>
          </Popover>

          {/* Fila Inferior: Versión + Paleta de Temas + Logout */}
          <div className="sidebar-label flex items-center justify-between pt-3 px-1 text-[var(--text-muted)]">
            <div className="font-mono text-[9.5px] font-semibold tracking-wider uppercase text-[var(--text-muted)] leading-tight">
              OBRAPRO CHILE{" "}
              <span className="font-normal" suppressHydrationWarning>
                © {new Date().getFullYear()}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTemaAbierto(true)}
                title="Cambiar tema de color"
                aria-label="Cambiar tema de color"
                className="inline-flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] cursor-pointer"
              >
                <Palette size={15} strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => signOut?.()}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="inline-flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center hover:bg-[var(--bg-subtle)] hover:text-[var(--status-error)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] cursor-pointer"
              >
                <LogOut size={15} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Botón para expandir cuando el menú está colapsado (76px) */}
          <div className="sb-toggle-foot pt-2 justify-center">
            <SidebarToggle className="h-8 w-8 flex mx-auto" />
          </div>
        </div>
      </aside>

      {/* ── Barra inferior móvil ── */}
      <BarraInferiorMovil onAbrirMenu={() => setMobileOpen(true)} />
    </>
  );
}
