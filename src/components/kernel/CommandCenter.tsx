"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Bell,
  Clock,
  User,
  HelpCircle,
  Search,
  Zap,
  Droplets,
  Flame,
  Thermometer,
  ShieldCheck,
  Gavel,
  GraduationCap,
  Briefcase,
  X,
  ArrowRight,
  FileText,
  ClipboardList,
  BookOpen,
  CalendarDays,
  Cpu,
  Users,
  HardHat,
  Building2,
  BarChart3,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { cn } from "@/lib/utils";

const projectRepo = new ProjectRepository();
import ThemeToggle from "@/components/ui/ThemeToggle";

// ── Static quick-search items ────────────────────────────────────────────────

interface SearchItem {
  label: string;
  sublabel?: string;
  href: string;
  icon: React.ElementType;
  group: string;
}

const STATIC_ITEMS: SearchItem[] = [
  // Herramientas normativas
  { label: "Cuadro de Cargas", sublabel: "RIC N°4 / SEC", href: "/dashboard/herramientas/electrico", icon: Zap, group: "Herramientas" },
  { label: "Agua Potable AP", sublabel: "NCh 2485 / RIDAA", href: "/dashboard/herramientas/sanitario", icon: Droplets, group: "Herramientas" },
  { label: "Gas DS 66", sublabel: "SEC Chile", href: "/dashboard/herramientas/gas", icon: Flame, group: "Herramientas" },
  { label: "Térmico OGUC", sublabel: "NCh 853 / OGUC", href: "/dashboard/herramientas/termico", icon: Thermometer, group: "Herramientas" },
  // Control de Obra
  { label: "RDI", sublabel: "Solicitudes de información", href: "/dashboard/control-obra/rdi", icon: FileText, group: "Control de Obra" },
  { label: "No Conformidades", sublabel: "NCR ISO 9001", href: "/dashboard/control-obra/ncr", icon: ClipboardList, group: "Control de Obra" },
  { label: "Libro de Obras", sublabel: "LGUC Art.144", href: "/dashboard/control-obra/libro-obras", icon: BookOpen, group: "Control de Obra" },
  { label: "Curva de Avance", sublabel: "EVM — SPI / CPI", href: "/dashboard/control-obra/curva-avance", icon: BarChart3, group: "Control de Obra" },
  { label: "Interferencias BIM", sublabel: "Clashes / BCF", href: "/dashboard/control-obra/interferencias", icon: Building2, group: "Control de Obra" },
  // Planillas
  { label: "APU Catálogo", sublabel: "Análisis de precios unitarios", href: "/dashboard/apus", icon: HardHat, group: "Planillas" },
  { label: "Programación de Obra", sublabel: "Gantt CPM — ruta crítica", href: "/dashboard/programacion", icon: CalendarDays, group: "Planillas" },
  // IA
  { label: "IA ObraPro Copiloto", sublabel: "Análisis normativo inteligente", href: "/dashboard/ia", icon: Cpu, group: "IA ObraPro" },
  // Capital Humano
  { label: "Trabajadores", sublabel: "Capital Humano RRHH", href: "/dashboard/rrhh/trabajadores", icon: Users, group: "Capital Humano" },
  { label: "Liquidaciones", sublabel: "AFP / Salud / Cesantía", href: "/dashboard/rrhh/liquidaciones", icon: Users, group: "Capital Humano" },
  // Páginas
  { label: "Normativas", sublabel: "RIC / OGUC / RIDDA", href: "/dashboard/normativas", icon: ShieldCheck, group: "Páginas" },
  { label: "Licitaciones", sublabel: "Mercado Público", href: "/dashboard/licitacion", icon: Gavel, group: "Páginas" },
  { label: "Academia", sublabel: "Malla curricular", href: "/dashboard/estudio", icon: GraduationCap, group: "Páginas" },
  { label: "Proyectos", sublabel: "Gestión de proyectos", href: "/dashboard/proyectos", icon: Briefcase, group: "Páginas" },
];

// ── Component ────────────────────────────────────────────────────────────────

export default function CommandCenter() {
  const { user } = useAuth();
  const router = useRouter();
  const [time, setTime] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>(STATIC_ITEMS.slice(0, 6));
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("es-CL", { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Cmd/Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Focus input when search opens
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchQuery("");
      setActiveIndex(0);
      setResults(STATIC_ITEMS.slice(0, 6));
    }
  }, [searchOpen]);

  // Search logic
  const doSearch = useCallback(async (q: string) => {
    const lower = q.toLowerCase().trim();
    if (!lower) {
      setResults(STATIC_ITEMS.slice(0, 6));
      return;
    }
    const filtered = STATIC_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(lower) ||
        (item.sublabel?.toLowerCase().includes(lower) ?? false)
    );
    if (user) {
      try {
        const projects = await projectRepo.searchByUserId(user.uid, 20);
        const projectItems: SearchItem[] = projects
          .map((p) => ({
            label: p.nombre ?? "Proyecto",
            sublabel: (p.tipo as string | undefined) ?? "Proyecto",
            href: `/dashboard/proyectos/${p.id}`,
            icon: Briefcase,
            group: "Proyectos",
          }))
          .filter(
            (p) =>
              p.label.toLowerCase().includes(lower) ||
              (p.sublabel?.toLowerCase().includes(lower) ?? false)
          );
        setResults([...filtered, ...projectItems]);
      } catch {
        setResults(filtered);
      }
    } else {
      setResults(filtered);
    }
    setActiveIndex(0);
  }, [user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    doSearch(searchQuery);
  }, [searchQuery, doSearch]);

  const navigate = useCallback((href: string) => {
    router.push(href);
    setSearchOpen(false);
    setSearchQuery("");
  }, [router]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[activeIndex]) {
      navigate(results[activeIndex].href);
    }
  };

  const groups = [...new Set(results.map((r) => r.group))];

  return (
    <>
      <header className="h-20 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between px-6 lg:px-10 relative z-40 shadow-sm transition-colors duration-300 flex-shrink-0">

        {/* Search trigger */}
        <button
          onClick={() => setSearchOpen(true)}
          className="flex-1 max-w-md flex items-center gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-left hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
        >
          <Search size={15} className="text-slate-400 flex-shrink-0" />
          <span className="text-sm text-slate-400 dark:text-slate-500 flex-1">Buscar proyectos, herramientas...</span>
          <span className="hidden sm:flex items-center gap-0.5">
            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[9px] font-black text-slate-400 border border-slate-200 dark:border-slate-700">⌘K</kbd>
          </span>
        </button>

        {/* Right actions */}
        <div className="flex items-center gap-2 lg:gap-5 ml-4">
          <div className="hidden xl:flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
            <Clock size={14} className="text-slate-400" />
            <span className="text-sm font-black text-engineering-navy dark:text-slate-300 tracking-widest tabular-nums">{time}</span>
          </div>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button className="p-2.5 text-slate-400 hover:text-engineering-navy dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all relative">
              <Bell size={18} />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-engineering-red rounded-full" />
            </button>
            <button className="p-2.5 text-slate-400 hover:text-engineering-navy dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all">
              <HelpCircle size={18} />
            </button>
          </div>

          <div className="h-8 w-px bg-slate-100 dark:bg-slate-800 hidden sm:block" />

          <div className="flex items-center gap-3 cursor-pointer group">
            <div className="text-right hidden md:block">
              <span className="text-sm font-black text-engineering-navy dark:text-slate-200 tracking-tight block leading-none">
                {user?.displayName?.split(" ")[0] || "Operador"}
              </span>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">
                {user?.email?.split("@")[0] ?? "Ing. Civil"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center group-hover:border-engineering-navy/30 transition-colors">
              <User size={18} className="text-slate-400 group-hover:text-engineering-navy dark:group-hover:text-blue-400 transition-colors" />
            </div>
          </div>
        </div>
      </header>

      {/* Search overlay */}
      {searchOpen && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4"
          onClick={(e) => {
            if (e.target === overlayRef.current) {
              setSearchOpen(false);
              setSearchQuery("");
            }
          }}
        >
          <div className="absolute inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">

            {/* Input row */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <Search size={16} className="text-slate-400 flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Buscar proyectos, herramientas, normativas..."
                className="flex-1 bg-transparent text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery("")} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                  <X size={14} />
                </button>
              )}
              <kbd
                onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                className="text-[9px] font-black px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-80 overflow-y-auto py-2">
              {results.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400 uppercase tracking-widest font-bold">
                  Sin resultados
                </p>
              ) : (
                groups.map((group) => {
                  let idxOffset = 0;
                  for (const g of groups) {
                    if (g === group) break;
                    idxOffset += results.filter((r) => r.group === g).length;
                  }
                  return (
                    <div key={group}>
                      <p className="px-4 pt-2 pb-1 text-[9px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-[0.3em]">
                        {group}
                      </p>
                      {results.filter((r) => r.group === group).map((item, localIdx) => {
                        const idx = idxOffset + localIdx;
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.href}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => navigate(item.href)}
                            className={cn(
                              "w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left",
                              isActive ? "bg-engineering-navy/5 dark:bg-blue-500/10" : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            )}
                          >
                            <div className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border transition-colors",
                              isActive
                                ? "bg-engineering-navy text-white border-engineering-navy"
                                : "bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-700"
                            )}>
                              <item.icon size={14} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={cn(
                                "text-sm font-bold truncate",
                                isActive ? "text-engineering-navy dark:text-blue-400" : "text-slate-700 dark:text-slate-300"
                              )}>
                                {item.label}
                              </p>
                              {item.sublabel && (
                                <p className="text-[10px] text-slate-400 dark:text-slate-600 uppercase tracking-widest truncate">
                                  {item.sublabel}
                                </p>
                              )}
                            </div>
                            {isActive && <ArrowRight size={14} className="text-engineering-navy dark:text-blue-400 flex-shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer hints */}
            <div className="px-4 py-2.5 border-t border-slate-50 dark:border-slate-800 flex items-center gap-4">
              {[["↑↓", "navegar"], ["↵", "abrir"], ["esc", "cerrar"]].map(([key, label]) => (
                <span key={key} className="text-[9px] text-slate-300 dark:text-slate-600 font-bold uppercase tracking-widest flex items-center gap-1">
                  <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[9px]">{key}</kbd>
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
