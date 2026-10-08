"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { sidebarConfig } from "@/config/sidebarConfig";
import { usePermissions } from "@/hooks/usePermissions";
import WorkspaceSwitcher from "@/components/kernel/WorkspaceSwitcher";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import SidebarToggle from "@/components/kernel/SidebarToggle";
import {
  Home,
  FolderOpen,
  DollarSign,
  Users,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  LogOut,
  Menu,
  X,
  Palette,
  Search,
  Package,
  Calendar,
  HardHat,
  GitMerge,
  Building2,
  Layers,
  LayoutGrid,
  Boxes,
  Truck,
  Briefcase,
  Layers3,
  Network,
  SlidersHorizontal,
  Hexagon,
  WalletCards,
  PieChart,
  LayoutDashboard,
  Receipt,
  Hash,
  Gavel,
  Ruler,
  FileOutput,
  ShoppingCart,
} from "lucide-react";

// ── Tipos ──────────────────────────────────────────────────────────────────
type SubItem = {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: "beta" | "pronto" | "pro" | "core" | "nuevo" | string;
};
type SectionAccent = "blue" | "emerald" | "purple" | "amber";

type NavItem = {
  id: string;
  name: string;
  icon: React.ElementType;
  href?: string;
  permission?: string;
  sub?: SubItem[];
  badge?: "beta" | "pronto" | "pro" | "core" | "nuevo" | string;
  isSection?: boolean;
  description?: string;
  accent?: SectionAccent;
};

// Clases LITERALES (no armar `bg-${accent}-500/10` por template string: el
// compilador JIT de Tailwind no las detecta si no existen tal cual en el código).
const SECTION_ACCENT: Record<
  SectionAccent,
  { iconBg: string; iconText: string; iconBorder: string }
> = {
  blue: {
    iconBg: "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)]",
    iconText: "text-[var(--status-info)]",
    iconBorder: "border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
  },
  emerald: {
    iconBg: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)]",
    iconText: "text-[var(--status-success)]",
    iconBorder: "border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
  },
  purple: {
    iconBg: "bg-[color-mix(in_srgb,var(--primary)_10%,transparent)]",
    iconText: "text-[var(--primary)]",
    iconBorder: "border-[color-mix(in_srgb,var(--primary)_20%,transparent)]",
  },
  amber: {
    iconBg: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]",
    iconText: "text-[var(--status-warning)]",
    iconBorder: "border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
  },
};

function SectionHeaderContent({
  icon: Icon,
  accent,
  name,
  description,
  abierta,
  showChevron = true,
}: {
  icon: React.ElementType;
  accent: SectionAccent;
  name: string;
  description: string;
  abierta: boolean;
  showChevron?: boolean;
}) {
  const a = SECTION_ACCENT[accent];
  return (
    <div className="flex items-center gap-3 w-full">
      <div
        className={cn(
          "w-8 h-8 rounded-none flex items-center justify-center border flex-shrink-0 transition-transform duration-300",
          a.iconBg,
          a.iconText,
          a.iconBorder,
        )}
      >
        <Icon size={14} strokeWidth={2} />
      </div>
      <div className="flex-1 min-w-0 text-left">
        <span className="block text-[10px] font-bold font-sora uppercase tracking-[0.2em] text-[var(--text-primary)] opacity-90">
          {name}
        </span>
        <span className="block text-[9.5px] text-[var(--text-muted)] font-medium truncate mt-0.5">
          {description}
        </span>
      </div>
      {showChevron && (
        <ChevronDown
          size={13}
          className="text-[var(--text-muted)] opacity-60 transition-transform duration-200 flex-shrink-0"
          style={{ transform: abierta ? "none" : "rotate(-90deg)" }}
        />
      )}
    </div>
  );
}

// ── Navegación principal ───────────────────────────────────────────────────
// Organizada por FASE DE TRABAJO (no por departamento): el flujo de valor
// (preconstrucción = wedge) arriba; empresa al medio; material de consulta
// al final. Reorganización 21-jul-2026 tras auditoría de IA de navegación.
const MAIN_NAV: NavItem[] = [
  {
    id: "operations",
    name: "Centro de Operaciones",
    icon: Home,
    href: "/dashboard",
  },

  {
    id: "sec_core",
    name: "Gestión Operativa",
    icon: FolderOpen,
    isSection: true,
    description: "Proyectos, obras y comerciales",
    accent: "blue",
  },
  {
    id: "proyectos",
    name: "Portafolio de Proyectos",
    icon: LayoutGrid,
    permission: "proyectos",
    href: "/dashboard/proyectos",
    badge: "core",
  },
  {
    id: "licitacion",
    name: "Licitaciones y Estudios",
    icon: Gavel,
    permission: "licitaciones",
    href: "/dashboard/licitaciones-estudios",
    badge: "core",
  },
  {
    id: "crm",
    name: "CRM Comercial",
    icon: Briefcase,
    permission: "crm",
    href: "/dashboard/crm",
    badge: "core",
  },

  {
    id: "sec_abastecimiento",
    name: "Cadena de Suministro",
    icon: Package,
    isSection: true,
    description: "Abastecimiento, contratos y activos",
    accent: "amber",
  },
  {
    id: "abastecimiento-hub",
    name: "Centro de Abastecimiento",
    icon: ShoppingCart,
    permission: "abastecimiento",
    href: "/dashboard/abastecimiento",
    badge: "core",
  },

  {
    id: "sec_empresa",
    name: "Administración y Finanzas",
    icon: Building2,
    isSection: true,
    description: "Personal y finanzas",
    accent: "emerald",
  },
  {
    id: "rrhh",
    name: "Capital Humano",
    icon: Users,
    permission: "rrhh",
    href: "/dashboard/rrhh",
    badge: "core",
  },
  {
    id: "finanzas",
    name: "Finanzas y Tesorería",
    icon: DollarSign,
    permission: "finanzas",
    href: "/dashboard/finanzas",
    badge: "pro",
  },

  {
    id: "sec_inteligencia",
    name: "Inteligencia y Reportes",
    icon: Sparkles,
    isSection: true,
    description: "Reportes y análisis de datos",
    accent: "purple",
  },
  {
    id: "reportes",
    name: "Reportes y BI",
    icon: PieChart,
    permission: "reportes",
    href: "/dashboard/reportes/dashboard",
    badge: "pro",
  },

  {
    id: "sec_config",
    name: "Configuración Global",
    icon: SlidersHorizontal,
    isSection: true,
    description: "Cuenta, organización y seguridad",
    accent: "amber",
  },
  {
    id: "perfil",
    name: "Mi Cuenta",
    icon: Hexagon,
    href: "/dashboard/perfil",
  },
  {
    id: "empresa-hub",
    name: "Organización",
    icon: Building2,
    permission: "empresa",
    href: "/dashboard/empresa",
  },
  {
    id: "configuracion",
    name: "Equipo de Trabajo",
    icon: Users,
    permission: "configuracion",
    href: "/dashboard/configuracion",
  },
];

// ── Navegación por proyecto ────────────────────────────────────────────────
// El WEDGE (cubicación → presupuesto → programación → propuesta) va primero,
// numerado y en orden de trabajo: la navegación cuenta el flujo de valor.
// "Calidad y SSOMA" + "Prevención SSO" se fusionan (SSOMA ya incluye SSO).

// ── Badge ──────────────────────────────────────────────────────────────────
function Badge({
  tipo,
}: {
  tipo: "beta" | "pronto" | "pro" | "core" | "nuevo" | string;
}) {
  if (tipo === "core") {
    return (
      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none tracking-widest uppercase flex-shrink-0 bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]">
        CORE
      </span>
    );
  }
  if (tipo === "pro") {
    return (
      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none tracking-widest uppercase flex-shrink-0 bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
        PRO
      </span>
    );
  }
  if (tipo === "beta") {
    return (
      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none tracking-widest uppercase flex-shrink-0 bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
        BETA
      </span>
    );
  }
  if (tipo === "nuevo") {
    return (
      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none tracking-widest uppercase flex-shrink-0 bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)] border border-[color-mix(in_srgb,var(--primary)_30%,transparent)]">
        NUEVO
      </span>
    );
  }
  return (
    <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none tracking-widest uppercase flex-shrink-0 bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
      {tipo === "pronto" ? "PRONTO" : tipo.toUpperCase()}
    </span>
  );
}

// ── Logo ObraPro ───────────────────────────────────────────────────────────
function LogoObraPro({ onClose }: { onClose?: () => void }) {
  return (
    <div
      className="flex items-center justify-between px-5 py-6 relative"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
    >
      <Link href="/dashboard" className="min-w-0 text-[var(--text-primary)]" aria-label="Ir al inicio">
        <ObraProLogo variante="completo" alto={34} />
      </Link>

      <div className="flex items-center gap-1 relative z-20">
        {/* Toggle para ocultar sidebar (desktop) */}
        <button
          onClick={() => {
            const isCollapsed =
              document.body.classList.contains("sidebar-collapsed");
            document.body.classList.toggle("sidebar-collapsed", !isCollapsed);
            guardarPreferenciaColapso(!isCollapsed);
          }}
          className="hidden lg:flex p-1.5 transition-colors rounded-none hover:bg-[var(--bg-subtle)]"
          style={{ color: "var(--text-muted)" }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.color = "var(--text-primary)")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.color = "var(--text-muted)")
          }
          title="Ocultar panel"
          id="btn-collapse-sidebar"
        >
          <ChevronLeft size={16} />
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 transition-colors lg:hidden"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.color = "var(--text-primary)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.color = "var(--text-muted)")
            }
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

// ── MainNav ────────────────────────────────────────────────────────────────
function MainNav({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const { canAccess, getRole, ready } = usePermissions();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showTheme, setShowTheme] = useState(false);
  const toggle = (id: string) =>
    setExpanded((p) => {
      const next = { ...p, [id]: !p[id] };
      try {
        localStorage.setItem("obrapro_sidebar_expanded", JSON.stringify(next));
      } catch {
        /* no-op */
      }
      return next;
    });

  const isActive = (href?: string) => {
    if (!href) return false;
    return href === "/dashboard"
      ? pathname === href
      : !!pathname?.startsWith(href);
  };
  const isSubActive = (href: string) =>
    href === "/dashboard/proyectos"
      ? pathname === href
      : !!pathname?.startsWith(href);

  useEffect(() => {
    let restored: Record<string, boolean> = {};
    try {
      const saved = localStorage.getItem("obrapro_sidebar_expanded");
      if (saved) restored = JSON.parse(saved) as Record<string, boolean>;
    } catch {
      /* no-op */
    }
    const activeGroup = MAIN_NAV.find((it) =>
      it.sub?.some((s) => isSubActive(s.href)),
    );
    if (activeGroup) restored[activeGroup.id] = true;
    setExpanded(restored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const visibleNav = useMemo(() => {
    const pasaFiltro = (item: (typeof MAIN_NAV)[number]) => {
      if (sidebarConfig.hidden.includes(item.id)) return false;
      return !item.permission || canAccess(item.permission);
    };

    const items = MAIN_NAV.filter(pasaFiltro);

    // Un encabezado de sección no declara `permission`, así que sobrevivía al
    // filtro aunque TODOS sus módulos quedaran ocultos: se veía el título
    // ("Administración y Finanzas") sin nada debajo, como si el menú estuviera
    // roto. Se descarta toda sección que quede sin hijos visibles.
    return items.filter((item, i) => {
      if (!item.isSection) return true;
      const siguiente = items.slice(i + 1);
      const finDeSeccion = siguiente.findIndex((x) => x.isSection);
      const hijos =
        finDeSeccion === -1 ? siguiente : siguiente.slice(0, finDeSeccion);
      return hijos.length > 0;
    });
  }, [canAccess]);

  /**
   * Módulos que existen, están construidos, y este rol no puede ver.
   *
   * El filtro de arriba los descarta en silencio —y con ellos la sección
   * entera, cuando ninguno de sus hijos sobrevive—, así que un módulo oculto
   * por permisos y un módulo inexistente se ven exactamente igual. El dueño de
   * una cuenta puede concluir que su producto no incluye Abastecimiento cuando
   * en realidad tiene trece pantallas construidas del otro lado de un permiso.
   *
   * Es la misma clase de falla que este proyecto viene corrigiendo: el sistema
   * toma una decisión razonable y no la comunica. Acá se comunica.
   */
  const modulosOcultos = useMemo(
    () =>
      MAIN_NAV.filter(
        (item) =>
          !item.isSection &&
          item.permission &&
          !sidebarConfig.hidden.includes(item.id) &&
          !canAccess(item.permission),
      ).map((item) => item.name),
    [canAccess],
  );

  // ── Secciones colapsables ──────────────────────────────────────────────
  // El menú mostraba 16 módulos con el mismo peso visual y abrumaba: un
  // usuario nuevo no sabía por dónde empezar. Ahora solo "Preconstrucción"
  // (donde vive el flujo de trabajo real) viene abierta; "Empresa" y
  // "Recursos" se abren al hacer clic, o solas si estás dentro de una.
  const sectionOfItem = useMemo(() => {
    const map: Record<string, string> = {};
    let current = "";
    for (const it of MAIN_NAV) {
      if (it.isSection) {
        current = it.id;
        continue;
      }
      map[it.id] = current;
    }
    return map;
  }, []);

  // ⚠ FIX (06-ago-2026): existía un segundo bloque "Ajustes y Sistema"
  // hardcodeado en el footer del nav, con sus propios ítems ("Configuración
  // del Sistema", "Suscripción y Pagos") — duplicaba casi 1:1 la sección
  // "Sistema" de MAIN_NAV (misma URL /dashboard/configuracion con otro
  // nombre). Quedó de una reorganización parcial: "Sistema" se agregó a
  // MAIN_NAV el 21-jul-2026 pero nadie retiró el bloque viejo. Se
  // consolidó todo en la sección "Sistema" de MAIN_NAV (ver
  // "Suscripción y Pagos" ahí arriba) y se eliminó este bloque duplicado.

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    sec_estudios_proyectos: true,
    sec_empresa: false,
    sec_recursos: false,
  });

  // Si la ruta activa vive dentro de una sección cerrada, se abre sola.
  useEffect(() => {
    const activo = MAIN_NAV.find(
      (it) => !it.isSection && it.href && isActive(it.href),
    );
    const sec = activo ? sectionOfItem[activo.id] : "";
    if (sec)
      setOpenSections((prev) => (prev[sec] ? prev : { ...prev, [sec]: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const toggleSection = (id: string) =>
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div
      className="flex flex-col h-full bg-transparent"
      style={{ borderRight: "1px solid var(--border-subtle)" }}
    >
      <ThemeSelector isOpen={showTheme} onClose={() => setShowTheme(false)} />

      {/* El encabezado del menú móvil (logo + cerrar) vive en el <aside> de Sidebar. */}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          if (item.isSection) {
            const abierta = openSections[item.id] ?? true;
            return (
              <button
                key={item.id}
                onClick={() => toggleSection(item.id)}
                aria-expanded={abierta}
                className="w-full mt-8 mb-3 px-4 group cursor-pointer"
              >
                <SectionHeaderContent
                  icon={item.icon}
                  accent={item.accent ?? "blue"}
                  name={item.name}
                  description={item.description ?? ""}
                  abierta={abierta}
                />
              </button>
            );
          }

          // Ítem dentro de una sección cerrada → no se muestra.
          const seccion = sectionOfItem[item.id];
          if (seccion && !(openSections[seccion] ?? true)) return null;

          const hasSub = !!item.sub?.length;
          const active = isActive(item.href);
          const isExp = expanded[item.id] ?? false;
          const groupActive = !!item.sub?.some((s) => isSubActive(s.href));

          if (!hasSub && item.href) {
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                className="block group mb-1.5"
              >
                <div
                  className={cn(
                    "relative flex items-center gap-3.5 px-4 py-3 rounded-none transition-all duration-300 overflow-hidden",
                    active
                      ? "text-[var(--primary)] font-mono font-bold bg-[var(--bg-surface)] border border-[var(--primary)]"
                      : "text-[var(--text-secondary)] font-mono hover:text-[var(--text-primary)] bg-transparent border border-transparent",
                  )}
                >
                  {active && (
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)] rounded-none" />
                  )}
                  <item.icon
                    size={18}
                    className={cn(
                      "flex-shrink-0 transition-all duration-300 relative z-10",
                      active
                        ? "text-[var(--primary)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
                    )}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span className="flex-1 relative z-10 tracking-wide text-xs">
                    {item.name}
                  </span>
                  {/* show 'pronto' badge if configured */}
                  {(item.badge || sidebarConfig.pronto.includes(item.id)) && (
                    <Badge
                      tipo={
                        item.badge ??
                        (sidebarConfig.pronto.includes(item.id) ? "pronto" : "")
                      }
                    />
                  )}
                </div>
              </Link>
            );
          }

          return (
            <div key={item.id} className="mb-1">
              <button
                onClick={() => toggle(item.id)}
                className={cn(
                  "sidebar-item-btn w-full flex items-center gap-3 px-4 py-2 cursor-pointer transition-all duration-300 group",
                  groupActive
                    ? "text-[var(--text-primary)] font-bold"
                    : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)]",
                )}
              >
                <div className={cn(
                   "flex items-center justify-center w-[34px] h-[34px] rounded-xl flex-shrink-0 transition-colors",
                   groupActive 
                     ? "bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] text-[var(--primary)]" 
                     : "bg-[var(--bg-base)] text-[var(--text-muted)] group-hover:bg-[var(--bg-subtle)] group-hover:text-[var(--primary)] border border-[var(--border-subtle)] group-hover:border-[color-mix(in_srgb,var(--primary)_20%,transparent)]"
                )}>
                  <item.icon size={17} strokeWidth={groupActive ? 2.5 : 2} className="drop-shadow-sm" />
                </div>
                <span className="sidebar-label flex-1 text-[13px] text-left tracking-tight">
                  {item.name}
                </span>
                <ChevronDown
                  size={14}
                  className={cn(
                    "sidebar-label flex-shrink-0 transition-transform duration-300",
                    isExp
                      ? "rotate-180 text-[var(--text-secondary)]"
                      : "text-[var(--text-muted)]",
                  )}
                />
              </button>

              {isExp && (
                <div className="sidebar-submenu ml-[26px] pl-4 border-l-2 border-[var(--border-subtle)] mt-2 mb-3 space-y-1">
                  {item.sub!.map((sub) => {
                    const sa = isSubActive(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={onClose}
                        className="sidebar-item-btn block group"
                      >
                        <div
                          className={cn(
                            "sidebar-item-btn relative flex items-center gap-3 px-3 py-2.5 rounded-none transition-all duration-300",
                            sa
                              ? "text-[var(--primary)] font-mono font-bold bg-[var(--bg-surface)] border border-[var(--primary)]"
                              : "text-[var(--text-secondary)] font-mono hover:text-[var(--text-primary)] hover:bg-transparent border border-transparent hover:border-[color-mix(in_srgb,var(--text-primary)_10%,transparent)]",
                          )}
                        >
                          {sa && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)] rounded-none" />
                          )}
                          <sub.icon
                            size={15}
                            className={cn(
                              "flex-shrink-0 transition-all duration-300 relative z-10",
                              sa
                                ? "text-[var(--primary)]"
                                : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
                            )}
                            strokeWidth={sa ? 2.5 : 2}
                          />
                          <span className="sidebar-label flex-1 tracking-wide">
                            {sub.name}
                          </span>
                          <span className="sidebar-label flex shrink-0 items-center gap-1">
                            {sub.badge && <Badge tipo={sub.badge} />}
                            {sidebarConfig.pronto.includes(
                              sub.href as unknown as string,
                            ) && <Badge tipo="pronto" />}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/*
          Solo cuando la sesión ya se resolvió: durante la carga el rol es
          "CLIENTE" por defecto y se anunciarían como ocultos módulos que el
          usuario sí puede ver.
        */}
        {ready && modulosOcultos.length > 0 && (
          <div
            className="mt-4 mx-1 rounded-none px-3 py-2.5 text-[11px] leading-relaxed"
            style={{
              background: "var(--bg-muted)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            <span
              className="font-bold"
              style={{ color: "var(--text-secondary)" }}
            >
              {modulosOcultos.length}{" "}
              {modulosOcultos.length === 1
                ? "módulo oculto"
                : "módulos ocultos"}
            </span>{" "}
            para el rol {getRole()}: {modulosOcultos.join(", ")}.{" "}
            <Link
              href="/dashboard/configuracion"
              className="underline underline-offset-2 font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Gestionar permisos
            </Link>
          </div>
        )}
      </nav>

      {/* Footer: Workspace Switcher */}
      <div
        className="p-4 bg-[var(--bg-base)] transition-all duration-300"
        style={{
          borderTop: "1px solid var(--border-default)",
        }}
      >
        <WorkspaceSwitcher />
        <div className="sidebar-footer-actions flex items-center justify-between mt-4 px-1 transition-all duration-300">
          <div className="sidebar-footer-version text-[9px] font-bold font-mono uppercase tracking-[0.15em] text-[var(--text-muted)]">
            ObraPro Chile v1.0 © 2026
          </div>
          <div className="sidebar-footer-actions flex items-center gap-2">
            <button
              onClick={() => setShowTheme(true)}
              title="Cambiar tema"
              className="p-1.5 rounded-none transition-all duration-300 hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] text-[var(--text-muted)]"
            >
              <Palette size={15} />
            </button>
            <button
              onClick={() => signOut?.()}
              title="Cerrar sesión"
              className="p-1.5 rounded-none transition-all duration-300 hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] text-[var(--text-muted)]"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SidebarContent (detecta contexto) ─────────────────────────────────────
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();

  const projectIdMatch = pathname?.match(/\/proyectos\/([^/]+)/);
  const currentProjectId = projectIdMatch?.[1];
  const excludedIds = [
    "nuevo",
    "portafolio",
    "cierre",
    "estudio",
    "historico",
    "mapa",
  ];
  const isInsideProject =
    !!currentProjectId && !excludedIds.includes(currentProjectId);

  /**
   * Dentro de un proyecto manda `ProjectSidebar`, así que el menú global se
   * repliega. Pero eso es estado de CONTEXTO, no una preferencia: tiene que
   * revertirse al salir y NO debe persistirse.
   *
   * Antes hacía las dos cosas mal —colapsaba y escribía "true" en
   * localStorage, sin revertir nunca— y como el botón para desplegarlo vive
   * DENTRO del propio sidebar, al salir del proyecto el menú quedaba
   * invisible y sin forma de recuperarlo, también en las sesiones
   * siguientes. Corregido 22-sep-2026.
   */
  useEffect(() => {
    const body = document.body;
    if (isInsideProject) {
      body.classList.add("sidebar-collapsed");
      return () => body.classList.remove("sidebar-collapsed");
    }
    // Fuera de un proyecto solo manda la preferencia explícita del usuario.
    if (leerPreferenciaColapso()) return;
    body.classList.remove("sidebar-collapsed");
  }, [isInsideProject]);

  return <MainNav onClose={onClose} />;
}

// ── Export ─────────────────────────────────────────────────────────────────
/**
 * Preferencia EXPLÍCITA de colapso del menú global.
 *
 * La clave lleva sufijo `_v2`: la anterior (`obrapro_sidebar_collapsed`)
 * quedó con "true" guardado por un colapso automático que no correspondía
 * persistir, y dejaba el menú invisible sin forma de recuperarlo.
 */
const CLAVE_COLAPSO = "obrapro_sidebar_collapsed_v2";

function leerPreferenciaColapso(): boolean {
  try {
    return localStorage.getItem(CLAVE_COLAPSO) === "true";
  } catch {
    return false;
  }
}

function guardarPreferenciaColapso(colapsado: boolean): void {
  try {
    localStorage.setItem(CLAVE_COLAPSO, String(colapsado));
  } catch {}
}

/**
 * Barra inferior fija bajo `lg`. Respeta los permisos del rol (antes mostraba
 * RRHH y Finanzas a todos, y el RouteGuard expulsaba al que tocaba) y marca la
 * sección activa. Etiquetas a 10 px: el mínimo del sistema es 9.5 px.
 */
const ACCESOS_BARRA_MOVIL: {
  href: string;
  label: string;
  icon: React.ElementType;
  permission?: string;
}[] = [
  { href: "/dashboard", label: "Inicio", icon: Home },
  { href: "/dashboard/proyectos", label: "Obras", icon: LayoutGrid, permission: "proyectos" },
  { href: "/dashboard/rrhh", label: "RRHH", icon: Users, permission: "rrhh" },
  { href: "/dashboard/finanzas", label: "Finanzas", icon: DollarSign, permission: "finanzas" },
];

function BarraNavegacionMovil({ onAbrirMenu }: { onAbrirMenu: () => void }) {
  const pathname = usePathname();
  const { canAccess, ready } = usePermissions();
  const visibles = ACCESOS_BARRA_MOVIL.filter(
    (a) => !a.permission || (ready && canAccess(a.permission)),
  );
  const claseItem =
    "flex flex-col items-center justify-center gap-1 min-w-[56px] flex-1 max-w-[88px] py-1 transition-colors";

  return (
    <nav
      aria-label="Navegación principal"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-[60] flex items-stretch justify-around border-t"
      style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border-default)",
        paddingBottom: "max(8px, env(safe-area-inset-bottom))",
        paddingTop: "8px",
        backdropFilter: "blur(12px)",
      }}
    >
      {visibles.map(({ href, label, icon: Icono }) => {
        const activo =
          href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={activo ? "page" : undefined}
            className={cn(
              claseItem,
              activo
                ? "text-[var(--primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--primary)]",
            )}
          >
            <Icono size={20} />
            <span className="text-[10px] font-bold tracking-wide">{label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onAbrirMenu}
        aria-label="Abrir menú completo"
        className={cn(claseItem, "text-[var(--text-muted)] hover:text-[var(--primary)]")}
      >
        <Menu size={20} />
        <span className="text-[10px] font-bold tracking-wide">Menú</span>
      </button>
    </nav>
  );
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsedState, setIsCollapsedState] = useState(false);

  useEffect(() => {
    // Clave nueva a propósito: la anterior quedó envenenada con "true" por el
    // colapso automático que sí se persistía. Cambiarla libera de una a todos
    // los que quedaron con el menú invisible, sin código de migración.
    if (leerPreferenciaColapso()) {
      document.body.classList.add("sidebar-collapsed");
      setIsCollapsedState(true);
    }

    // Escuchar cambios en la clase body para sincronizar el botón flotante
    const observer = new MutationObserver(() => {
      setIsCollapsedState(
        document.body.classList.contains("sidebar-collapsed"),
      );
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Evento personalizado para abrir menú desde CommandCenter
    const handleOpenMenu = () => {
      setMobileOpen(true);
      // Salida de emergencia en escritorio: el botón de colapsar vive DENTRO
      // del sidebar, así que una vez replegado no hay cómo volver desde ahí.
      // El botón del CommandCenter es el único alcanzable siempre.
      document.body.classList.remove("sidebar-collapsed");
      guardarPreferenciaColapso(false);
    };
    window.addEventListener("open-mobile-menu", handleOpenMenu);

    return () => {
      observer.disconnect();
      window.removeEventListener("open-mobile-menu", handleOpenMenu);
    };
  }, []);

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        :root {
          --sidebar-width: 270px;
        }
        body.sidebar-collapsed {
          --sidebar-width: 76px;
        }
        
        /* Transición de los logos del Top Bar */
        body.sidebar-collapsed .logo-completo { display: none !important; }
        body.sidebar-collapsed .logo-isotipo { display: block !important; }
        
        /* Sidebar transition */
        #main-sidebar-aside {
          width: var(--sidebar-width) !important;
          transition: width 0.3s cubic-bezier(0.16,1,0.3,1);
        }
        
        /* Textos, flechas y medallas: transiciones suaves */
        #main-sidebar-aside .sidebar-label {
          transition: opacity 0.2s ease, max-width 0.3s ease, margin 0.3s ease;
          overflow: hidden;
          white-space: nowrap;
          max-width: 200px;
          opacity: 1;
        }
        
        body.sidebar-collapsed #main-sidebar-aside .sidebar-label {
          opacity: 0 !important;
          max-width: 0px !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          pointer-events: none;
        }

        /* Submenús: ocultar al colapsar */
        body.sidebar-collapsed #main-sidebar-aside .sidebar-submenu {
          display: none !important;
        }
        
        /* Botones: centrar íconos */
        body.sidebar-collapsed #main-sidebar-aside .sidebar-item-btn {
          padding-left: 0 !important;
          padding-right: 0 !important;
          justify-content: center !important;
        }
        
        /* Títulos de grupos */
        body.sidebar-collapsed .sidebar-group-title {
          text-align: center;
          font-size: 0;
        }
        body.sidebar-collapsed .sidebar-group-title::after {
          content: "—";
          font-size: 12px;
          letter-spacing: -1px;
        }

        /* Header actions */
        body.sidebar-collapsed .sidebar-header-row {
          flex-direction: column !important;
          gap: 16px !important;
          align-items: center !important;
          justify-content: center !important;
        }

        /* Footer actions */
        body.sidebar-collapsed .sidebar-footer-actions {
          flex-direction: column !important;
          gap: 12px !important;
          align-items: center !important;
          justify-content: center !important;
        }
        body.sidebar-collapsed .sidebar-footer-version {
          display: none !important;
        }
      `,
        }}
      />

      {/* Botón flotante removido, ahora se abre desde el CommandCenter */}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden bg-[color-mix(in_srgb,var(--ink)_20%,transparent)] backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id="main-sidebar-aside"
        className={cn(
          "flex flex-col flex-shrink-0",
          "fixed inset-y-0 left-0 z-[80]",
          "lg:static lg:z-auto",
          "transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          "h-full rounded-none overflow-hidden border-r border-[var(--border-default)]",
          "shadow-none backdrop-blur-none"
        )}
        style={{ background: "var(--bg-surface)" }}
      >
        {/* Sidebar Header (Logo + Buscador) */}
        <div className="flex flex-col border-b border-[var(--border-default)] shrink-0 bg-[var(--bg-surface)] px-4 py-5 gap-5">
          <div className="sidebar-header-row flex items-center justify-between">
            <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="text-[var(--text-primary)] flex items-center justify-center overflow-hidden h-7" aria-label="Ir al inicio">
              <div className="logo-completo block transition-opacity duration-300">
                <ObraProLogo variante="logotipo" alto={26} />
              </div>
              <div className="logo-isotipo hidden transition-opacity duration-300">
                <ObraProLogo variante="isotipo" alto={26} />
              </div>
            </Link>
            
            <div className="transition-all duration-300">
              <SidebarToggle />
            </div>

            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Cerrar menú"
            >
              <X size={16} />
            </button>
          </div>
          
          <button 
             className="sidebar-label w-full flex items-center justify-between px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-muted)] hover:border-[var(--border-default)] transition-colors shadow-sm"
             onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
          >
             <div className="flex items-center gap-2.5">
                <Search size={15} />
                <span className="text-[12.5px] font-medium tracking-tight">Buscar módulo...</span>
             </div>
             <div className="text-[10px] font-mono font-bold bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)]">
                ⌘K
             </div>
          </button>
        </div>

        <SidebarContent onClose={() => setMobileOpen(false)} />
      </aside>

      {/* Barra de navegación inferior (móvil y tablet) */}
      <BarraNavegacionMovil
        onAbrirMenu={() => {
          setMobileOpen(true);
          if (document.body.classList.contains("sidebar-collapsed")) {
            document.body.classList.remove("sidebar-collapsed");
            try {
              guardarPreferenciaColapso(false);
            } catch {}
          }
        }}
      />
    </>
  );
}
