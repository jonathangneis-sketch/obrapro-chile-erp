"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  BookOpen, 
  User, 
  LogOut, 
  Menu, 
  X,
  Activity,
  Cpu,
  ShieldCheck,
  Gavel,
  ChevronRight,
  GraduationCap,
  Briefcase,
  FileText,
  Settings,
  Palette
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import ThemeSelector from "./ThemeSelector";

const navItems = [
  { name: "Portal de Inicio", href: "/dashboard", icon: LayoutDashboard },
  { name: "Gestión de Proyectos", href: "/dashboard/proyectos", icon: Briefcase, badge: "ACTIVO" },
  { name: "Herramientas Técnicas", href: "/dashboard/herramientas", icon: Cpu },
  { name: "Biblioteca Normativa", href: "/dashboard/normativas", icon: ShieldCheck },
  { name: "Auditoría de Licitación", href: "/dashboard/licitacion", icon: Gavel },
  { name: "Terminal Académica", href: "/dashboard/estudio", icon: GraduationCap },
  { name: "Perfil de Operador", href: "/dashboard/perfil", icon: User },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { signOut, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);

  return (
    <>
      {/* Mobile Toggle */}
      <div className="lg:hidden fixed top-6 left-6 z-[60]">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl text-engineering-navy dark:text-slate-100 shadow-lg"
        >
          {isOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-72 bg-white/5 dark:bg-black/20 backdrop-blur-xl border-r border-white/10 dark:border-white/10 flex flex-col transition-transform duration-500 ease-in-out lg:relative lg:translate-x-0 overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.1)]",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        
        {/* Logo Section Institutional */}
        <div className="p-10 pb-8 group">
          <div className="flex flex-col gap-4">
            <div className="w-14 h-14 bg-engineering-red rounded-2xl flex items-center justify-center shadow-lg transition-transform duration-500 group-hover:scale-110">
              <ShieldCheck size={32} className="text-white" />
            </div>
            <div className="space-y-0.5">
               <h1 className="text-xl font-black text-engineering-navy dark:text-slate-100 tracking-tight leading-none uppercase">ESTUDIOS MVP</h1>
               <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-[0.1em] uppercase">Portal de Ingeniería</p>
            </div>
          </div>
        </div>

        {/* Navigation Portal */}
        <nav className="flex-1 px-6 py-6 space-y-2 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(item.href));
            
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "group flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 relative",
                  isActive 
                    ? "bg-blue-50 dark:bg-slate-800 text-engineering-navy dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 dark:text-slate-450 hover:text-engineering-navy dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                )}
              >
                <div className={cn(
                  "transition-colors duration-300",
                  isActive ? "text-engineering-navy dark:text-slate-100" : "text-slate-400 group-hover:text-engineering-navy dark:group-hover:text-slate-150"
                )}>
                  <item.icon size={20} strokeWidth={2.5} />
                </div>
                
                <span className={cn(
                  "text-[11px] font-black uppercase tracking-wider flex-1",
                  isActive ? "text-engineering-navy dark:text-slate-100" : "text-slate-550 dark:text-slate-450 group-hover:text-engineering-navy dark:group-hover:text-slate-150"
                )}>{item.name}</span>
                
                {item.badge && (
                  <span className="text-[8px] font-black px-2 py-0.5 rounded bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 border border-green-100 dark:border-green-900/30 uppercase tracking-widest">
                    {item.badge}
                  </span>
                )}

                {isActive && (
                  <motion.div 
                    layoutId="sidebarActiveLine"
                    className="absolute left-0 w-1 h-8 bg-engineering-red rounded-full"
                  />
                )}
              </Link>
            );
          })}

          {/* Theme Selector Toggle */}
          <button
            onClick={() => setIsThemeOpen(true)}
            className="w-full group flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 text-slate-500 dark:text-slate-450 hover:text-engineering-red dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20"
          >
            <div className="text-slate-400 group-hover:text-engineering-red dark:group-hover:text-red-400 transition-colors">
              <Palette size={20} strokeWidth={2.5} />
            </div>
            <span className="text-[11px] font-black uppercase tracking-wider flex-1 text-left">Motor Estético</span>
          </button>
        </nav>

        {/* Bottom User Portal */}
        <div className="p-6 mt-auto">
          <div className="bg-white/5 dark:bg-white/5 backdrop-blur-md rounded-3xl p-6 border border-white/10 dark:border-white/10">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center">
                <User size={20} className="text-slate-400 dark:text-slate-500" />
              </div>
              <div className="overflow-hidden">
                <p className="text-[11px] font-black text-engineering-navy dark:text-slate-200 uppercase truncate">{user?.displayName || "Operador"}</p>
                <p className="text-[9px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-tighter truncate">{user?.email}</p>
              </div>
            </div>

            <button 
              onClick={() => signOut()}
              className="w-full flex items-center justify-center gap-3 py-3.5 text-[10px] font-black text-slate-500 dark:text-slate-400 hover:text-white bg-white dark:bg-slate-900 hover:bg-engineering-red dark:hover:bg-engineering-red border border-slate-100 dark:border-slate-800 hover:border-engineering-red dark:hover:border-engineering-red rounded-2xl transition-all group"
            >
              <LogOut size={16} />
              <span className="tracking-widest">CERRAR SESIÓN</span>
            </button>
          </div>

          <div className="mt-8 flex flex-col items-center gap-2">
             <p className="text-[9px] font-black text-slate-300 dark:text-slate-650 uppercase tracking-[0.4em]">Estudios MVP v6.0</p>
          </div>
        </div>
      </aside>

      {/* Theme Selector Modal */}
      <ThemeSelector isOpen={isThemeOpen} onClose={() => setIsThemeOpen(false)} />

      {/* Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>
    </>
  );
}
