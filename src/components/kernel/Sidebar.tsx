"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, User, LogOut, Menu, X, Cpu, ShieldCheck, Gavel,
  GraduationCap, Briefcase, Palette, Zap, Droplets, Flame, Thermometer,
  ChevronDown, Ruler, Calculator, BarChart3, Mountain, Building2,
  PanelLeftClose, PanelLeftOpen, Waves,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import ThemeSelector from "./ThemeSelector";
import { useTheme } from "@/contexts/ThemeContext";

type ChildItem = { name: string; href: string; icon: React.ElementType; color: string; group: string };

const HERRAMIENTAS_CHILDREN: ChildItem[] = [
  { name: "Eléctrico — RIC N°4",    href: "/dashboard/herramientas/electrico",      icon: Zap,         color: "text-yellow-400",  group: "Instalaciones" },
  { name: "Gas — DS N°66",          href: "/dashboard/herramientas/gas",             icon: Flame,       color: "text-orange-400",  group: "Instalaciones" },
  { name: "Agua Potable",           href: "/dashboard/herramientas/sanitario",       icon: Droplets,    color: "text-cyan-400",    group: "Instalaciones" },
  { name: "Alcantarillado",         href: "/dashboard/herramientas/alcantarillado",  icon: Waves,       color: "text-emerald-400", group: "Instalaciones" },
  { name: "Térmico — OGUC",         href: "/dashboard/herramientas/termico",         icon: Thermometer, color: "text-red-400",     group: "Instalaciones" },
  { name: "Cubicaciones",           href: "/dashboard/herramientas/cubicaciones",    icon: Ruler,       color: "text-purple-400",  group: "Economía" },
  { name: "APU Detallado",          href: "/dashboard/herramientas/apu",             icon: Calculator,  color: "text-emerald-400", group: "Economía" },
  { name: "Presupuesto Maestro",    href: "/dashboard/herramientas/presupuesto",     icon: BarChart3,   color: "text-amber-400",   group: "Economía" },
  { name: "Pre-dim. Estructural",   href: "/dashboard/herramientas/estructural",     icon: Building2,   color: "text-orange-400",  group: "Análisis" },
  { name: "Mecánica de Suelos",     href: "/dashboard/herramientas/mecanica-suelos", icon: Mountain,    color: "text-stone-400",   group: "Análisis" },
];

const NAV_ITEMS = [
  { name: "Inicio",        href: "/dashboard",           icon: LayoutDashboard },
  { name: "Proyectos",     href: "/dashboard/proyectos", icon: Briefcase },
  { name: "Herramientas",  href: "/dashboard/herramientas", icon: Cpu, children: HERRAMIENTAS_CHILDREN },
  { name: "Normativas",    href: "/dashboard/normativas", icon: ShieldCheck },
  { name: "Licitaciones",  href: "/dashboard/licitacion", icon: Gavel },
  { name: "Academia",      href: "/dashboard/estudio",    icon: GraduationCap },
  { name: "Mi Perfil",     href: "/dashboard/perfil",     icon: User },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { signOut, user } = useAuth();
  const { themeDefinition } = useTheme();

  const [mobileOpen, setMobileOpen]     = useState(false);
  const [collapsed, setCollapsed]       = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("sidebar-collapsed") === "true";
  });
  const [isThemeOpen, setIsThemeOpen]   = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({
    "Herramientas": pathname?.startsWith("/dashboard/herramientas") ?? false,
  });

  // Cerrar mobile en cambio de ruta
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const toggle = (name: string) =>
    setExpandedItems(prev => ({ ...prev, [name]: !prev[name] }));

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname?.startsWith(href);

  const SidebarContent = () => (
    <div className="flex flex-col h-full">

      {/* Logo + collapse toggle */}
      <div className="flex items-center justify-between px-4 py-5 border-b" style={{ borderColor: "var(--sidebar-border)" }}>
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}
              className="flex items-center gap-3 min-w-0"
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--primary)", boxShadow: "0 0 12px var(--primary-glow)" }}>
                <ShieldCheck size={16} className="text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-none" style={{ color: "var(--text-primary)", fontFamily: "Sora, sans-serif" }}>
                  Estudios MVP
                </p>
                <p className="text-[9px] uppercase tracking-widest mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                  {themeDefinition.name}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toggle collapse — solo desktop */}
        <button
          onClick={() => setCollapsed(c => {
            const next = !c;
            localStorage.setItem("sidebar-collapsed", String(next));
            return next;
          })}
          className="hidden lg:flex items-center justify-center w-7 h-7 rounded-md transition-all duration-150 hover:opacity-80"
          style={{ color: "var(--text-muted)", background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
          title={collapsed ? "Expandir sidebar" : "Colapsar sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 custom-scrollbar">
        {NAV_ITEMS.map(item => {
          const active = isActive(item.href);
          const hasChildren = "children" in item && Array.isArray(item.children);
          const expanded = expandedItems[item.name] ?? false;

          return (
            <div key={item.name}>
              {hasChildren ? (
                <>
                  <button
                    onClick={() => toggle(item.name)}
                    className={cn(
                      "sidebar-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all relative",
                      active && "active"
                    )}
                    title={collapsed ? item.name : undefined}
                  >
                    {active && <span className="glow-line" />}
                    <item.icon size={17} className="flex-shrink-0" />
                    <AnimatePresence>
                      {!collapsed && (
                        <motion.span
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                          transition={{ duration: 0.1 }}
                          className="flex-1 text-left text-[11px] font-semibold uppercase tracking-wider truncate"
                          style={{ fontFamily: "Inter, sans-serif" }}
                        >
                          {item.name}
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {!collapsed && (
                      <ChevronDown size={12} className={cn("flex-shrink-0 transition-transform duration-200", expanded && "rotate-180")}
                        style={{ color: "var(--text-muted)" }} />
                    )}
                  </button>

                  <AnimatePresence>
                    {expanded && !collapsed && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18, ease: "easeInOut" }}
                        className="overflow-hidden ml-3 mt-0.5"
                      >
                        {/* Agrupar por grupo */}
                        {["Instalaciones", "Economía", "Análisis"].map(group => {
                          const groupItems = (item.children as ChildItem[]).filter(c => c.group === group);
                          if (!groupItems.length) return null;
                          return (
                            <div key={group} className="mb-1">
                              <p className="text-[8px] font-black uppercase tracking-[0.2em] px-3 py-1.5"
                                style={{ color: "var(--text-muted)" }}>
                                {group}
                              </p>
                              {groupItems.map(child => (
                                <Link key={child.href} href={child.href}>
                                  <div className={cn(
                                    "sidebar-item flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all",
                                    pathname === child.href && "active"
                                  )}>
                                    {pathname === child.href && <span className="glow-line" style={{ height: "14px" }} />}
                                    <child.icon size={13} className={cn("flex-shrink-0", child.color)} />
                                    <span className="text-[10px] font-medium truncate" style={{ fontFamily: "Inter, sans-serif" }}>
                                      {child.name}
                                    </span>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <Link href={item.href}>
                  <div className={cn("sidebar-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all relative", active && "active")}
                    title={collapsed ? item.name : undefined}>
                    {active && <span className="glow-line" />}
                    <item.icon size={17} className="flex-shrink-0" />
                    <AnimatePresence>
                      {!collapsed && (
                        <motion.span
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                          transition={{ duration: 0.1 }}
                          className="flex-1 text-[11px] font-semibold uppercase tracking-wider truncate"
                          style={{ fontFamily: "Inter, sans-serif" }}
                        >
                          {item.name}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                </Link>
              )}
            </div>
          );
        })}

        {/* Theme */}
        <button
          onClick={() => setIsThemeOpen(true)}
          className="sidebar-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all mt-1"
          title={collapsed ? "Temas" : undefined}
        >
          <Palette size={17} className="flex-shrink-0" style={{ color: "var(--primary)" }} />
          {!collapsed && (
            <span className="flex-1 text-left text-[11px] font-semibold uppercase tracking-wider"
              style={{ fontFamily: "Inter, sans-serif" }}>
              Temas
            </span>
          )}
        </button>
      </nav>

      {/* User footer */}
      <div className="p-3 border-t" style={{ borderColor: "var(--sidebar-border)" }}>
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}>
            <User size={14} style={{ color: "var(--text-muted)" }} />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.1 }} className="flex-1 min-w-0"
              >
                <p className="text-[11px] font-bold truncate" style={{ color: "var(--text-primary)", fontFamily: "Sora, sans-serif" }}>
                  {user?.displayName?.split(" ")[0] || "Operador"}
                </p>
                <p className="text-[9px] truncate" style={{ color: "var(--text-muted)" }}>
                  {user?.email?.split("@")[0] ?? ""}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          {!collapsed && (
            <button onClick={() => signOut()}
              className="flex-shrink-0 p-1.5 rounded-lg transition-all hover:opacity-80"
              style={{ color: "var(--text-muted)", background: "var(--bg-subtle)" }}
              title="Cerrar sesión">
              <LogOut size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-5 left-4 z-[60] p-2.5 rounded-xl transition-all"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
      >
        <Menu size={18} />
      </button>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen sticky top-0 flex-shrink-0 transition-all duration-200 sidebar-enterprise",
          collapsed ? "w-[60px]" : "w-[240px]"
        )}
      >
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }} animate={{ x: 0 }} exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              className="fixed left-0 top-0 bottom-0 z-[80] w-[260px] lg:hidden flex flex-col sidebar-enterprise"
            >
              <button onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg"
                style={{ color: "var(--text-muted)", background: "var(--bg-elevated)" }}>
                <X size={14} />
              </button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <ThemeSelector isOpen={isThemeOpen} onClose={() => setIsThemeOpen(false)} />
    </>
  );
}
