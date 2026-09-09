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
  ShieldCheck,
  Gavel,
  GraduationCap,
  Briefcase,
  X,
  ArrowRight,
  FileText,
  BookOpen,
  CalendarDays,
  Cpu,
  Users,
  HardHat,
  LogOut,
  Settings,
  Command,
  ChevronRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { motion, AnimatePresence } from "framer-motion";

const projectRepo = new ProjectRepository();

interface SearchItem {
  label: string;
  sublabel?: string;
  href: string;
  icon: React.ElementType;
  group: string;
  badge?: string;
}

const STATIC_ITEMS: SearchItem[] = [
  {
    label: "Crear Orden de Compra",
    sublabel: "Aprovisionamiento y finanzas",
    href: "/dashboard/abastecimiento/ordenes-compra",
    icon: Zap,
    group: "Acciones Rápidas",
    badge: "Nuevo",
  },
  {
    label: "Subir Factura de Compra",
    sublabel: "Cuentas por Pagar (CXP)",
    href: "/dashboard/finanzas/cxp",
    icon: FileText,
    group: "Acciones Rápidas",
  },
  {
    label: "Registrar Asistencia",
    sublabel: "Capital Humano RRHH",
    href: "/dashboard/rrhh/asistencia",
    icon: Users,
    group: "Acciones Rápidas",
  },
  {
    label: "Catálogo de Recursos",
    sublabel: "Materiales, MO, equipos, subcontratos",
    href: "/dashboard/catalogo",
    icon: Droplets,
    group: "Maestros",
  },
  {
    label: "Bases de Datos APU",
    sublabel: "Análisis de precios unitarios",
    href: "/dashboard/apus",
    icon: HardHat,
    group: "Maestros",
  },
  {
    label: "Programación de Obra",
    sublabel: "Gantt CPM y ruta crítica",
    href: "/dashboard/programacion",
    icon: CalendarDays,
    group: "Planificación",
  },
  {
    label: "IA ObraPro Copiloto",
    sublabel: "Análisis normativo inteligente",
    href: "/dashboard/ia/chat",
    icon: Sparkles,
    group: "Inteligencia",
    badge: "Beta",
  },
  {
    label: "Expediente y Contratos",
    sublabel: "Capital Humano RRHH",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    group: "Capital Humano",
  },
  {
    label: "Licitaciones",
    sublabel: "Mercado Público API",
    href: "/dashboard/licitaciones-estudios",
    icon: Gavel,
    group: "Módulos",
  },
  {
    label: "CRM Comercial",
    sublabel: "Clientes y embudos",
    href: "/dashboard/crm",
    icon: Briefcase,
    group: "Módulos",
  },
  {
    label: "Portafolio de Proyectos",
    sublabel: "Gestión centralizada",
    href: "/dashboard/proyectos",
    icon: Briefcase,
    group: "Módulos",
  },
];

export default function CommandCenter() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [time, setTime] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>(
    STATIC_ITEMS.slice(0, 7)
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Reloj en vivo
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("es-CL", { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Atajos de teclado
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

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSearchQuery("");
      setActiveIndex(0);
      setResults(STATIC_ITEMS.slice(0, 7));
    }
  }, [searchOpen]);

  const doSearch = useCallback(
    async (q: string) => {
      const lower = q.toLowerCase().trim();
      if (!lower) {
        setResults(STATIC_ITEMS.slice(0, 7));
        return;
      }
      const filtered = STATIC_ITEMS.filter(
        (item) =>
          item.label.toLowerCase().includes(lower) ||
          (item.sublabel?.toLowerCase().includes(lower) ?? false)
      );
      if (user) {
        try {
          const projects = await projectRepo.searchByUserId(user.uid, 10);
          const projectItems: SearchItem[] = projects
            .map((p) => ({
              label: p.nombre ?? "Proyecto",
              sublabel: (p.tipo as string | undefined) ?? "Proyecto",
              href: "/dashboard/proyectos/" + p.id,
              icon: Briefcase,
              group: "Tus Proyectos",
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
    },
    [user]
  );

  useEffect(() => {
    doSearch(searchQuery);
  }, [searchQuery, doSearch]);

  const navigate = useCallback(
    (href: string) => {
      router.push(href);
      setSearchOpen(false);
      setSearchQuery("");
    },
    [router]
  );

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
    <React.Fragment>
      <header
        className="h-[4.5rem] flex items-center justify-between px-6 lg:px-8 relative z-40 flex-shrink-0 backdrop-blur-md"
        style={{
          background: "rgba(var(--bg-base-rgb), 0.7)",
          borderBottom: "1px solid rgba(128, 128, 128, 0.15)",
        }}
      >
        {/* Search Bar - Look Vercel/Linear */}
        <button
          onClick={() => setSearchOpen(true)}
          className="w-10 h-10 md:w-auto md:h-auto md:flex-1 max-w-[420px] flex items-center justify-center md:justify-start gap-0 md:gap-3 p-0 md:px-4 md:py-2.5 rounded-none text-left transition-all duration-300 group shadow-none hover:shadow-[4px_4px_0px_var(--border-default)]"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
          }}
        >
          <Search
            size={16}
            style={{ color: "var(--text-muted)" }}
            className="flex-shrink-0 group-hover:text-[var(--primary)] transition-colors"
          />
          <span
            className="hidden md:block text-[13px] flex-1 font-medium tracking-tight"
            style={{ color: "var(--text-secondary)" }}
          >
            Busca un proyecto, acción o comando...
          </span>
          <div className="hidden lg:flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
            <kbd
              className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold shadow-sm"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-muted)",
                border: "1px solid var(--border-default)",
              }}
            >
              ⌘
            </kbd>
            <kbd
              className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold shadow-sm"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-muted)",
                border: "1px solid var(--border-default)",
              }}
            >
              K
            </kbd>
          </div>
        </button>

        <div className="flex items-center gap-2 lg:gap-4 ml-4">
          {/* Reloj Premium */}
          <div
            className="hidden xl:flex items-center gap-2.5 px-4 py-2 rounded-none shadow-none"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span
              className="text-xs font-bold tracking-[0.15em] tabular-nums"
              style={{ color: "var(--text-primary)" }}
            >
              {time || "00:00:00"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />

            {/* Notificaciones Premium */}
            <Popover>
              <PopoverTrigger
                className="w-10 h-10 rounded-none flex items-center justify-center transition-all relative outline-none bg-transparent border border-transparent cursor-pointer hover:bg-[var(--bg-elevated)] hover:border-[var(--border-default)]"
                style={{ color: "var(--text-muted)" }}
              >
                <Bell size={18} />
                {hasUnread && (
                  <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[var(--bg-base)]" />
                )}
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-[340px] p-0 rounded-none overflow-hidden"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  boxShadow: "8px 8px 0px var(--border-default)",
                }}
              >
                <div
                  className="flex items-center justify-between px-5 py-4"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <span
                    className="text-sm font-bold tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Bandeja de Entrada
                  </span>
                  {hasUnread && (
                    <button
                      onClick={() => setHasUnread(false)}
                      className="text-[11px] font-semibold flex items-center gap-1.5 transition-opacity hover:opacity-80"
                      style={{ color: "var(--primary)" }}
                    >
                      <CheckCircle2 size={12} />
                      Marcar todo
                    </button>
                  )}
                </div>
                <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
                  {hasUnread ? (
                    <>
                      <div className="p-3 rounded-xl transition-colors cursor-pointer hover:bg-[var(--bg-elevated)] flex gap-3 items-start relative overflow-hidden group">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-8 h-8 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <FileText size={14} className="text-red-500" />
                        </div>
                        <div>
                          <p
                            className="text-xs font-semibold leading-tight"
                            style={{ color: "var(--text-primary)" }}
                          >
                            Requiere tu firma urgente
                          </p>
                          <p
                            className="text-[11px] mt-1 line-clamp-2"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            Contrato de Subcontrato &quot;Instalaciones Eléctricas&quot; - Empresa Ingeniería SPA.
                          </p>
                          <p className="text-[9px] font-medium text-red-500 mt-2 uppercase tracking-widest">
                            Hace 10 min
                          </p>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl transition-colors cursor-pointer hover:bg-[var(--bg-elevated)] flex gap-3 items-start relative group">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Cpu size={14} className="text-blue-500" />
                        </div>
                        <div>
                          <p
                            className="text-xs font-semibold leading-tight"
                            style={{ color: "var(--text-primary)" }}
                          >
                            Actualización del Sistema
                          </p>
                          <p
                            className="text-[11px] mt-1 line-clamp-2"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            Se han desplegado mejoras en el Centro de Operaciones y nuevos flujos RRHH.
                          </p>
                          <p className="text-[9px] font-medium mt-2 uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                            Hace 1 hora
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="py-12 flex flex-col items-center justify-center text-center">
                      <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center mb-3">
                        <CheckCircle2 size={24} style={{ color: "var(--text-muted)" }} opacity={0.5} />
                      </div>
                      <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Estás al día</p>
                      <p className="text-[11px] mt-1" style={{ color: "var(--text-secondary)" }}>No tienes notificaciones pendientes.</p>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {/* Ayuda Premium */}
            <Popover>
              <PopoverTrigger
                className="w-10 h-10 rounded-none flex items-center justify-center transition-all outline-none bg-transparent border border-transparent cursor-pointer hover:bg-[var(--bg-elevated)] hover:border-[var(--border-default)]"
                style={{ color: "var(--text-muted)" }}
              >
                <HelpCircle size={18} />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-56 p-1.5 rounded-none"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  boxShadow: "8px 8px 0px var(--border-default)",
                }}
              >
                <div className="flex flex-col">
                  <div className="px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Soporte</p>
                  </div>
                  {[
                    { icon: BookOpen, label: "Centro de Ayuda" },
                    { icon: Sparkles, label: "Novedades" },
                  ].map(({ icon: Icon, label }) => (
                    <button
                      key={label}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-[13px] font-medium rounded-xl transition-colors text-left hover:bg-[var(--bg-elevated)]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Icon size={15} style={{ color: "var(--text-muted)" }} />
                      {label}
                    </button>
                  ))}
                  <div className="h-px my-1.5 mx-2" style={{ background: "var(--border-subtle)" }} />
                  <button
                    className="w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-medium rounded-xl transition-colors text-left hover:bg-[var(--bg-elevated)]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <div className="flex items-center gap-3">
                      <Command size={15} style={{ color: "var(--text-muted)" }} />
                      Atajos
                    </div>
                    <kbd className="px-1.5 py-0.5 rounded-[4px] text-[9px] font-black" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>⌘K</kbd>
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div
            className="h-8 w-px hidden sm:block mx-1"
            style={{ background: "var(--border-default)" }}
          />

          {/* Perfil de Usuario Premium (Look Linear/Notion) */}
          <Popover>
            <PopoverTrigger className="flex items-center gap-3 cursor-pointer group outline-none bg-transparent border-none p-0 rounded-full hover:opacity-80 transition-opacity">
              <div className="text-right hidden md:block">
                <div className="flex items-center justify-end gap-2">
                  <span
                    className="text-[13px] font-bold tracking-tight block leading-none"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {user?.displayName?.split(" ")[0] || "Operador"}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-wider bg-orange-500/10 text-orange-600 border border-orange-500/20">
                    Pro
                  </span>
                </div>
                <p
                  className="text-[10px] font-semibold tracking-wider mt-1 opacity-70"
                  style={{ color: "var(--text-muted)" }}
                >
                  {user?.email?.split("@")[0] ?? "Ing. Civil"}
                </p>
              </div>
              <div
                className="w-10 h-10 rounded-none flex items-center justify-center transition-transform group-hover:scale-105 overflow-hidden shadow-none"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white font-bold text-sm">
                    {user?.displayName?.charAt(0) || "O"}
                  </div>
                )}
              </div>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-64 p-1.5 rounded-none mt-2"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                boxShadow: "8px 8px 0px var(--border-default)",
              }}
            >
              <div className="px-3 py-3 mb-1" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>{user?.displayName || "Cuenta Empresa"}</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{user?.email || "operaciones@obrapro.cl"}</p>
              </div>
              <div className="flex flex-col gap-0.5">
                <Link
                  href="/dashboard/perfil"
                  className="w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-medium rounded-xl transition-colors hover:bg-[var(--bg-elevated)]"
                  style={{ color: "var(--text-primary)" }}
                >
                  <div className="flex items-center gap-2.5">
                    <Settings size={15} style={{ color: "var(--text-muted)" }} />
                    Ajustes de cuenta
                  </div>
                </Link>
                <Link
                  href="/dashboard/empresa"
                  className="w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-medium rounded-xl transition-colors hover:bg-[var(--bg-elevated)]"
                  style={{ color: "var(--text-primary)" }}
                >
                  <div className="flex items-center gap-2.5">
                    <Briefcase size={15} style={{ color: "var(--text-muted)" }} />
                    Mi Organización
                  </div>
                </Link>
                <div className="h-px my-1 mx-2" style={{ background: "var(--border-subtle)" }} />
                <button
                  onClick={signOut}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold rounded-xl transition-colors hover:bg-red-500/10 text-red-500 group"
                >
                  <div className="flex items-center gap-2.5">
                    <LogOut size={15} className="text-red-500/70 group-hover:text-red-500 transition-colors" />
                    Cerrar Sesión
                  </div>
                </button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </header>

      {/* Command Palette Modal (Framer Motion) */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
          >
            <div
              className="absolute inset-0 backdrop-blur-md"
              style={{ background: "rgba(0,0,0,0.3)" }}
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full max-w-2xl rounded-2xl overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: "none",
                boxShadow: "0 0 0 1px rgba(128, 128, 128, 0.1), 0 32px 64px rgba(0, 0, 0, 0.2)",
              }}
            >
              <div
                className="flex items-center gap-3 px-5 py-4"
                style={{ borderBottom: "1px solid var(--border-default)" }}
              >
                <Search
                  size={18}
                  style={{ color: "var(--primary)" }}
                  className="flex-shrink-0"
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="¿Qué necesitas hacer hoy? Busca proyectos, APUs o personas..."
                  className="flex-1 bg-transparent text-[15px] font-medium outline-none placeholder-opacity-50"
                  style={{ color: "var(--text-primary)" }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="p-1 rounded-md hover:bg-[var(--bg-elevated)] transition-colors"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <X size={16} />
                  </button>
                )}
                <kbd
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery("");
                  }}
                  className="text-[10px] font-black px-2 py-1 rounded-[6px] cursor-pointer transition-colors hover:bg-[var(--border-subtle)]"
                  style={{
                    background: "var(--bg-elevated)",
                    color: "var(--text-muted)",
                    border: "1px solid var(--border-default)",
                  }}
                >
                  ESC
                </kbd>
              </div>

              <div className="max-h-[360px] overflow-y-auto p-2 scrollbar-thin">
                {results.length === 0 ? (
                  <div className="px-4 py-16 flex flex-col items-center justify-center">
                    <Search size={32} style={{ color: "var(--border-default)" }} className="mb-3" />
                    <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      No se encontraron resultados
                    </p>
                    <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                      Intenta con otra palabra clave.
                    </p>
                  </div>
                ) : (
                  groups.map((group) => {
                    let idxOffset = 0;
                    for (const g of groups) {
                      if (g === group) break;
                      idxOffset += results.filter((r) => r.group === g).length;
                    }
                    return (
                      <div key={group} className="mb-2 last:mb-0">
                        <p
                          className="px-4 pt-3 pb-1.5 text-[10px] font-black uppercase tracking-[0.2em]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {group}
                        </p>
                        {results
                          .filter((r) => r.group === group)
                          .map((item, localIdx) => {
                            const idx = idxOffset + localIdx;
                            const isActive = idx === activeIndex;
                            return (
                              <button
                                key={item.href}
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={() => navigate(item.href)}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left relative group/item"
                                style={{
                                  background: isActive
                                    ? "rgba(45,107,228,0.06)"
                                    : "transparent",
                                }}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="activeSearch"
                                    className="absolute inset-0 rounded-xl"
                                    style={{ background: "rgba(45,107,228,0.06)" }}
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                  />
                                )}
                                <div
                                  className="relative z-10 w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors shadow-sm"
                                  style={
                                    isActive
                                      ? {
                                          background: "var(--primary)",
                                          color: "#fff",
                                        }
                                      : {
                                          background: "var(--bg-elevated)",
                                          color: "var(--text-secondary)",
                                          border: "1px solid var(--border-default)",
                                        }
                                  }
                                >
                                  <item.icon size={16} />
                                </div>
                                <div className="relative z-10 flex-1 min-w-0 flex items-center justify-between pr-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p
                                        className="text-[14px] font-semibold truncate"
                                        style={{
                                          color: isActive
                                            ? "var(--primary)"
                                            : "var(--text-primary)",
                                        }}
                                      >
                                        {item.label}
                                      </p>
                                      {item.badge && (
                                        <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-blue-500/10 text-blue-600">
                                          {item.badge}
                                        </span>
                                      )}
                                    </div>
                                    {item.sublabel && (
                                      <p
                                        className="text-[11px] font-medium truncate mt-0.5"
                                        style={{ color: "var(--text-muted)" }}
                                      >
                                        {item.sublabel}
                                      </p>
                                    )}
                                  </div>
                                  <ChevronRight
                                    size={16}
                                    className={`transition-all ${isActive ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2'}`}
                                    style={{ color: "var(--primary)" }}
                                  />
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    );
                  })
                )}
              </div>

              <div
                className="px-5 py-3 flex items-center justify-between"
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  background: "var(--bg-elevated)",
                }}
              >
                <div className="flex items-center gap-4">
                  {[
                    ["↓↑", "Navegar"],
                    ["↵", "Seleccionar"],
                    ["esc", "Cerrar"],
                  ].map(([key, label]) => (
                    <span
                      key={key}
                      className="text-[10px] font-semibold flex items-center gap-1.5"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <kbd
                        className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold shadow-sm"
                        style={{
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-default)",
                        }}
                      >
                        {key}
                      </kbd>
                      {label}
                    </span>
                  ))}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--primary)" }}>
                  ObraPro OS
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </React.Fragment>
  );
}
