"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  Home, FolderOpen, Cpu, DollarSign, Calendar, HardHat,
  FileText, GraduationCap, Bot, Settings, ChevronDown,
  Zap, Flame, Droplets, Waves, Thermometer, Mountain, Building2,
  Ruler, Calculator, BarChart3, TrendingUp, Menu, X, LogOut, ChevronRight,
  Plus, MapPin, ShieldCheck, BookOpen, Scale,
} from "lucide-react";

type SubItem = {
  name: string;
  icon: React.ElementType;
  enabled?: boolean;
  requiresProject?: boolean;
  href?: string;
  projectHref?: (id: string) => string;
};
type NavModule = {
  id: string;
  name: string;
  icon: React.ElementType;
  href?: string;
  enabled: boolean;
  children?: SubItem[];
  subItems?: Array<{ name: string; href: string; icon: React.ElementType }>;
};
interface ActiveProject { id: string; nombre: string; direccion?: string; }
const LS_KEY = "obraproActiveProject";

const MODULES: NavModule[] = [
  // 1 — Centro de Operaciones
  { id: "operations", name: "Centro de Operaciones", icon: Home, href: "/dashboard", enabled: true },

  // 2 — Proyectos
  {
    id: "projects", name: "Proyectos", icon: FolderOpen, href: "/dashboard/proyectos", enabled: true,
    subItems: [
      { name: "Nuevo Proyecto", href: "/dashboard/proyectos/nuevo", icon: Plus },
      { name: "Mis Proyectos",  href: "/dashboard/proyectos",       icon: FolderOpen },
    ],
  },

  // 3 — Diseño e Ingeniería (requiere proyecto activo)
  {
    id: "engineering", name: "Diseño e Ingeniería", icon: Cpu, enabled: true,
    children: [
      { name: "Eléctrico RIC",       icon: Zap,         requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/electrico`          },
      { name: "Gas DS66",            icon: Flame,       requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/gas`                },
      { name: "Agua NCh2485",        icon: Droplets,    requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/sanitario`           },
      { name: "Térmico OGUC",        icon: Thermometer, requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/termico`             },
      { name: "Alcantarillado",      icon: Waves,       requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/agua-alcantarillado` },
      { name: "Mecánica Suelos",     icon: Mountain,    requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/mecanica-suelos`     },
      { name: "Predimensionamiento", icon: Building2,   requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/estructural`         },
    ],
  },

  // 4 — Economía
  {
    id: "economy", name: "Economía", icon: DollarSign, enabled: true,
    children: [
      { name: "Cubicaciones",        icon: Ruler,      requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/especialidades/cubicacion` },
      { name: "APU",                 icon: Calculator, href: "/dashboard/herramientas/apu"                                                                },
      { name: "Presupuesto Maestro", icon: BarChart3,  requiresProject: true, projectHref: (id) => `/dashboard/proyectos/${id}/presupuesto`               },
      { name: "Licitación",          icon: Scale,      href: "/dashboard/licitacion"                                                                      },
      { name: "Flujo de Caja",       icon: TrendingUp, enabled: false                                                                                    },
    ],
  },

  // 5 — Permisos y Normativa
  {
    id: "normativa", name: "Permisos y Normativa", icon: ShieldCheck, enabled: true, href: "/dashboard/permisos",
    children: [
      { name: "Permisos DOM",    icon: FileText, enabled: false                          },
      { name: "OGUC 2026",       icon: FileText, href: "/dashboard/normativas"            },
      { name: "Normas Chilenas", icon: FileText, href: "/dashboard/normativas"            },
      { name: "Actualizaciones", icon: FileText, enabled: false                          },
    ],
  },

  // 6 — Programación
  { id: "scheduling", name: "Programación", icon: Calendar, href: "/dashboard/programacion", enabled: true },

  // 7 — Construcción (expandible, todo en desarrollo)
  {
    id: "construction", name: "Construcción", icon: HardHat, enabled: true, href: "/dashboard/construccion",
    children: [
      { name: "Inicio de Obra",    icon: HardHat,       enabled: false },
      { name: "Libro de Obra",     icon: BookOpen,      enabled: false },
      { name: "Control de Avance", icon: BarChart3,     enabled: false },
      { name: "Mejores Prácticas", icon: GraduationCap, enabled: false },
      { name: "Innovación",        icon: Zap,           enabled: false },
    ],
  },

  // 8 — Documentación
  { id: "documentation", name: "Documentación", icon: FileText, href: "/dashboard/normativas", enabled: true },

  // 9 — Biblioteca Técnica (expandible, todo en desarrollo)
  {
    id: "biblioteca", name: "Biblioteca Técnica", icon: BookOpen, enabled: true, href: "/dashboard/biblioteca",
    children: [
      { name: "Manuales MINVU",  icon: FileText,      enabled: false },
      { name: "Manuales MOP",    icon: FileText,      enabled: false },
      { name: "Guías Prácticas", icon: GraduationCap, enabled: false },
    ],
  },

  // 10 — Academia Técnica
  { id: "academia",    name: "Academia Técnica", icon: GraduationCap, href: "/dashboard/estudio",  enabled: true },

  // 11 — Academia IA
  { id: "academia-ia", name: "Academia IA",      icon: Bot,           href: "/dashboard/academia", enabled: true },

  // 12 — Configuración
  { id: "settings",    name: "Configuración",    icon: Settings,      href: "/dashboard/perfil",   enabled: true },
];

function ProntoBadge() {
  return (
    <span className="flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
      style={{ background: "#F1F5F9", color: "#94A3B8", border: "1px solid #E2E8F0" }}>
      Pronto
    </span>
  );
}

function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const [activeProject, setActiveProject] = useState<ActiveProject | null>(null);

  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(LS_KEY);
        setActiveProject(raw ? (JSON.parse(raw) as ActiveProject) : null);
      } catch { setActiveProject(null); }
    };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  const inProjectPath = !!pathname?.includes("/proyectos/");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    projects: false, engineering: inProjectPath, economy: inProjectPath,
  });
  const toggle = (id: string) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  const isActive = (href?: string) => {
    if (!href) return false;
    return href === "/dashboard" ? pathname === href : !!pathname?.startsWith(href);
  };
  const resolveChildHref = (child: SubItem): string | null => {
    if (child.enabled === false) return null;
    if (child.requiresProject) return activeProject ? child.projectHref!(activeProject.id) : null;
    return child.href ?? null;
  };
  const handleChildClick = (child: SubItem) => {
    if (child.enabled === false) return;
    if (child.requiresProject && !activeProject) { router.push("/dashboard/proyectos"); onClose?.(); return; }
    const href = resolveChildHref(child);
    if (href) { router.push(href); onClose?.(); }
  };

  return (
    <div className="flex flex-col h-full select-none"
      style={{ background: "rgba(255,255,255,0.97)", borderRight: "1px solid #E2E8F0" }}>

      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-4" style={{ borderBottom: "1px solid #E2E8F0" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: "linear-gradient(140deg, #2D6BE4 0%, #1A4FC4 100%)", boxShadow: "0 2px 8px rgba(45,107,228,0.28)" }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" stroke="rgba(255,255,255,0.3)" strokeWidth="0.7" fill="none" />
              <line x1="1.5" y1="5.5"  x2="14.5" y2="5.5"  stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
              <line x1="1.5" y1="10.5" x2="14.5" y2="10.5" stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
              <line x1="5.5" y1="1.5"  x2="5.5"  y2="14.5" stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
              <line x1="10.5" y1="1.5" x2="10.5" y2="14.5" stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
              <path d="M4 11 L4 7.8 L8 4.5 L12 7.8 L12 11 Z" fill="white" />
            </svg>
          </div>
          <div>
            <div className="leading-none">
              <span className="text-[15px] font-extrabold" style={{ color: "#2D6BE4", letterSpacing: "-0.03em" }}>OBRA</span>
              <span className="text-[15px] font-extrabold" style={{ color: "#FF6B2B", letterSpacing: "-0.03em" }}>PRO</span>
            </div>
            <p className="text-[8.5px] font-bold mt-0.5" style={{ color: "#94A3B8", letterSpacing: "0.2em" }}>CHILE</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 rounded-md transition-colors hover:bg-slate-100" style={{ color: "#94A3B8" }}>
            <X size={15} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" style={{ scrollbarWidth: "none" }}>
        {MODULES.map(mod => {
          const active      = isActive(mod.href);
          const hasChildren = !!(mod.children?.length || mod.subItems?.length);
          const isExp       = expanded[mod.id] ?? false;

          if (hasChildren) {
            const kids = mod.children ?? [];
            const subs = mod.subItems ?? [];
            // Split header: name navigates to href (if present), chevron only toggles
            const modHasLink = !!(mod.href && mod.enabled);
            return (
              <div key={mod.id}>
                {modHasLink ? (
                  <div className="flex items-center rounded-lg overflow-hidden transition-colors duration-150 hover:bg-[#EEF4FF]">
                    <Link href={mod.href!} onClick={onClose}
                      className="flex items-center gap-2 flex-1 px-3 py-2 text-left"
                      style={{ color: "#374151" }}>
                      <mod.icon size={15} className="flex-shrink-0" />
                      <span className="flex-1 text-[12px] font-semibold truncate">{mod.name}</span>
                    </Link>
                    <button onClick={() => toggle(mod.id)}
                      className="px-2.5 py-2 hover:text-[#2D6BE4] transition-colors duration-150"
                      style={{ color: "#9CA3AF", borderLeft: "1px solid #E2E8F0" }}
                      title="Expandir">
                      <ChevronDown size={11} className="flex-shrink-0 transition-transform duration-200"
                        style={{ transform: isExp ? "rotate(180deg)" : "rotate(0deg)" }} />
                    </button>
                  </div>
                ) : (
                  <button onClick={() => mod.enabled ? toggle(mod.id) : undefined}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors duration-150 hover:bg-[#EEF4FF] hover:text-[#2D6BE4]"
                    style={{ color: mod.enabled ? "#374151" : "#9CA3AF" }}>
                    <mod.icon size={15} className="flex-shrink-0" />
                    <span className="flex-1 text-[12px] font-semibold truncate">{mod.name}</span>
                    {!mod.enabled && <ProntoBadge />}
                    {mod.enabled && (
                      <ChevronDown size={11} className="flex-shrink-0 transition-transform duration-200"
                        style={{ transform: isExp ? "rotate(180deg)" : "rotate(0deg)" }} />
                    )}
                  </button>
                )}
                <div className="overflow-hidden transition-all duration-200 ease-in-out"
                  style={{ maxHeight: isExp ? "600px" : "0px", opacity: isExp ? 1 : 0 }}>
                  <div className="ml-4 mt-1 mb-1.5 space-y-0.5 pl-3" style={{ borderLeft: "1.5px solid #E2E8F0" }}>
                    {subs.map(sub => {
                      const sa = (sub.href === "/dashboard/proyectos" && pathname === "/dashboard/proyectos")
                        || (sub.href !== "/dashboard/proyectos" && !!pathname?.startsWith(sub.href));
                      return (
                        <Link key={sub.href} href={sub.href} onClick={onClose}>
                          <div className={cn("flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors duration-150 text-[11px] font-medium",
                            sa ? "bg-[#EEF4FF] text-[#2D6BE4]" : "text-[#6B7280] hover:bg-[#F8FAFC] hover:text-[#374151]")}>
                            <sub.icon size={12} className="flex-shrink-0" />
                            <span className="truncate">{sub.name}</span>
                          </div>
                        </Link>
                      );
                    })}
                    {kids.map(child => {
                      if (child.enabled === false) {
                        return (
                          <div key={child.name} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium"
                            style={{ color: "#9CA3AF", cursor: "default" }}>
                            <child.icon size={12} className="flex-shrink-0" />
                            <span className="truncate flex-1">{child.name}</span>
                            <ProntoBadge />
                          </div>
                        );
                      }
                      const rHref = resolveChildHref(child);
                      const ca = rHref ? !!pathname?.startsWith(rHref) : false;
                      const np = !!(child.requiresProject && !activeProject);
                      return (
                        <button key={child.name} onClick={() => handleChildClick(child)}
                          title={np ? "Selecciona un proyecto primero" : undefined}
                          className={cn("w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors duration-150 text-[11px] font-medium text-left",
                            ca ? "bg-[#EEF4FF] text-[#2D6BE4]"
                              : np ? "text-[#9CA3AF] hover:bg-orange-50 hover:text-orange-600"
                                : "text-[#6B7280] hover:bg-[#F8FAFC] hover:text-[#374151]")}>
                          <child.icon size={12} className="flex-shrink-0" />
                          <span className="truncate flex-1">{child.name}</span>
                          {np && (
                            <span className="flex-shrink-0 text-[8px] font-bold px-1 py-0.5 rounded"
                              style={{ background: "#FEF3C7", color: "#D97706" }}>Sin proyecto</span>
                          )}
                          {ca && <ChevronRight size={10} className="ml-auto flex-shrink-0 opacity-50" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }

          if (mod.enabled && mod.href) {
            return (
              <Link key={mod.id} href={mod.href} onClick={onClose}>
                <div className={cn("flex items-center gap-2 px-3 py-2 rounded-lg transition-colors duration-150",
                  active ? "text-white" : "text-[#374151] hover:bg-[#EEF4FF] hover:text-[#2D6BE4]")}
                  style={active ? { background: "#2D6BE4" } : undefined}>
                  <mod.icon size={15} className="flex-shrink-0" />
                  <span className="flex-1 text-[12px] font-semibold truncate">{mod.name}</span>
                </div>
              </Link>
            );
          }

          return (
            <div key={mod.id} className="flex items-center gap-2 px-3 py-2 rounded-lg"
              style={{ color: "#9CA3AF", cursor: "default" }}>
              <mod.icon size={15} className="flex-shrink-0" />
              <span className="flex-1 text-[12px] font-semibold truncate">{mod.name}</span>
              <ProntoBadge />
            </div>
          );
        })}
      </nav>

      {/* Footer: Proyecto Activo */}
      <div className="px-3 pb-2 pt-1">
        {activeProject ? (
          <Link href={`/dashboard/proyectos/${activeProject.id}`} onClick={onClose}>
            <div className="w-full rounded-xl p-3 transition-colors hover:bg-blue-50 cursor-pointer"
              style={{ background: "#F0F7FF", border: "1px solid #BFDBFE" }}>
              <p className="text-[8.5px] font-black uppercase tracking-[0.18em] mb-2" style={{ color: "#3B82F6" }}>
                Proyecto Activo
              </p>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center"
                  style={{ background: "linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)" }}>
                  <span className="text-white text-base">🏠</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold truncate" style={{ color: "#1D4ED8" }}>{activeProject.nombre}</p>
                  {activeProject.direccion && (
                    <p className="text-[9px] truncate flex items-center gap-1 mt-0.5" style={{ color: "#60A5FA" }}>
                      <MapPin size={8} className="flex-shrink-0" />{activeProject.direccion}
                    </p>
                  )}
                </div>
                <ChevronRight size={12} className="flex-shrink-0" style={{ color: "#93C5FD" }} />
              </div>
            </div>
          </Link>
        ) : (
          <Link href="/dashboard/proyectos" onClick={onClose}>
            <div className="w-full rounded-xl p-3 transition-colors hover:bg-blue-50 cursor-pointer flex items-center gap-2.5"
              style={{ background: "#F8FAFC", border: "1.5px dashed #CBD5E1" }}>
              <div className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: "#EEF4FF" }}>
                <FolderOpen size={16} style={{ color: "#2D6BE4" }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold" style={{ color: "#2D6BE4" }}>Seleccionar Proyecto</p>
                <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>Ningún proyecto activo</p>
              </div>
              <ChevronRight size={12} className="flex-shrink-0" style={{ color: "#CBD5E1" }} />
            </div>
          </Link>
        )}
        <div className="mt-2.5 pt-2.5 flex items-center justify-between" style={{ borderTop: "1px solid #E2E8F0" }}>
          <p className="text-[8.5px] leading-relaxed" style={{ color: "#CBD5E1" }}>
            ObraPro Chile v1.0.0<br />
            &copy; 2025 ObraPro SpA
          </p>
          <button onClick={() => signOut()}
            className="p-1.5 rounded-lg transition-colors duration-150 hover:bg-red-50 hover:text-red-400"
            style={{ color: "#CBD5E1" }} title="Cerrar sesión">
            <LogOut size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-[60] p-2.5 rounded-xl shadow-sm transition-colors hover:bg-slate-50"
        style={{ background: "rgba(255,255,255,0.97)", border: "1px solid #E2E8F0", color: "#374151" }}
      >
        <Menu size={18} />
      </button>

      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden"
          style={{ background: "rgba(15,23,42,0.2)", backdropFilter: "blur(3px)" }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Problema 2: un único <aside> — desktop estático, mobile overlay con transform */}
      <aside
        className={cn(
          "flex flex-col flex-shrink-0 h-screen",
          // Mobile: fixed overlay, desliza desde la izquierda
          "fixed inset-y-0 left-0 z-[80]",
          // Desktop: estático en el flujo flex normal
          "lg:static lg:z-auto",
          "transition-transform duration-300 ease-out",
          // Mobile: oculto por defecto, visible cuando mobileOpen; desktop: siempre visible
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
        style={{ width: "220px" }}
      >
        <SidebarContent onClose={() => setMobileOpen(false)} />
      </aside>
    </>
  );
}
