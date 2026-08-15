"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useProject } from "@/contexts/ProjectContext";
import { cn } from "@/lib/utils";
import { sidebarConfig } from "@/config/sidebarConfig";
import { usePermissions } from "@/hooks/usePermissions";
import WorkspaceSwitcher from "@/components/kernel/WorkspaceSwitcher";
import ThemeSelector from "@/components/kernel/ThemeSelector";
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

type ProjectSub = {
  name: string;
  icon: React.ElementType;
  href: (id: string) => string;
  badge?: "beta" | "pronto" | "pro" | "core" | "nuevo" | string;
};
type ProjectGroup = {
  id: string;
  name: string;
  icon: React.ElementType;
  href?: (id: string) => string;
  badge?: "beta" | "pronto" | "pro" | "core" | "nuevo" | string;
  sub?: ProjectSub[];
  isSection?: boolean;
  description?: string;
  accent?: SectionAccent;
};

// Clases LITERALES (no armar `bg-${accent}-500/10` por template string: el
// compilador JIT de Tailwind no las detecta si no existen tal cual en el código).
const SECTION_ACCENT: Record<SectionAccent, { iconBg: string; iconText: string; iconBorder: string }> = {
  blue: { iconBg: "bg-blue-500/10", iconText: "text-blue-500", iconBorder: "border-blue-500/20" },
  emerald: { iconBg: "bg-emerald-500/10", iconText: "text-emerald-500", iconBorder: "border-emerald-500/20" },
  purple: { iconBg: "bg-purple-500/10", iconText: "text-purple-500", iconBorder: "border-purple-500/20" },
  amber: { iconBg: "bg-amber-500/10", iconText: "text-amber-500", iconBorder: "border-amber-500/20" },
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
          "w-8 h-8 rounded-xl flex items-center justify-center border flex-shrink-0 transition-transform duration-300",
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
    name: "Gestión Operativa (Core)",
    icon: FolderOpen,
    isSection: true,
    description: "Proyectos, obras y propuestas comerciales",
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
    permission: "crm",
    href: "/dashboard/licitacion",
    badge: "pro",
  },
  {
    id: "apus",
    name: "Bases de Datos APU",
    icon: Boxes,
    permission: "proyectos",
    href: "/dashboard/apus",
    badge: "core",
  },
  {
    id: "crm",
    name: "CRM Comercial",
    icon: Briefcase,
    permission: "crm",
    href: "/dashboard/crm",
    badge: "pro",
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
    id: "ordenes-compra",
    name: "Órdenes de Compra",
    icon: ShoppingCart,
    permission: "abastecimiento",
    href: "/dashboard/abastecimiento/ordenes-compra",
    badge: "pro",
  },
  {
    id: "proveedores",
    name: "Red de Proveedores",
    icon: Users,
    permission: "abastecimiento",
    href: "/dashboard/abastecimiento/proveedores",
    badge: "core",
  },
  {
    id: "bodega-central",
    name: "Bodega y Activos",
    icon: Truck,
    permission: "abastecimiento",
    href: "/dashboard/abastecimiento/bodega-central",
    badge: "pro",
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
    name: "Inteligencia y BI",
    icon: Sparkles,
    isSection: true,
    description: "Reportes, normativa y asistente IA",
    accent: "purple",
  },
  {
    id: "reportes",
    name: "Reportes y BI",
    icon: PieChart,
    href: "/dashboard/reportes/dashboard",
    badge: "core",
  },
  {
    id: "ia",
    name: "Asistente IA y Biblioteca",
    icon: Sparkles,
    permission: "ia",
    href: "/dashboard/ia/chat",
    badge: "core",
  },

  {
    id: "sec_config",
    name: "Sistema",
    icon: SlidersHorizontal,
    isSection: true,
    description: "Configuración, equipo y cuenta",
    accent: "amber",
  },
  {
    id: "configuracion",
    name: "Configuración y Equipo",
    icon: SlidersHorizontal,
    href: "/dashboard/configuracion",
  },
  {
    id: "empresa-perfil",
    name: "Perfil de Empresa",
    icon: Hexagon,
    href: "/dashboard/empresa/perfil",
  },
  {
    id: "billing",
    name: "Suscripción y Pagos",
    icon: WalletCards,
    href: "/dashboard/billing",
  },
];

// ── Navegación por proyecto ────────────────────────────────────────────────
// El WEDGE (cubicación → presupuesto → programación → propuesta) va primero,
// numerado y en orden de trabajo: la navegación cuenta el flujo de valor.
// "Calidad y SSOMA" + "Prevención SSO" se fusionan (SSOMA ya incluye SSO).
// Reorganización 21-jul-2026 tras auditoría de IA de navegación.
const PROJECT_GROUPS: ProjectGroup[] = [
  {
    id: "resumen",
    name: "Resumen del Proyecto",
    icon: LayoutDashboard,
    href: (id) => `/dashboard/proyectos/${id}/resumen`,
  },

  {
    id: "sec_estudio",
    name: "Estudio y Propuesta",
    icon: Ruler,
    isSection: true,
    description: "Cubicación, presupuesto y programación",
    accent: "blue",
  },
  {
    id: "cubicacion",
    name: "1 · Cubicación",
    icon: Ruler,
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/cubicacion`,
  },
  {
    id: "costos",
    name: "2 · Presupuesto",
    icon: Hash,
    href: (id) => `/dashboard/proyectos/${id}/presupuesto`,
  },
  {
    id: "programacion",
    name: "3 · Programación Gantt",
    icon: Calendar,
    href: (id) => `/dashboard/proyectos/${id}/programacion`,
  },
  {
    id: "propuesta",
    name: "4 · Propuesta y Export",
    icon: FileOutput,
    href: (id) => `/dashboard/proyectos/${id}/presupuesto/general`,
  },
  {
    id: "ingenieria",
    name: "Ingeniería de Especialidades",
    icon: Layers,
    href: (id) => `/dashboard/proyectos/${id}/ingenieria`,
  },

  {
    id: "sec_obra",
    name: "Obra",
    icon: HardHat,
    isSection: true,
    description: "Terreno, calidad y bodega",
    accent: "amber",
  },
  {
    id: "ejecucion",
    name: "Terreno y Avance",
    icon: HardHat,
    href: (id) => `/dashboard/proyectos/${id}/ejecucion`,
  },
  {
    id: "subcontratos",
    name: "Gestión de Subcontratos",
    icon: Users,
    href: (id) => `/dashboard/proyectos/${id}/subcontratos`,
  },
  {
    id: "calidad",
    name: "Calidad y Prevención",
    icon: ShieldCheck,
    href: (id) => `/dashboard/proyectos/${id}/calidad`,
  },
  {
    id: "bodega",
    name: "Bodega y Pañol",
    icon: Package,
    href: (id) => `/dashboard/proyectos/${id}/bodega`,
  },

  {
    id: "sec_admin_proy",
    name: "Administración",
    icon: Receipt,
    isSection: true,
    description: "Finanzas y documentación del proyecto",
    accent: "emerald",
  },
  {
    id: "finanzas",
    name: "Control Financiero",
    icon: Receipt,
    href: (id) => `/dashboard/proyectos/${id}/finanzas`,
  },
  {
    id: "estados-pago",
    name: "Estados de Pago",
    icon: DollarSign,
    href: (id) => `/dashboard/proyectos/${id}/estados-pago`,
  },
  {
    id: "documentacion",
    name: "Permisos DOM y Docs",
    icon: FolderOpen,
    href: (id) => `/dashboard/proyectos/${id}/documentacion`,
  },
  {
    id: "soporte",
    name: "IA del Proyecto",
    icon: Sparkles,
    href: (id) => `/dashboard/proyectos/${id}/ia`,
  },
];

// ── Badge ──────────────────────────────────────────────────────────────────
function Badge({ tipo }: { tipo: "beta" | "pronto" | "pro" | "core" | "nuevo" | string }) {
  if (tipo === "core") {
    return (
      <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        CORE
      </span>
    );
  }
  if (tipo === "pro") {
    return (
      <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">
        PRO
      </span>
    );
  }
  if (tipo === "beta") {
    return (
      <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/20">
        BETA
      </span>
    );
  }
  if (tipo === "nuevo") {
    return (
      <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20">
        NUEVO
      </span>
    );
  }
  return (
    <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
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
      <div className="flex items-center gap-3">
        {/* Isotipo premium con glassmorphism interior y sombra envolvente */}
        <div className="relative flex items-center justify-center w-10 h-10 rounded-[12px] bg-gradient-to-br from-[var(--accent)] to-[#D84315] shadow-[0_8px_24px_rgba(255,107,0,0.4),inset_0_1px_2px_rgba(255,255,255,0.4)] flex-shrink-0 group overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-30 mix-blend-overlay"></div>
          <div className="absolute inset-0 rounded-[12px] ring-1 ring-white/20" />
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="text-white relative z-10 transition-transform duration-500 ease-out group-hover:scale-110 group-hover:-rotate-3 drop-shadow-md"
          >
            <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" fill="rgba(255,255,255,0.15)"/>
            <path d="M12 22V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M3 7l9 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M21 7l-9 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="12" cy="12" r="2" fill="currentColor" />
          </svg>
        </div>
        <div>
          <div className="text-[17px] font-extrabold tracking-tight leading-none flex items-baseline gap-[1px]">
            <span style={{ color: "var(--text-primary)" }}>OBRA</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--accent)] to-[#FFA726]">PRO</span>
          </div>
          <div className="text-[9px] font-bold text-[var(--text-muted)] tracking-[0.25em] uppercase mt-1 opacity-80">
            Enterprise OS
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 relative z-20">
        {/* Toggle para ocultar sidebar (desktop) */}
        <button
          onClick={() => {
            const isCollapsed = document.body.classList.contains("sidebar-collapsed");
            document.body.classList.toggle("sidebar-collapsed", !isCollapsed);
            try { localStorage.setItem("obrapro_sidebar_collapsed", String(!isCollapsed)); } catch {}
          }}
          className="hidden lg:flex p-1.5 transition-colors rounded-lg hover:bg-[var(--bg-subtle)]"
          style={{ color: "var(--text-muted)" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
          title="Ocultar panel (como ChatGPT)"
          id="btn-collapse-sidebar"
        >
          <ChevronLeft size={16} />
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 transition-colors lg:hidden"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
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
  const { canAccess } = usePermissions();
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

  const visibleNav = MAIN_NAV.filter((item) => {
    if (sidebarConfig.hidden.includes(item.id)) return false;
    return !item.permission || canAccess(item.permission);
  });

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
    if (sec) setOpenSections((prev) => (prev[sec] ? prev : { ...prev, [sec]: true }));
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
      <LogoObraPro onClose={onClose} />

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
                    "relative flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13px] transition-all duration-300 overflow-hidden",
                    active
                      ? "text-[var(--text-primary)] font-bold bg-gradient-to-r from-[var(--primary-muted)] to-transparent shadow-[0_4px_20px_var(--primary-glow)] border border-[var(--primary-muted)]"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)]",
                  )}
                >
                  {active && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-[50%] bg-[var(--primary)] rounded-r-full shadow-[0_0_12px_var(--primary-glow)]" />
                  )}
                  <item.icon
                    size={18}
                    className={cn(
                      "flex-shrink-0 transition-all duration-300 relative z-10",
                      active
                        ? "text-[var(--primary)] drop-shadow-[0_0_8px_rgba(255,107,0,0.5)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--primary)] group-hover:drop-shadow-[0_0_6px_rgba(255,107,0,0.3)]",
                    )}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span className="flex-1 relative z-10 tracking-wide font-sora text-[12.5px]">
                    {item.name}
                  </span>
                  { /* show 'pronto' badge if configured */ }
                  {(item.badge || sidebarConfig.pronto.includes(item.id)) && (
                    <Badge tipo={item.badge ?? (sidebarConfig.pronto.includes(item.id) ? "pronto" : "")} />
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
                  "w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-all duration-300 group",
                  groupActive
                    ? "text-[var(--text-primary)] bg-[var(--primary-muted)] font-bold shadow-sm"
                    : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]",
                )}
              >
                <item.icon
                  size={18}
                  className={cn(
                    "flex-shrink-0 transition-all duration-300",
                    groupActive
                      ? "text-[var(--primary)] drop-shadow-[0_0_8px_rgba(255,107,0,0.5)]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--primary)] group-hover:drop-shadow-[0_0_6px_rgba(255,107,0,0.3)]",
                  )}
                  strokeWidth={groupActive ? 2.5 : 2}
                />
                <span className="flex-1 text-[12.5px] text-left font-sora tracking-wide">
                  {item.name}
                </span>
                <ChevronDown
                  size={14}
                  className={cn(
                    "flex-shrink-0 transition-transform duration-300",
                    isExp
                      ? "rotate-180 text-[var(--text-secondary)]"
                      : "text-[var(--text-muted)]",
                  )}
                />
              </button>

              {isExp && (
                <div className="ml-[26px] pl-4 border-l-2 border-[var(--border-subtle)] mt-2 mb-3 space-y-1">
                    {item.sub!.map((sub) => {
                    const sa = isSubActive(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={onClose}
                        className="block group"
                      >
                        <div
                          className={cn(
                            "flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] transition-all duration-300",
                            sa
                              ? "bg-[var(--primary-muted)] text-[var(--primary)] font-bold shadow-sm border border-[var(--primary-muted)]"
                              : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent",
                          )}
                        >
                          <sub.icon
                            size={15}
                            className={cn(
                              "flex-shrink-0 transition-all duration-300",
                              sa
                                ? "text-[var(--primary)] drop-shadow-[0_0_6px_rgba(255,107,0,0.4)]"
                                : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
                            )}
                            strokeWidth={sa ? 2.5 : 2}
                          />
                          <span className="flex-1 tracking-wide">
                            {sub.name}
                          </span>
                          {sub.badge && <Badge tipo={sub.badge} />}
                          {sidebarConfig.pronto.includes(sub.href as unknown as string) && <Badge tipo="pronto" />}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer: Workspace Switcher */}
      <div
        className="p-4"
        style={{
          borderTop: "1px solid var(--border-subtle)",
          background: "transparent",
        }}
      >
        <WorkspaceSwitcher />
        <div className="flex items-center justify-between mt-4 px-1">
          <div
            className="text-[9px] font-bold font-sora uppercase tracking-[0.15em]"
            style={{ color: "var(--text-muted)" }}
          >
            ObraPro Chile v1.0 © 2026
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowTheme(true)}
              title="Cambiar tema"
              className="p-1.5 rounded-lg transition-all duration-300 hover:bg-[var(--bg-subtle)] hover:shadow-sm"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--text-primary)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-muted)";
              }}
            >
              <Palette size={15} />
            </button>
            <button
              onClick={() => signOut?.()}
              title="Cerrar sesión"
              className="p-1.5 rounded-lg transition-all duration-300 hover:bg-[var(--bg-subtle)] hover:shadow-sm"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--text-primary)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-muted)";
              }}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ProjectNav ─────────────────────────────────────────────────────────────
function ProjectNav({
  projectId,
  projectName,
  onClose,
}: {
  projectId: string;
  projectName: string;
  onClose?: () => void;
}) {
  const pathname = usePathname();

  const autoExpand = (): Record<string, boolean> => {
    const result: Record<string, boolean> = {};
    for (const group of PROJECT_GROUPS) {
      if (!group.sub) continue;
      const anyActive = group.sub.some((s) =>
        pathname?.startsWith(s.href(projectId)),
      );
      if (anyActive) result[group.id] = true;
    }
    return result;
  };

  const [expanded, setExpanded] = useState<Record<string, boolean>>(autoExpand);
  const toggle = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const isActive = (href: string) => !!pathname?.startsWith(href);

  return (
    <div
      className="flex flex-col h-full bg-transparent"
      style={{ borderRight: "1px solid var(--border-subtle)" }}
    >
      <LogoObraPro onClose={onClose} />
      <div
        className="relative"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <Link
          href="/dashboard/proyectos"
          className="block px-4 pt-4 pb-2 group"
        >
          <div
            className="flex items-center gap-2 text-[12px] font-semibold transition-colors"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronLeft
              size={14}
              className="group-hover:-translate-x-0.5 transition-transform"
            />
            Todos los proyectos
          </div>
        </Link>
        <div className="px-5 pb-5">
          <div className="text-[9px] font-extrabold text-[var(--accent)] uppercase tracking-widest mb-1 opacity-90">
            Proyecto activo
          </div>
          <div
            className="text-[14px] font-bold tracking-tight leading-snug"
            style={{ color: "var(--text-primary)" }}
          >
            {projectName || "Cargando..."}
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-none">
        {(() => {
          const elements: React.ReactNode[] = [];

          for (const group of PROJECT_GROUPS) {
            if (group.isSection) {
              elements.push(
                <div key={group.id} className="mt-7 mb-3 px-4">
                  <SectionHeaderContent
                    icon={group.icon}
                    accent={group.accent ?? "blue"}
                    name={group.name}
                    description={group.description ?? ""}
                    abierta
                    showChevron={false}
                  />
                </div>,
              );
              continue;
            }
            if (!group.sub) {
              const href = group.href!(projectId);
              const active = isActive(href);
              elements.push(
                <Link
                  key={group.id}
                  href={href}
                  onClick={onClose}
                  className="block group mb-1.5"
                >
                  <div
                    className={cn(
                      "relative flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13px] transition-all duration-300 overflow-hidden",
                      active
                        ? "text-[var(--text-primary)] font-bold bg-gradient-to-r from-[var(--primary-muted)] to-transparent shadow-[0_4px_20px_var(--primary-glow)] border border-[var(--primary-muted)]"
                        : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)]",
                    )}
                  >
                    {active && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-[50%] bg-[var(--primary)] rounded-r-full shadow-[0_0_12px_var(--primary-glow)]" />
                    )}
                    <group.icon
                      size={18}
                      className={cn(
                        "flex-shrink-0 transition-all duration-300 relative z-10",
                        active
                          ? "text-[var(--primary)]"
                          : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
                      )}
                      strokeWidth={active ? 2.5 : 2}
                    />
                    <span className="flex-1 relative z-10 tracking-wide font-sora text-[12.5px]">
                      {group.name}
                    </span>
                    {group.badge && <Badge tipo={group.badge} />}
                  </div>
                </Link>,
              );
              continue;
            }

            const isExp = expanded[group.id] ?? false;
            const anySubActive = group.sub.some((s) => {
              try {
                return isActive(s.href(projectId));
              } catch {
                return false;
              }
            });

            elements.push(
              <div key={group.id} className="mb-1.5">
                <button
                  onClick={() => toggle(group.id)}
                  className={cn(
                    "w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-all duration-300 group",
                    anySubActive
                      ? "text-[var(--text-primary)] bg-[var(--primary-muted)] font-bold shadow-sm"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]",
                  )}
                >
                  <group.icon
                    size={18}
                    className={cn(
                      "flex-shrink-0 transition-colors",
                      anySubActive
                        ? "text-[var(--primary)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
                    )}
                    strokeWidth={anySubActive ? 2.5 : 2}
                  />
                  <span className="flex-1 text-[12.5px] text-left font-sora tracking-wide">
                    {group.name}
                  </span>
                  <ChevronDown
                    size={14}
                    className={cn(
                      "flex-shrink-0 transition-transform duration-300",
                      isExp
                        ? "rotate-180 text-[var(--text-secondary)]"
                        : "text-[var(--text-muted)]",
                    )}
                  />
                </button>

                {isExp && (
                  <div className="ml-[26px] pl-4 border-l-2 border-[var(--border-subtle)] mt-2 mb-3 space-y-1">
                    {group.sub.map((sub) => {
                      let subHref = "";
                      try {
                        subHref = sub.href(projectId);
                      } catch {
                        subHref = "#";
                      }
                      const sa = isActive(subHref);
                      return (
                        <Link
                          key={sub.name}
                          href={subHref}
                          onClick={onClose}
                          className="block group"
                        >
                          <div
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] transition-all duration-300",
                              sa
                                ? "bg-[var(--primary-muted)] text-[var(--primary)] font-bold shadow-sm border border-[var(--primary-muted)]"
                                : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent",
                            )}
                          >
                            <sub.icon
                              size={15}
                              className={cn(
                                "flex-shrink-0 transition-colors",
                                sa
                                  ? "text-[var(--primary)]"
                                  : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
                              )}
                              strokeWidth={sa ? 2.5 : 2}
                            />
                            <span className="flex-1 tracking-wide">
                              {sub.name}
                            </span>
                            {sub.badge && <Badge tipo={sub.badge} />}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>,
            );
          }

          return elements;
        })()}
      </nav>

      <div
        className="p-4"
        style={{
          borderTop: "1px solid var(--border-subtle)",
          background: "var(--bg-elevated)",
        }}
      >
        <div
          className="text-[10px] font-semibold uppercase tracking-widest text-center"
          style={{ color: "var(--text-muted)" }}
        >
          ObraPro Chile v1.0
        </div>
      </div>
    </div>
  );
}

// ── SidebarContent (detecta contexto) ─────────────────────────────────────
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { activeProject } = useProject();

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

  if (isInsideProject) {
    return (
      <ProjectNav
        projectId={currentProjectId}
        projectName={activeProject?.nombre ?? ""}
        onClose={onClose}
      />
    );
  }

  return <MainNav onClose={onClose} />;
}

// ── Export ─────────────────────────────────────────────────────────────────
export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsedState, setIsCollapsedState] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("obrapro_sidebar_collapsed");
      if (saved === "true") {
        document.body.classList.add("sidebar-collapsed");
        setIsCollapsedState(true);
      }
    } catch {}

    // Escuchar cambios en la clase body para sincronizar el botón flotante
    const observer = new MutationObserver(() => {
      setIsCollapsedState(document.body.classList.contains("sidebar-collapsed"));
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        body.sidebar-collapsed #main-sidebar-aside {
          width: 0px !important;
          opacity: 0 !important;
          margin-left: 0 !important;
          transform: translateX(-100%) !important;
        }
      `}} />

      <button
        onClick={() => {
          setMobileOpen(true);
          if (document.body.classList.contains("sidebar-collapsed")) {
            document.body.classList.remove("sidebar-collapsed");
            try { localStorage.setItem("obrapro_sidebar_collapsed", "false"); } catch {}
          }
        }}
        className={cn(
          "fixed top-4 left-4 z-[60] p-2.5 rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.1)] backdrop-blur-md transition-colors",
          isCollapsedState ? "flex" : "lg:hidden"
        )}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          color: "var(--text-secondary)",
        }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.color = "var(--text-primary)")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.color = "var(--text-secondary)")
        }
        title="Mostrar panel lateral"
      >
        <Menu size={18} />
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden bg-black/20 backdrop-blur-sm"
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
          "w-[270px]",
          "h-[calc(100vh-24px)] my-3 ml-3 rounded-[2rem] overflow-hidden",
          "backdrop-blur-[40px] shadow-[0_24px_64px_rgba(0,0,0,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.4)]",
          "ring-1 ring-black/5 dark:ring-white/10",
        )}
        style={{ background: "var(--bg-surface)" }}
      >
        <SidebarContent onClose={() => setMobileOpen(false)} />
      </aside>
    </>
  );
}
