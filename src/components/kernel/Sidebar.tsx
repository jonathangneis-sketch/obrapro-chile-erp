"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useProject } from "@/contexts/ProjectContext";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import WorkspaceSwitcher from "@/components/kernel/WorkspaceSwitcher";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import {
  Home,
  FolderOpen,
  BarChart3,
  DollarSign,
  Users,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  Plus,
  LogOut,
  Menu,
  X,
  Palette,
  FileText,
  TrendingUp,
  Package,
  Zap,
  Droplets,
  Flame,
  Thermometer,
  Activity,
  ClipboardCheck,
  BookOpen,
  Calendar,
  HardHat,
  AlertTriangle,
  GitMerge,
  LineChart,
  Wrench,
  MapPin,
  Building2,
  ClipboardList,
  Layers,
  FlaskConical,
  Cpu,
  ScrollText,
  LayoutDashboard,
  Receipt,
  PieChart,
  FileSpreadsheet,
  Calculator,
  List,
  UserCheck,
  CheckCircle,
  Hash,
  FileCog,
  CreditCard,
  Briefcase,
  Truck,
  Bot,
  GraduationCap,
  Gavel,
  Ruler,
  FileOutput,
  Target,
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
    id: "sec_estudios_proyectos",
    name: "Estudios y Proyectos",
    icon: FlaskConical,
    isSection: true,
    description: "Portafolio, licitaciones e ingeniería",
    accent: "blue",
  },
  {
    id: "proyectos",
    name: "Portafolio de Proyectos",
    icon: FolderOpen,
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
    id: "catalogo",
    name: "Catálogo de Recursos",
    icon: Package,
    permission: "proyectos",
    href: "/dashboard/catalogo",
    badge: "beta",
  },
  {
    id: "apus",
    name: "Bases de Datos APU",
    icon: GitMerge,
    permission: "proyectos",
    href: "/dashboard/apus",
    badge: "core",
  },

  {
    id: "sec_empresa",
    name: "Gestión Corporativa",
    icon: Building2,
    isSection: true,
    description: "Personas, finanzas y cumplimiento",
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
    id: "abastecimiento",
    name: "Abastecimiento y OC",
    icon: Truck,
    permission: "control_obra",
    href: "/dashboard/abastecimiento",
    badge: "beta",
  },
  {
    id: "activos",
    name: "Activos y Maquinaria",
    icon: HardHat,
    permission: "activos",
    href: "/dashboard/activos",
    badge: "pronto",
  },
  {
    id: "crm",
    name: "Comercial (CRM)",
    icon: Briefcase,
    permission: "crm",
    href: "/dashboard/crm",
    badge: "beta",
  },
  {
    id: "legal",
    name: "Gestión Legal",
    icon: ShieldCheck,
    permission: "legal",
    href: "/dashboard/legal",
    badge: "pro",
  },
  {
    // Una sola entrada al hub, igual que Finanzas, Legal, CRM, Activos y RRHH.
    // Antes era un submenú con 5 sub-ítems: duplicaba la función del hub, se
    // desincronizaba de él (le faltaba Auditoría Interna) y dejaba
    // /dashboard/empresa inalcanzable. El hub agrupa las 6 rutas /empresa/*
    // en Datos de la Empresa · Visión · Gobierno · Auditoría.
    id: "empresa-corporativo",
    name: "Empresa",
    icon: Building2,
    href: "/dashboard/empresa",
    badge: "pro",
  },

  {
    id: "sec_recursos",
    name: "Inteligencia y Recursos",
    icon: Sparkles,
    isSection: true,
    description: "Reportes, normativa y aprendizaje",
    accent: "purple",
  },
  {
    id: "reportes",
    name: "Reportes y BI",
    icon: PieChart,
    href: "/dashboard/reportes",
    badge: "core",
  },
  {
    id: "normativa-tecnica",
    name: "Normativa y Calidad",
    icon: ScrollText,
    permission: "proyectos",
    href: "/dashboard/normativas",
    badge: "core",
  },
  {
    id: "biblioteca",
    name: "Biblioteca Técnica",
    icon: BookOpen,
    href: "/dashboard/biblioteca",
    badge: "beta",
  },
  {
    id: "academia",
    name: "Academia ObraPro",
    icon: GraduationCap,
    href: "/dashboard/academia",
    badge: "beta",
  },
  {
    id: "ia",
    name: "IA ObraPro",
    icon: Sparkles,
    permission: "ia",
    href: "/dashboard/ia",
    badge: "core",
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
    id: "documentacion",
    name: "Documentación Legal",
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
      <span className="text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0 bg-[#FF6B00]/15 text-[#FF6B00] border border-[#FF6B00]/20">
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
      className="flex items-center justify-between px-5 py-6"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
    >
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6B00] to-[#E65100] shadow-[0_8px_16px_rgba(255,107,0,0.3)] flex-shrink-0">
          <div className="absolute inset-0 rounded-xl ring-1 ring-white/30" />
          <svg
            width="18"
            height="18"
            viewBox="0 0 48 48"
            fill="none"
            className="text-white relative z-10"
          >
            <path d="M12 40V22L20 14V40H12Z" fill="currentColor" />
            <path d="M22 40V10L30 18V40H22Z" fill="currentColor" />
            <path d="M32 40V24L38 30V40H32Z" fill="currentColor" />
            <path
              d="M6 40H42"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div>
          <div className="text-[15px] font-extrabold tracking-tight leading-none flex items-baseline">
            <span style={{ color: "var(--text-primary)" }}>OBRA</span>
            <span className="text-[#FF6B00]">PRO</span>
          </div>
          <div className="text-[8px] font-bold text-[#FF6B00] tracking-[0.2em] uppercase mt-0.5 opacity-90">
            Chile · ERP
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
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
  const { user, signOut } = useAuth();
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

  const visibleNav = MAIN_NAV.filter(
    (item) => !item.permission || canAccess(item.permission),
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

  // AJUSTES: Solo 2 ítems canónicos.
  // — "Configuración" = hub con tarjetas (Equipo, Roles, Params, Integraciones).
  //   Listar sus sub-páginas aquí sería redundante: ya se acceden desde el hub.
  // — "Empresa" (Perfil, Docs, Sucursales) se movió al ítem "Empresa y Corporativo"
  //   del menú principal, donde semánticamente pertenecen.
  const AJUSTES_ITEMS = [
    { name: "Configuración del Sistema", href: "/dashboard/configuracion", icon: FileCog },
    { name: "Suscripción y Pagos", href: "/dashboard/billing", icon: CreditCard },
  ];

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    sec_estudios_proyectos: true,
    sec_empresa: false,
    sec_recursos: false,
    sec_ajustes: false,
  });

  // Si la ruta activa vive dentro de una sección cerrada, se abre sola.
  useEffect(() => {
    const activo = MAIN_NAV.find(
      (it) => !it.isSection && it.href && isActive(it.href),
    );
    const sec = activo ? sectionOfItem[activo.id] : "";
    if (sec) setOpenSections((prev) => (prev[sec] ? prev : { ...prev, [sec]: true }));

    const ajustesActivo = AJUSTES_ITEMS.some((it) => isActive(it.href));
    if (ajustesActivo) {
      setOpenSections((prev) => (prev.sec_ajustes ? prev : { ...prev, sec_ajustes: true }));
    }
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
                        ? "text-[var(--primary)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
                    )}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span className="flex-1 relative z-10 tracking-wide font-sora text-[12.5px]">
                    {item.name}
                  </span>
                  {item.badge && <Badge tipo={item.badge} />}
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
                    "flex-shrink-0 transition-colors",
                    groupActive
                      ? "text-[var(--primary)]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--primary)]",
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
            </div>
          );
        })}

        <div
          className="mt-6 pt-6"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <button
            onClick={() => toggleSection("sec_ajustes")}
            aria-expanded={openSections.sec_ajustes ?? false}
            className="w-full mb-3 px-4 group cursor-pointer"
          >
            <SectionHeaderContent
              icon={FileCog}
              accent="amber"
              name="Ajustes y Sistema"
              description="Cuenta, equipo y configuración"
              abierta={openSections.sec_ajustes ?? false}
            />
          </button>

          {(openSections.sec_ajustes ?? false) && (
            <div className="space-y-1">
              {AJUSTES_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className="block group mb-1"
                >
                  <div className="flex items-center gap-3.5 px-4 py-2.5 rounded-[14px] text-[var(--text-secondary)] text-[12px] font-medium font-sora tracking-wide transition-all duration-300 hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)]">
                    <item.icon
                      size={16}
                      className="flex-shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                      strokeWidth={2}
                    />
                    <span>{item.name}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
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
          <div className="text-[9px] font-extrabold text-[#FF6B00] uppercase tracking-widest mb-1 opacity-90">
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
