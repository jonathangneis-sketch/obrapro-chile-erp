"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useProject } from "@/contexts/ProjectContext";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import WorkspaceSwitcher from "@/components/kernel/WorkspaceSwitcher";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import {
  Home, FolderOpen, BarChart3, DollarSign, Users, ShieldCheck, Sparkles,
  ChevronDown, ChevronLeft, Plus, LogOut, Menu, X, Palette,
  FileText, TrendingUp, Package, Zap, Droplets, Flame, Thermometer,
  Activity, ClipboardCheck, BookOpen, Calendar, HardHat,
  AlertTriangle, GitMerge, LineChart, Wrench, MapPin, Building2,
  ClipboardList, Layers, FlaskConical, Cpu, ScrollText, LayoutDashboard,
  Receipt, PieChart, FileSpreadsheet, Calculator, List, UserCheck,
  CheckCircle, Hash, FileCog, CreditCard, Briefcase, Truck,
  Bot
} from "lucide-react";

// ── Tipos ──────────────────────────────────────────────────────────────────
type SubItem   = { name: string; href: string; icon: React.ElementType; badge?: "beta" | "pronto" };
type NavItem   = { id: string; name: string; icon: React.ElementType; href?: string; permission?: string; sub?: SubItem[]; badge?: "beta" | "pronto" };

type ProjectSub  = { name: string; icon: React.ElementType; href: (id: string) => string; badge?: "beta" | "pronto" };
type ProjectGroup = {
  id: string;
  name: string;
  icon: React.ElementType;
  href?: (id: string) => string;
  badge?: "beta" | "pronto";
  sub?: ProjectSub[];
};

// ── Navegación principal ───────────────────────────────────────────────────
const MAIN_NAV: NavItem[] = [
  {
    id: "operations",
    name: "Centro de Operaciones",
    icon: Home,
    href: "/dashboard",
  },
  {
    id: "projects",
    name: "Proyectos",
    icon: FolderOpen,
    permission: "proyectos",
    sub: [
      { name: "Mis Proyectos",  href: "/dashboard/proyectos",       icon: FolderOpen },
      { name: "Nuevo Proyecto", href: "/dashboard/proyectos/nuevo", icon: Plus },
      { name: "Planillas",      href: "/dashboard/planillas",       icon: FileSpreadsheet },
    ],
  },
  /*
  {
    id: "comercial",
    name: "Comercial / Clientes",
    icon: Briefcase,
    permission: "finanzas",
    sub: [
      { name: "Pipeline",  href: "/dashboard/crm/pipeline",  icon: Activity },
      { name: "Clientes",  href: "/dashboard/crm/clientes",  icon: Users },
      { name: "Contratos", href: "/dashboard/crm/contratos", icon: FileText },
    ],
  },
  {
    id: "control_obra",
    name: "Control de Obra",
    icon: ClipboardList,
    permission: "control_obra",
    sub: [
      { name: "Parte Diario",          href: "/dashboard/control-obra/parte-diario",      icon: ClipboardList },
      { name: "Libro de Obras",       href: "/dashboard/control-obra/libro-obras",       icon: ScrollText },
      { name: "RDI",                  href: "/dashboard/control-obra/rdi",               icon: FileText },
      { name: "No Conformidades",     href: "/dashboard/control-obra/ncr",               icon: AlertTriangle },
      { name: "Interferencias BIM",   href: "/dashboard/control-obra/interferencias",    icon: GitMerge },
      { name: "Curva de Avance",      href: "/dashboard/control-obra/curva-avance",      icon: LineChart },
    ],
  },
  */
  {
    id: "abastecimiento",
    name: "Abastecimiento y Activos",
    icon: Truck,
    permission: "control_obra",
    sub: [
      { name: "Bodega Central",    href: "/dashboard/abastecimiento/bodega-central", icon: Package },
      { name: "Órdenes de Compra", href: "/dashboard/abastecimiento/ordenes-compra", icon: ClipboardCheck },
      { name: "Proveedores",       href: "/dashboard/abastecimiento/proveedores",    icon: Users },
      { name: "Subcontratos",      href: "/dashboard/abastecimiento/subcontratos",   icon: Layers },
      /*
      { name: "Inventario",        href: "/dashboard/activos/inventario",            icon: Layers },
      { name: "Maquinaria",        href: "/dashboard/activos/maquinaria",            icon: Wrench },
      { name: "Mantenciones",      href: "/dashboard/activos/mantenciones",          icon: ClipboardCheck },
      */
    ],
  },
  {
    id: "finanzas",
    name: "Finanzas",
    icon: DollarSign,
    permission: "finanzas",
    sub: [
      { name: "Tesorería",          href: "/dashboard/finanzas/tesoreria",   icon: DollarSign },
      { name: "Cuentas por Cobrar", href: "/dashboard/finanzas/cxc",         icon: TrendingUp },
      { name: "Cuentas por Pagar",  href: "/dashboard/finanzas/cxp",         icon: FileText },
      { name: "Flujo de Caja",      href: "/dashboard/finanzas/flujo-caja",  icon: Activity },
      { name: "Facturación",        href: "/dashboard/finanzas/facturacion",  icon: Receipt },
      { name: "Presupuestos",       href: "/dashboard/finanzas/presupuestos", icon: PieChart },
      { name: "Presupuesto APU",    href: "/dashboard/financial/presupuesto", icon: FileSpreadsheet },
      { name: "Tributario / F29",   href: "/dashboard/finanzas/tributario",  icon: BarChart3 },
    ],
  },
  {
    id: "rrhh",
    name: "Capital Humano",
    icon: Users,
    permission: "rrhh",
    sub: [
      { name: "Trabajadores",      href: "/dashboard/rrhh/trabajadores",       icon: Users },
      { name: "Contratos",         href: "/dashboard/rrhh/contratos",          icon: FileText },
      { name: "Liquidaciones",     href: "/dashboard/rrhh/liquidaciones",      icon: DollarSign },
      { name: "Previred y Mutual", href: "/dashboard/rrhh/previred-mutual",    icon: ShieldCheck },
      { name: "Vacaciones",        href: "/dashboard/rrhh/vacaciones",         icon: Calendar },
      { name: "Finiquitos",        href: "/dashboard/rrhh/finiquitos",         icon: ScrollText },
      { name: "SENCE",             href: "/dashboard/rrhh/sence",              icon: BookOpen },
      { name: "Asistencia Global", href: "/dashboard/rrhh/asistencia-global",  icon: ClipboardCheck },
      { name: "Asistencia Cuadrilla", href: "/dashboard/rrhh/asistencia",      icon: UserCheck },
    ],
  },
  {
    id: "legal",
    name: "Gestión Legal",
    icon: ShieldCheck,
    permission: "legal",
    sub: [
      { name: "Permisos DOM", href: "/dashboard/legal/permisos-dom", icon: FileText },
      { name: "Expediente",   href: "/dashboard/legal/expediente",   icon: FolderOpen },
      { name: "Recepciones",  href: "/dashboard/legal/recepciones",  icon: ClipboardCheck },
      { name: "ITO",          href: "/dashboard/legal/ito",          icon: HardHat },
    ],
  },
  {
    id: "ia",
    name: "IA ObraPro",
    icon: Sparkles,
    permission: "ia",
    href: "/dashboard/ia",
    badge: "beta"
  },
];

// ── Navegación por proyecto — ciclo de vida constructivo ──────────────────
const PROJECT_GROUPS: ProjectGroup[] = [
  {
    id: "resumen",
    name: "Resumen del Proyecto",
    icon: LayoutDashboard,
    href: (id) => `/dashboard/proyectos/${id}/resumen`,
  },
  {
    id: "ingenieria",
    name: "Ingeniería",
    icon: Layers,
    sub: [
      { name: "Eléctrico",        icon: Zap,          href: (id) => `/dashboard/proyectos/${id}/especialidades/electrico` },
      { name: "Diagrama Unifilar", icon: Zap,        href: (id)  => `/dashboard/proyectos/${id}/especialidades/electrico/memoria` },
      { name: "Sanitario",        icon: Droplets,    href: (id)  => `/dashboard/proyectos/${id}/especialidades/sanitario` },
      { name: "Gas",             icon: Flame,        href: (id)  => `/dashboard/proyectos/${id}/especialidades/gas` },
      { name: "Térmico",         icon: Thermometer,  href: (id)  => `/dashboard/proyectos/${id}/especialidades/termico` },
      { name: "Estructura",      icon: FlaskConical, href: (id)  => `/dashboard/proyectos/${id}/especialidades/estructural` },
      { name: "Mecánica Suelos", icon: Cpu,          href: (id)  => `/dashboard/proyectos/${id}/especialidades/mecanica-suelos` },
      { name: "Topografía",      icon: MapPin,       href: (id) => `/dashboard/proyectos/${id}/especialidades/topografia`, badge: "pronto" },
    ],
  },
  {
    id: "costos",
    name: "Presupuesto y Costos",
    icon: Hash,
    sub: [
      { name: "APU",            icon: Calculator,   href: (id) => `/dashboard/proyectos/${id}/herramientas/apu` },
      { name: "Cubicaciones",   icon: Layers,       href: (id) => `/dashboard/proyectos/${id}/herramientas/cubicaciones` },
      { name: "Itemizado",      icon: List,         href: (id) => `/dashboard/proyectos/${id}/herramientas/itemizado` },
      { name: "Presupuesto",    icon: PieChart,     href: (id) => `/dashboard/proyectos/${id}/herramientas/presupuesto` },
    ],
  },
  {
    id: "programacion",
    name: "Programación Gantt",
    icon: Calendar,
    href: (id) => `/dashboard/proyectos/${id}/herramientas/programacion`,
  },
  {
    id: "ejecucion",
    name: "Ejecución / Terreno",
    icon: HardHat,
    sub: [
      { name: "Parte Diario",       icon: ClipboardList,  href: (id) => `/dashboard/proyectos/${id}/herramientas/parte-diario` },
      { name: "RRHH / Cuadrillas",  icon: Users,          href: (id) => `/dashboard/proyectos/${id}/herramientas/rrhh` },
      { name: "Asistencia",         icon: UserCheck,      href: (id) => `/dashboard/proyectos/${id}/herramientas/rrhh/asistencia` },
      { name: "Subcontratos",       icon: ShieldCheck,    href: (id) => `/dashboard/proyectos/${id}/herramientas/subcontratos` },
    ],
  },
  {
    id: "finanzas",
    name: "Finanzas del Proyecto",
    icon: Receipt,
    sub: [
      { name: "Control de Gastos",  icon: Package,        href: (id) => `/dashboard/proyectos/${id}/finanzas/gastos` },
      { name: "Estados de Pago",    icon: FileText,       href: (id) => `/dashboard/proyectos/${id}/finanzas/estados-pago` },
      { name: "Aprobaciones Pago",  icon: CheckCircle,    href: (id) => `/dashboard/proyectos/${id}/finanzas/aprobaciones` },
      { name: "F29 Tributario",     icon: BarChart3,      href: (id) => `/dashboard/proyectos/${id}/finanzas/f29` },
    ],
  },
  {
    id: "documentacion",
    name: "Documentación",
    icon: FolderOpen,
    sub: [
      { name: "Expediente DOM",  icon: FileCog,      href: (id) => `/dashboard/proyectos/${id}/herramientas/expediente-dom` },
      { name: "Permisos",        icon: ShieldCheck,  href: (id) => `/dashboard/proyectos/${id}/permisos` },
    ],
  },
  {
    id: "calidad",
    name: "Calidad",
    icon: ClipboardCheck,
    href: (id) => `/dashboard/proyectos/${id}/calidad`,
    badge: "beta",
  },
  {
    id: "ia_proyecto",
    name: "IA del Proyecto",
    icon: Sparkles,
    href: (id) => `/dashboard/proyectos/${id}/ia`,
    badge: "beta",
  },
];

// ── Badge ──────────────────────────────────────────────────────────────────
function Badge({ tipo }: { tipo: "beta" | "pronto" }) {
  const isBeta = tipo === "beta";
  return (
    <span className={cn(
      "text-[8px] font-extrabold px-[5px] py-[1.5px] rounded-[4px] tracking-wider uppercase flex-shrink-0",
      isBeta 
        ? "bg-[#FF6B00]/10 text-[#FF6B00]" 
        : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
    )}>
      {isBeta ? "BETA" : "PRONTO"}
    </span>
  );
}

// ── Logo ObraPro ───────────────────────────────────────────────────────────
function LogoObraPro({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex items-center justify-between px-5 py-6" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#FF8A00] to-[#E55A00] shadow-md shadow-[#FF6B00]/20 flex-shrink-0">
          <svg width="18" height="18" viewBox="0 0 48 48" fill="none" className="text-white">
            <path d="M12 40V22L20 14V40H12Z" fill="currentColor" />
            <path d="M22 40V10L30 18V40H22Z" fill="currentColor" />
            <path d="M32 40V24L38 30V40H32Z" fill="currentColor" />
            <path d="M6 40H42" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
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
      {onClose && (
        <button onClick={onClose} className="p-1 transition-colors" style={{ color: "var(--text-muted)" }}
          onMouseEnter={e => (e.currentTarget.style.color = "var(--text-primary)")}
          onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}>
          <X size={16} />
        </button>
      )}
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
    setExpanded(p => {
      const next = { ...p, [id]: !p[id] };
      try { localStorage.setItem("obrapro_sidebar_expanded", JSON.stringify(next)); } catch { /* no-op */ }
      return next;
    });

  const isActive = (href?: string) => {
    if (!href) return false;
    return href === "/dashboard" ? pathname === href : !!pathname?.startsWith(href);
  };
  const isSubActive = (href: string) =>
    href === "/dashboard/proyectos" ? pathname === href : !!pathname?.startsWith(href);

  useEffect(() => {
    let restored: Record<string, boolean> = {};
    try {
      const saved = localStorage.getItem("obrapro_sidebar_expanded");
      if (saved) restored = JSON.parse(saved) as Record<string, boolean>;
    } catch { /* no-op */ }
    const activeGroup = MAIN_NAV.find(it => it.sub?.some(s => isSubActive(s.href)));
    if (activeGroup) restored[activeGroup.id] = true;
    setExpanded(restored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const visibleNav = MAIN_NAV.filter(item => !item.permission || canAccess(item.permission));

  return (
    <div className="flex flex-col h-full backdrop-blur-2xl" style={{ background: "var(--bg-surface)" }}>
      <ThemeSelector isOpen={showTheme} onClose={() => setShowTheme(false)} />
      <LogoObraPro onClose={onClose} />

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-none">
        {visibleNav.map(item => {
          const hasSub = !!(item.sub?.length);
          const active = isActive(item.href);
          const isExp = expanded[item.id] ?? false;
          const groupActive = !!item.sub?.some(s => isSubActive(s.href));

          if (!hasSub && item.href) {
            return (
              <Link key={item.id} href={item.href} onClick={onClose} className="block group">
                <div className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-[13px] transition-all duration-200",
                  active 
                    ? "bg-[#FF6B00]/10 text-[#FF6B00] font-bold" 
                    : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                )}>
                  <item.icon size={16} className={cn("flex-shrink-0 transition-colors", active ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={active ? 2.5 : 2} />
                  <span className="flex-1">{item.name}</span>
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
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-[12px] cursor-pointer transition-all duration-200 group",
                  groupActive 
                    ? "text-[#FF6B00] bg-[#FF6B00]/5 font-bold" 
                    : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                )}
              >
                <item.icon size={16} className={cn("flex-shrink-0 transition-colors", groupActive ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={groupActive ? 2.5 : 2} />
                <span className="flex-1 text-[13px] text-left">{item.name}</span>
                <ChevronDown size={14} className={cn("flex-shrink-0 transition-transform duration-200", isExp ? "rotate-180 text-[var(--text-secondary)]" : "text-[var(--text-muted)]")} />
              </button>

              {isExp && (
                <div className="ml-[22px] pl-3 border-l-2 border-[var(--border-subtle)] mt-1 mb-2 space-y-0.5">
                  {item.sub!.map(sub => {
                    const sa = isSubActive(sub.href);
                    return (
                      <Link key={sub.href} href={sub.href} onClick={onClose} className="block group">
                        <div className={cn(
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-all duration-200",
                          sa
                            ? "bg-[var(--bg-elevated)] text-[#FF6B00] font-bold"
                            : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        )}>
                          <sub.icon size={14} className={cn("flex-shrink-0 transition-colors", sa ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={sa ? 2.5 : 2} />
                          <span className="flex-1">{sub.name}</span>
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

        <div className="mt-4 pt-4 space-y-0.5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          {[
            { name: "Empresa",        href: "/dashboard/empresa/perfil",             icon: Building2 },
            { name: "Suscripción",    href: "/dashboard/billing",                    icon: CreditCard },
            { name: "Equipo",         href: "/dashboard/configuracion/equipo",       icon: Users },
            { name: "Integraciones",  href: "/dashboard/configuracion/integraciones", icon: Zap },
            { name: "Roles y RBAC",   href: "/dashboard/configuracion/roles-rbac",   icon: ShieldCheck },
          ].map(item => (
            <Link key={item.href} href={item.href} onClick={onClose} className="block group">
              <div className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-[var(--text-secondary)] text-[12px] font-medium transition-colors hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
                <item.icon size={14} className="flex-shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]" strokeWidth={2} />
                <span>{item.name}</span>
              </div>
            </Link>
          ))}
        </div>
      </nav>

      {/* Footer: Workspace Switcher */}
      <div className="p-4" style={{ borderTop: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
        <WorkspaceSwitcher />
        <div className="flex items-center justify-between mt-3">
          <div className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            ObraPro Chile v1.0 © 2026
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowTheme(true)}
              title="Cambiar tema"
              className="p-1 rounded-md transition-colors"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={e => { e.currentTarget.style.color = "var(--text-primary)"; e.currentTarget.style.background = "var(--bg-base)"; }}
              onMouseLeave={e => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "transparent"; }}
            >
              <Palette size={14} />
            </button>
            <button
              onClick={() => signOut?.()}
              title="Cerrar sesión"
              className="p-1 rounded-md transition-colors"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={e => { e.currentTarget.style.color = "var(--text-primary)"; e.currentTarget.style.background = "var(--bg-base)"; }}
              onMouseLeave={e => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "transparent"; }}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ProjectNav ─────────────────────────────────────────────────────────────
function ProjectNav({ projectId, projectName, onClose }: { projectId: string; projectName: string; onClose?: () => void }) {
  const pathname = usePathname();

  const autoExpand = (): Record<string, boolean> => {
    const result: Record<string, boolean> = {};
    for (const group of PROJECT_GROUPS) {
      if (!group.sub) continue;
      const anyActive = group.sub.some(s => pathname?.startsWith(s.href(projectId)));
      if (anyActive) result[group.id] = true;
    }
    return result;
  };

  const [expanded, setExpanded] = useState<Record<string, boolean>>(autoExpand);
  const toggle = (id: string) => setExpanded(p => ({ ...p, [id]: !p[id] }));

  const isActive = (href: string) => !!pathname?.startsWith(href);

  const SECTION_LABELS: Partial<Record<string, string>> = {
    ingenieria:    "Ingeniería",
    costos:        "Planificación Económica",
    ejecucion:     "Ejecución",
    finanzas:      "Finanzas",
    documentacion: "Documentación",
  };

  let lastSection = "";

  return (
    <div className="flex flex-col h-full backdrop-blur-2xl" style={{ background: "var(--bg-surface)" }}>
      {/* Header — volver */}
      <div className="relative" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <Link href="/dashboard/proyectos" className="block px-4 pt-4 pb-2 group">
          <div className="flex items-center gap-2 text-[12px] font-semibold transition-colors" style={{ color: "var(--text-secondary)" }}>
            <ChevronLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
            Todos los proyectos
          </div>
        </Link>
        <div className="px-5 pb-5">
          <div className="text-[9px] font-extrabold text-[#FF6B00] uppercase tracking-widest mb-1 opacity-90">
            Proyecto activo
          </div>
          <div className="text-[14px] font-bold tracking-tight leading-snug" style={{ color: "var(--text-primary)" }}>
            {projectName || "Cargando..."}
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-none">
        {(() => {
          const elements: React.ReactNode[] = [];
          let prevHadSectionLabel = false;

          for (const group of PROJECT_GROUPS) {
            const sectionLabel = SECTION_LABELS[group.id];

            if (sectionLabel && sectionLabel !== lastSection) {
              lastSection = sectionLabel;
              elements.push(
                <div key={`sec-${group.id}`} className={cn(
                  "text-[9px] font-extrabold text-[var(--text-muted)] uppercase tracking-[0.15em] px-3 pb-1.5 pt-4",
                  !prevHadSectionLabel && "mt-1 border-t border-[var(--border-subtle)]"
                )}>
                  {sectionLabel}
                </div>
              );
              prevHadSectionLabel = true;
            } else if (!sectionLabel) {
              prevHadSectionLabel = false;
            }

            if (!group.sub) {
              const href = group.href!(projectId);
              const active = isActive(href);
              elements.push(
                <Link key={group.id} href={href} onClick={onClose} className="block group">
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-[12px] transition-all duration-200",
                    active
                      ? "bg-[#FF6B00]/10 text-[#FF6B00] font-bold"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  )}>
                    <group.icon size={16} className={cn("flex-shrink-0 transition-colors", active ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={active ? 2.5 : 2} />
                    <span className="flex-1 text-[13px]">{group.name}</span>
                    {group.badge && <Badge tipo={group.badge} />}
                  </div>
                </Link>
              );
              continue;
            }

            const isExp = expanded[group.id] ?? false;
            const anySubActive = group.sub.some(s => {
              try { return isActive(s.href(projectId)); } catch { return false; }
            });

            elements.push(
              <div key={group.id} className="mb-1">
                <button
                  onClick={() => toggle(group.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-[12px] cursor-pointer transition-all duration-200 group",
                    anySubActive
                      ? "bg-[var(--bg-elevated)] text-[#FF6B00] font-bold"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  )}
                >
                  <group.icon size={16} className={cn("flex-shrink-0 transition-colors", anySubActive ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={anySubActive ? 2.5 : 2} />
                  <span className="flex-1 text-[13px] text-left">{group.name}</span>
                  <ChevronDown size={14} className={cn("flex-shrink-0 transition-transform duration-200", isExp ? "rotate-180 text-[var(--text-secondary)]" : "text-[var(--text-muted)]")} />
                </button>

                {isExp && (
                  <div className="ml-[22px] pl-3 border-l-2 border-[var(--border-subtle)] mt-1 mb-2 space-y-0.5">
                    {group.sub.map(sub => {
                      let subHref = "";
                      try { subHref = sub.href(projectId); } catch { subHref = "#"; }
                      const sa = isActive(subHref);
                      return (
                        <Link key={sub.name} href={subHref} onClick={onClose} className="block group">
                          <div className={cn(
                            "flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-all duration-200",
                            sa
                              ? "bg-[#FF6B00]/10 text-[#FF6B00] font-bold"
                              : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                          )}>
                            <sub.icon size={14} className={cn("flex-shrink-0 transition-colors", sa ? "text-[#FF6B00]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]")} strokeWidth={sa ? 2.5 : 2} />
                            <span className="flex-1">{sub.name}</span>
                            {sub.badge && <Badge tipo={sub.badge} />}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return elements;
        })()}
      </nav>

      <div className="p-4" style={{ borderTop: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "var(--text-muted)" }}>ObraPro Chile v1.0</div>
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
  const isInsideProject = !!currentProjectId && currentProjectId !== "nuevo";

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

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-[60] p-2.5 rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.1)] backdrop-blur-md transition-colors"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
        onMouseEnter={e => (e.currentTarget.style.color = "var(--text-primary)")}
        onMouseLeave={e => (e.currentTarget.style.color = "var(--text-secondary)")}
      >
        <Menu size={18} />
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden bg-black/20 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Aquí hacemos el panel flotante y redondeado */}
      <aside
        className={cn(
          "flex flex-col flex-shrink-0",
          "fixed inset-y-0 left-0 z-[80]",
          "lg:static lg:z-auto",
          "transition-transform duration-300 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          "w-[270px]",
          // Estilos de "tarjeta flotante"
          "h-[calc(100vh-24px)] my-3 ml-3 rounded-3xl overflow-hidden",
          "backdrop-blur-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)]"
        )}
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
      >
        <SidebarContent onClose={() => setMobileOpen(false)} />
      </aside>
    </>
  );
}
