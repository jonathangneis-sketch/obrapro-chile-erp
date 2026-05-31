"use client";

import React, { useState } from "react";
import {
  Terminal,
  Zap,
  Droplets,
  Home,
  Calculator,
  Database,
  Settings,
  ShieldCheck,
  LayoutGrid,
  FileText,
  Gavel,
  BookOpen,
  User,
  Activity,
  Cpu,
  MonitorCheck,
  ChevronRight,
  Thermometer,
  ChevronDown,
  Wrench,
  Flame,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

/* ─────────────────────────── tipos ─────────────────────────────────── */

interface NavItem {
  icon: React.ElementType;
  label: string;
  href: string;
  children?: NavSubItem[];
}

interface NavSubItem {
  icon: React.ElementType;
  label: string;
  href: string;
  badge?: string;
}

/* ─────────────────────────── datos de navegación ───────────────────── */

const NAV_ITEMS: NavItem[] = [
  {
    icon:  LayoutGrid,
    label: "Mission Control",
    href:  "/dashboard",
  },
  {
    icon:  Database,
    label: "Asset Portfolio",
    href:  "/dashboard/proyectos",
  },
  {
    icon:  Cpu,
    label: "Compute Suite",
    href:  "/dashboard/herramientas",
    children: [
      {
        icon:  Zap,
        label: "Eléctrico RIC",
        href:  "/dashboard/herramientas",
        badge: "SEC",
      },
      {
        icon:  Droplets,
        label: "Sanitario RIDDA",
        href:  "/dashboard/herramientas",
        badge: "MOP",
      },
      {
        icon:  Thermometer,
        label: "Térmico OGUC",
        href:  "/dashboard/herramientas",
        badge: "MINVU",
      },
      {
        icon:  Flame,
        label: "Gas Dec. 66 SEC",
        href:  "/dashboard/herramientas",
        badge: "SEC",
      },
      {
        icon:  Calculator,
        label: "APU / Mercado",
        href:  "/dashboard/herramientas",
        badge: "BETA",
      },
    ],
  },
  {
    icon:  ShieldCheck,
    label: "Regulatory Hub",
    href:  "/dashboard/normativas",
  },
  {
    icon:  Gavel,
    label: "Bidding Terminal",
    href:  "/dashboard/licitacion",
  },
  {
    icon:  BookOpen,
    label: "Academic Hub",
    href:  "/dashboard/estudio",
  },
  {
    icon:  User,
    label: "Identity",
    href:  "/dashboard/perfil",
  },
];

/* ─────────────────────────── sub-componente: ítem con hijos ─────────── */

interface ExpandableNavItemProps {
  item: NavItem;
  isActive: boolean;
  pathname: string;
}

function ExpandableNavItem({ item, isActive, pathname }: ExpandableNavItemProps) {
  // Auto-expande si el path está activo
  const [expanded, setExpanded] = useState(isActive);

  return (
    <div>
      {/* Ítem principal */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className={cn(
          "w-full flex items-center justify-between px-4 py-4 rounded-2xl transition-all duration-500 group relative overflow-hidden",
          isActive
            ? "bg-zinc-900 border border-white/5 shadow-2xl"
            : "hover:bg-white/5 border border-transparent"
        )}
      >
        {isActive && (
          <motion.div
            layoutId="sidebarActive"
            className="absolute left-0 top-0 w-1 h-full bg-engineering-cyan shadow-[0_0_15px_#00fff2]"
          />
        )}

        <div className="flex items-center gap-4">
          <item.icon
            className={cn(
              "w-5 h-5 transition-all duration-500",
              isActive
                ? "text-engineering-cyan scale-110"
                : "text-zinc-700 group-hover:text-zinc-300"
            )}
          />
          <span
            className={cn(
              "text-[10px] font-black uppercase tracking-widest",
              isActive ? "text-white" : "text-zinc-600 group-hover:text-zinc-300"
            )}
          >
            {item.label}
          </span>
        </div>

        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-zinc-600 transition-transform duration-300",
            expanded && "rotate-180",
            isActive && "text-engineering-cyan"
          )}
        />
      </button>

      {/* Sub-ítems colapsables */}
      <AnimatePresence initial={false}>
        {expanded && item.children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="ml-4 mt-1 space-y-1 border-l border-white/5 pl-4">
              {item.children.map((child) => {
                // Para los sub-ítems del Compute Suite usamos data-attr como hash anchor
                const childActive =
                  pathname === child.href &&
                  item.children?.indexOf(child) === 0;

                return (
                  <Link
                    key={child.label}
                    href={child.href}
                    className={cn(
                      "flex items-center justify-between px-3 py-3 rounded-xl transition-all duration-300 group",
                      childActive
                        ? "bg-white/10 border border-white/10"
                        : "hover:bg-white/5 border border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <child.icon
                        className={cn(
                          "w-3.5 h-3.5 transition-colors",
                          childActive
                            ? "text-engineering-cyan"
                            : "text-zinc-700 group-hover:text-zinc-400"
                        )}
                      />
                      <span
                        className={cn(
                          "text-[9px] font-black uppercase tracking-widest",
                          childActive
                            ? "text-white"
                            : "text-zinc-600 group-hover:text-zinc-400"
                        )}
                      >
                        {child.label}
                      </span>
                    </div>
                    {child.badge && (
                      <span className="text-[7px] font-black bg-white/5 text-zinc-600 px-2 py-0.5 rounded-full uppercase tracking-widest border border-white/5">
                        {child.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────── sidebar principal ──────────────────────── */

export const Sidebar = () => {
  const pathname = usePathname();

  return (
    <aside className="w-72 border-r border-white/5 bg-zinc-950 flex flex-col p-6 z-50 relative overflow-hidden">
      {/* HUD Scanner Lines */}
      <div className="absolute top-0 left-0 w-full h-[1px] bg-engineering-cyan/20 animate-pulse" />
      <div className="absolute top-0 right-0 w-[1px] h-full bg-white/5" />

      {/* Logo */}
      <div className="flex items-center gap-4 px-2 mb-12 relative group cursor-default">
        <div className="relative">
          <div className="w-10 h-10 bg-engineering-cyan rounded-xl flex items-center justify-center shadow-[0_0_25px_rgba(0,255,242,0.4)] group-hover:scale-110 transition-all duration-500">
            <ShieldCheck className="text-black w-6 h-6" />
          </div>
          <div className="absolute -inset-2 border border-engineering-cyan/20 rounded-2xl animate-pulse" />
        </div>
        <div className="flex flex-col">
          <span className="font-black tracking-tighter text-xl uppercase text-white leading-none">
            Estudios MVP
          </span>
          <span className="text-[9px] font-black text-engineering-cyan uppercase tracking-[0.3em] mt-1">
            Alpha Terminal
          </span>
        </div>
      </div>

      {/* Navigation Matrix */}
      <nav className="flex-1 space-y-2 relative overflow-y-auto scrollbar-hide">
        <div className="text-[9px] font-black text-zinc-800 uppercase tracking-[0.4em] mb-6 px-2">
          Access Matrix
        </div>

        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname?.startsWith(item.href));

          // Ítem con sub-menú
          if (item.children) {
            return (
              <ExpandableNavItem
                key={item.label}
                item={item}
                isActive={isActive}
                pathname={pathname ?? ""}
              />
            );
          }

          // Ítem simple
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-4 py-4 rounded-2xl transition-all duration-500 group relative overflow-hidden",
                isActive
                  ? "bg-zinc-900 border border-white/5 shadow-2xl"
                  : "hover:bg-white/5 border border-transparent"
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebarActive"
                  className="absolute left-0 top-0 w-1 h-full bg-engineering-cyan shadow-[0_0_15px_#00fff2]"
                />
              )}

              <div className="flex items-center gap-4">
                <item.icon
                  className={cn(
                    "w-5 h-5 transition-all duration-500",
                    isActive
                      ? "text-engineering-cyan scale-110"
                      : "text-zinc-700 group-hover:text-zinc-300"
                  )}
                />
                <span
                  className={cn(
                    "text-[10px] font-black uppercase tracking-widest",
                    isActive
                      ? "text-white"
                      : "text-zinc-600 group-hover:text-zinc-300"
                  )}
                >
                  {item.label}
                </span>
              </div>

              <ChevronRight
                className={cn(
                  "w-4 h-4 transition-all",
                  isActive
                    ? "text-engineering-cyan opacity-100"
                    : "text-zinc-800 opacity-0 group-hover:opacity-40"
                )}
              />
            </Link>
          );
        })}
      </nav>

      {/* Footer Telemetry */}
      <div className="mt-auto pt-8 border-t border-white/5 space-y-6 relative">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <Activity size={14} className="text-zinc-800" />
            <span className="text-[9px] font-black text-zinc-700 uppercase tracking-widest">
              Uptime: 99.9%
            </span>
          </div>
          <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_#22c55e]" />
        </div>

        <Link
          href="/dashboard/perfil"
          className="flex items-center gap-4 p-4 bg-zinc-900/50 rounded-2xl border border-white/5 hover:border-white/10 transition-all group"
        >
          <div className="w-10 h-10 rounded-xl bg-zinc-950 border border-white/5 flex items-center justify-center overflow-hidden relative">
            <User size={20} className="text-zinc-700 group-hover:text-white transition-colors" />
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-zinc-950 rounded-full" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-white uppercase tracking-tight">
              Technical Admin
            </span>
            <span className="text-[8px] font-bold text-zinc-700 uppercase tracking-widest">
              Operator V5
            </span>
          </div>
        </Link>

        <div className="text-center">
          <span className="text-[8px] font-bold text-zinc-900 uppercase tracking-[0.5em]">
            Anti-Gravity v5.1.0
          </span>
        </div>
      </div>
    </aside>
  );
};
