"use client";

import { ObraProLogo } from "@/components/ui/ObraProLogo";
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Bell,
  User,
  Search,
  Zap,
  Droplets,
  Gavel,
  Briefcase,
  X,
  FileText,
  CalendarDays,
  Users,
  HardHat,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Command,
  Menu,
  Palette,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { ROL_APLICACION_LABEL } from "@/lib/auth/rolesOrg";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import { useNotifications } from "@/contexts/NotificationContext";
import { useSubscription } from "@/hooks/useSubscription";
import { planConfig } from "@/types/billing";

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
    sublabel: "Gantt CPM y ruta crítica por proyecto",
    href: "/dashboard/proyectos",
    icon: CalendarDays,
    group: "Planificación",
  },
  {
    label: "Reportes y BI",
    sublabel: "Indicadores de proyectos, RRHH y finanzas",
    href: "/dashboard/reportes/dashboard",
    icon: Sparkles,
    group: "Inteligencia",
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
  const { getRole } = usePermissions();
  const { plan, loading: cargandoPlan } = useSubscription();
  const rolAplicacion = getRole();
  const { workspaceActivo } = useWorkspace();
  const router = useRouter();
  
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeSelectorOpen, setThemeSelectorOpen] = useState(false);
  const { notifications, unreadCount, markAllAsRead, markAsRead } = useNotifications();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>(
    STATIC_ITEMS.slice(0, 7),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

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
          (item.sublabel?.toLowerCase().includes(lower) ?? false),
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
                (p.sublabel?.toLowerCase().includes(lower) ?? false),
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
    [user],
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
    [router],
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
      <header className="flex w-full h-full bg-[var(--bg-base)] relative z-40">
        
        {/* Celda Hamburguesa: Solo móvil */}
        <div className="lg:hidden flex items-center border-r border-[var(--border-default)] px-3 shrink-0">
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-menu"))}
            className="w-10 h-10 flex items-center justify-center border border-[var(--border-default)] hover:bg-[var(--bg-elevated)] transition-colors text-[var(--text-primary)]"
            aria-label="Abrir menú"
          >
            <Menu size={18} />
          </button>
          <Link href="/dashboard" aria-label="ObraPro — Inicio" className="ml-2.5 text-[var(--text-primary)] flex items-center">
            <ObraProLogo variante="isotipo" alto={24} />
          </Link>
        </div>

        {/* Celda 1: Search */}
        <div className="flex-1 flex items-center px-3 md:px-6 border-r border-[var(--border-default)] min-w-[60px]">
          <button
            onClick={() => setSearchOpen(true)}
            className="w-full max-w-md flex items-center justify-center md:justify-between px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] transition-colors group"
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <Search size={16} className="group-hover:text-[var(--text-primary)] transition-colors shrink-0" />
              <span className="text-sm font-medium truncate hidden sm:inline">Buscar proyectos, herramientas...</span>
              <span className="text-sm font-medium truncate sm:hidden">Buscar...</span>
            </div>
            <kbd className="hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[var(--bg-base)] border border-[var(--border-subtle)] shrink-0">
              <Command size={10} /> K
            </kbd>
          </button>
        </div>

        {/* Celda 2: Organización. Desde xl: entre 1024 y 1279 px, con el logo
            de 270 px, la barra sumaba más que la ventana y se cortaba el usuario. */}
        <div className="hidden xl:flex min-w-[180px] max-w-[240px] border-r border-[var(--border-default)] px-6 py-3 flex-col justify-center">
          <span className="text-[9.5px] font-mono tracking-[0.2em] text-[var(--text-muted)] uppercase">
            Organización
          </span>
          <span className="text-xs font-mono font-bold tracking-widest text-[var(--text-primary)] uppercase mt-1 truncate">
            {workspaceActivo?.nombre ?? "—"}
          </span>
        </div>

        {/* Celda 3: Plan */}
        <div className="hidden md:flex w-[150px] xl:w-[180px] shrink-0 border-r border-[var(--border-default)] px-6 py-3 flex-col justify-center">
          <span className="text-[9.5px] font-mono tracking-[0.2em] text-[var(--text-muted)] uppercase">
            Suscripción
          </span>
          {/* Plan real de la organización (/api/billing/status). Antes decía
              "PRO · Activa" a fuego para todos, también al plan gratuito. */}
          <div className="flex items-center gap-2 mt-1 min-w-0">
            <span className="px-1.5 py-0.5 border border-[var(--status-info)] text-[var(--status-info)] text-[9.5px] font-bold tracking-widest uppercase bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] shrink-0">
              {cargandoPlan ? "…" : planConfig(plan).nombre}
            </span>
            {!cargandoPlan && plan === "free" && (
              <Link
                href="/dashboard/billing"
                className="text-xs font-mono font-bold tracking-widest text-[var(--primary)] uppercase truncate hover:underline"
              >
                Mejorar
              </Link>
            )}
          </div>
        </div>

        {/* Celda 4: Selector de Tema */}
        <div className="w-[60px] md:w-[72px] border-r border-[var(--border-default)] flex items-center justify-center relative shrink-0">
          <button
            onClick={() => setThemeSelectorOpen(true)}
            className="w-10 h-10 flex items-center justify-center border border-[var(--border-default)] hover:bg-[var(--bg-elevated)] transition-colors text-[var(--text-primary)] rounded-full"
            aria-label="Seleccionar tema"
          >
            <Palette size={16} />
          </button>
        </div>

        {/* Celda 5: Notificaciones */}
        <div className="w-[60px] md:w-[72px] border-r border-[var(--border-default)] flex items-center justify-center hover:bg-[var(--bg-surface)] cursor-pointer transition-colors relative shrink-0">
          <Popover>
            <PopoverTrigger className="w-full h-full flex items-center justify-center outline-none bg-transparent border-none cursor-pointer">
              <Bell size={20} className="text-[var(--text-primary)]" />
              {unreadCount > 0 && (
                <span className="absolute top-1/2 right-1/2 translate-x-2 -translate-y-3 w-4 h-4 bg-[var(--primary)] text-[var(--bg-surface)] text-[9.5px] font-bold flex items-center justify-center rounded-full">
                  {unreadCount}
                </span>
              )}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-[min(340px,calc(100vw-16px))] p-0 rounded-none overflow-hidden"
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
                {unreadCount > 0 && (
                  <button
                    onClick={() => markAllAsRead()}
                    className="text-[11px] font-semibold flex items-center gap-1.5 transition-opacity hover:opacity-80 text-[var(--primary)]"
                  >
                    <CheckCircle2 size={12} />
                    Marcar todo
                  </button>
                )}
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-8 flex flex-col items-center justify-center text-center">
                    <p
                      className="text-[11px] mt-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      No tienes notificaciones pendientes.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={`flex flex-col px-5 py-4 border-b border-[var(--border-subtle)] cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors ${!notif.read ? 'bg-[var(--primary-muted)]/20' : ''}`}
                        onClick={() => markAsRead(notif.id)}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-[13px] font-bold ${!notif.read ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}>
                            {notif.title}
                          </span>
                          {!notif.read && <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />}
                        </div>
                        <p className="text-[11px] mt-1 text-[var(--text-secondary)] leading-relaxed">
                          {notif.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Celda 6: Perfil de Usuario */}
        <div className="w-[60px] md:w-auto md:min-w-[180px] lg:min-w-[200px] flex items-center justify-center px-0 md:px-6 hover:bg-[var(--bg-surface)] cursor-pointer transition-colors shrink-0">
          <Popover>
            <PopoverTrigger className="w-full h-full flex items-center justify-center md:justify-start gap-3 md:gap-4 outline-none bg-transparent border-none cursor-pointer">
              <div className="w-9 h-9 md:w-10 md:h-10 border border-[var(--border-default)] flex items-center justify-center overflow-hidden bg-[var(--bg-surface)] shrink-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={18} className="text-[var(--text-primary)]" />
                )}
              </div>
              <div className="hidden md:flex flex-col items-start min-w-0">
                <span className="text-xs font-mono font-bold tracking-widest text-[var(--text-primary)] uppercase truncate max-w-[100px] lg:max-w-[130px]">
                  {user?.displayName || user?.email?.split("@")[0] || "Mi cuenta"}
                </span>
                <span className="text-[9.5px] font-mono tracking-[0.2em] text-[var(--text-muted)] uppercase mt-0.5 truncate max-w-[100px] lg:max-w-[130px]">
                  {rolAplicacion ? ROL_APLICACION_LABEL[rolAplicacion as keyof typeof ROL_APLICACION_LABEL] ?? "Miembro" : "Miembro"}
                </span>
              </div>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-64 p-0 rounded-none mt-2"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                boxShadow: "8px 8px 0px var(--border-default)",
              }}
            >
              <div className="px-4 py-4 border-b border-[var(--border-subtle)]">
                <p
                  className="text-xs font-mono font-bold tracking-widest uppercase"
                  style={{ color: "var(--text-primary)" }}
                >
                  {user?.displayName || user?.email?.split("@")[0] || "Mi cuenta"}
                </p>
                <p className="text-[10px] font-mono mt-1 text-[var(--text-muted)]">
                  {user?.email || "Sesión de invitado"}
                </p>
              </div>
              <div className="flex flex-col">
                <Link
                  href="/dashboard/perfil"
                  className="w-full flex items-center px-4 py-3 text-xs font-mono tracking-widest hover:bg-[var(--bg-elevated)] uppercase"
                  style={{ color: "var(--text-primary)" }}
                >
                  Ajustes de cuenta
                </Link>
                <div className="border-t border-[var(--border-subtle)]" />
                <button
                  onClick={signOut}
                  className="w-full flex items-center justify-start text-left px-4 py-3 text-xs font-mono tracking-widest hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] uppercase"
                >
                  Cerrar Sesión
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
              style={{ background: "color-mix(in srgb, var(--ink) 30%, transparent)" }}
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
              className="relative w-full max-w-2xl rounded-none overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: "none",
                boxShadow:
                  "0 0 0 1px rgba(128, 128, 128, 0.1), 0 32px 64px rgba(0, 0, 0, 0.2)",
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
                  className="text-[10px] font-black px-2 py-1 rounded-none cursor-pointer transition-colors hover:bg-[var(--border-subtle)]"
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
                    <Search
                      size={32}
                      style={{ color: "var(--border-default)" }}
                      className="mb-3"
                    />
                    <p
                      className="text-sm font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      No se encontraron resultados
                    </p>
                    <p
                      className="text-xs mt-1"
                      style={{ color: "var(--text-muted)" }}
                    >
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
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-none transition-all text-left relative group/item"
                                style={{
                                  background: isActive
                                    ? "rgba(45,107,228,0.06)"
                                    : "transparent",
                                }}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="activeSearch"
                                    className="absolute inset-0 rounded-none"
                                    style={{
                                      background: "rgba(45,107,228,0.06)",
                                    }}
                                    transition={{
                                      type: "spring",
                                      bounce: 0.2,
                                      duration: 0.6,
                                    }}
                                  />
                                )}
                                <div
                                  className="relative z-10 w-9 h-9 rounded-none flex items-center justify-center flex-shrink-0 transition-colors shadow-none"
                                  style={
                                    isActive
                                      ? {
                                          background: "var(--primary)",
                                          color: "#fff",
                                        }
                                      : {
                                          background: "var(--bg-elevated)",
                                          color: "var(--text-secondary)",
                                          border:
                                            "1px solid var(--border-default)",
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
                                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-widest bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)]">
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
                                    className={`transition-all ${isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"}`}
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
                        className="px-1.5 py-0.5 rounded-none text-[10px] font-bold shadow-none"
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
                <span
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: "var(--primary)" }}
                >
                  ObraPro OS
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ThemeSelector isOpen={themeSelectorOpen} onClose={() => setThemeSelectorOpen(false)} />
    </React.Fragment>
  );
}

