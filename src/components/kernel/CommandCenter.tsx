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
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import ProfileSettingsModal from "./ProfileSettingsModal";
import ThemeToggle from "@/components/ui/ThemeToggle";

const projectRepo = new ProjectRepository();

interface SearchItem {
  label: string;
  sublabel?: string;
  href: string;
  icon: React.ElementType;
  group: string;
}

// NOTA (auditoría de rutas 03-07-2026): se eliminaron 9 entradas que apuntaban a
// /dashboard/herramientas/* y /dashboard/control-obra/* — rutas borradas en el commit
// de reorganización 347ca48 (25-06-2026) y nunca actualizadas aquí. Esas herramientas
// ahora viven bajo /dashboard/proyectos/{id}/... y este buscador global no tiene noción
// de "proyecto activo", así que no hay un destino válido al que redirigirlas sin
// inducir a error; se retiran en vez de dejar 404s. "Academia" y "Crear Orden de Compra"
// se corrigieron a sus rutas reales.
const STATIC_ITEMS: SearchItem[] = [
  {
    label: "Crear Orden de Compra",
    sublabel: "Aprovisionamiento",
    href: "/dashboard/abastecimiento/ordenes-compra",
    icon: Zap,
    group: "Acciones Rapidas",
  },
  {
    label: "Subir Factura",
    sublabel: "Cuentas por Pagar (CXP)",
    href: "/dashboard/finanzas/cxp",
    icon: FileText,
    group: "Acciones Rapidas",
  },
  {
    label: "Registrar Asistencia",
    sublabel: "Capital Humano RRHH",
    href: "/dashboard/rrhh/asistencia",
    icon: Users,
    group: "Acciones Rapidas",
  },
  {
    label: "Catalogo de Recursos",
    sublabel: "Materiales, MO, equipos, subcontratos",
    href: "/dashboard/catalogo",
    icon: Droplets,
    group: "Planillas",
  },
  {
    label: "APU Catalogo",
    sublabel: "Analisis de precios unitarios",
    href: "/dashboard/apus",
    icon: HardHat,
    group: "Planillas",
  },
  {
    label: "Programacion de Obra",
    sublabel: "Gantt CPM - ruta critica",
    href: "/dashboard/programacion",
    icon: CalendarDays,
    group: "Planillas",
  },
  {
    label: "IA ObraPro Copiloto",
    sublabel: "Analisis normativo inteligente",
    href: "/dashboard/ia/chat",
    icon: Cpu,
    group: "IA ObraPro",
  },
  {
    label: "Trabajadores",
    sublabel: "Capital Humano RRHH",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    group: "Capital Humano",
  },
  {
    label: "Liquidaciones",
    sublabel: "AFP / Salud / Cesantia",
    href: "/dashboard/rrhh/liquidaciones",
    icon: Users,
    group: "Capital Humano",
  },
  {
    label: "Normativas",
    sublabel: "RIC / OGUC / RIDDA",
    href: "/dashboard/normativas",
    icon: ShieldCheck,
    group: "Paginas",
  },
  {
    label: "Licitaciones",
    sublabel: "Mercado Publico",
    href: "/dashboard/licitacion",
    icon: Gavel,
    group: "Paginas",
  },
  {
    label: "CRM",
    sublabel: "Clientes y contratos",
    href: "/dashboard/crm",
    icon: Briefcase,
    group: "Paginas",
  },
  {
    label: "Academia",
    sublabel: "Malla curricular",
    href: "/dashboard/academia",
    icon: GraduationCap,
    group: "Paginas",
  },
  {
    label: "Proyectos",
    sublabel: "Gestion de proyectos",
    href: "/dashboard/proyectos",
    icon: Briefcase,
    group: "Paginas",
  },
];

export default function CommandCenter() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [time, setTime] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>(
    STATIC_ITEMS.slice(0, 6),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("es-CL", { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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
      setResults(STATIC_ITEMS.slice(0, 6));
    }
  }, [searchOpen]);

  const doSearch = useCallback(
    async (q: string) => {
      const lower = q.toLowerCase().trim();
      if (!lower) {
        setResults(STATIC_ITEMS.slice(0, 6));
        return;
      }
      const filtered = STATIC_ITEMS.filter(
        (item) =>
          item.label.toLowerCase().includes(lower) ||
          (item.sublabel?.toLowerCase().includes(lower) ?? false),
      );
      if (user) {
        try {
          const projects = await projectRepo.searchByUserId(user.uid, 20);
          const projectItems: SearchItem[] = projects
            .map((p) => ({
              label: p.nombre ?? "Proyecto",
              sublabel: (p.tipo as string | undefined) ?? "Proyecto",
              href: "/dashboard/proyectos/" + p.id,
              icon: Briefcase,
              group: "Proyectos",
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
      <header
        className="h-20 flex items-center justify-between px-6 lg:px-10 relative z-40 transition-colors duration-300 flex-shrink-0"
        style={{
          background: "transparent",
          borderBottom: "1px solid transparent",
        }}
      >
        <button
          onClick={() => setSearchOpen(true)}
          className="flex-1 max-w-md flex items-center gap-3 px-4 py-2.5 rounded-xl text-left transition-colors"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.borderColor =
              "var(--border-strong, var(--border-default))")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.borderColor = "var(--border-default)")
          }
        >
          <Search
            size={15}
            style={{ color: "var(--text-muted)" }}
            className="flex-shrink-0"
          />
          <span
            className="text-sm flex-1"
            style={{ color: "var(--text-muted)" }}
          >
            Escribe Crear OC, Pagar o busca proyectos...
          </span>
          <span className="hidden sm:flex items-center gap-0.5">
            <kbd
              className="px-1.5 py-0.5 rounded text-[9px] font-black"
              style={{
                background: "var(--bg-surface)",
                color: "var(--text-muted)",
                border: "1px solid var(--border-default)",
              }}
            >
              Cmd+K
            </kbd>
          </span>
        </button>

        <div className="flex items-center gap-2 lg:gap-5 ml-4">
          <div
            className="hidden xl:flex items-center gap-2 px-4 py-2 rounded-xl"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
            }}
          >
            <Clock size={14} style={{ color: "var(--text-muted)" }} />
            <span
              className="text-sm font-black tracking-widest tabular-nums"
              style={{ color: "var(--text-primary)" }}
            >
              {time}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <ThemeToggle />

            <Popover>
              <PopoverTrigger
                className="p-2.5 rounded-xl transition-all relative outline-none bg-transparent border-none cursor-pointer"
                style={{ color: "var(--text-muted)" }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = "var(--primary)";
                  e.currentTarget.style.background = "var(--bg-elevated)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = "var(--text-muted)";
                  e.currentTarget.style.background = "transparent";
                }}
              >
                <Bell size={18} />
                {hasUnread && (
                  <span
                    className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full"
                    style={{ background: "#ef4444" }}
                  />
                )}
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 p-0 rounded-xl shadow-xl overflow-hidden"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div
                  className="flex items-center justify-between px-4 py-3"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <span
                    className="text-sm font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Notificaciones
                  </span>
                  {hasUnread && (
                    <button
                      onClick={() => setHasUnread(false)}
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--primary)" }}
                    >
                      Marcar leidas
                    </button>
                  )}
                </div>
                <div className="max-h-[300px] overflow-y-auto p-2">
                  <div
                    className="p-3 rounded-lg mb-2"
                    style={{ background: "rgba(45,107,228,0.08)" }}
                  >
                    <p
                      className="text-xs font-bold"
                      style={{ color: "var(--primary)" }}
                    >
                      Bienvenido a ObraPro
                    </p>
                    <p
                      className="text-[11px] mt-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Configura tu perfil para empezar a operar en el sistema.
                    </p>
                  </div>
                  <div
                    className="p-3 rounded-lg transition-colors cursor-pointer"
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "var(--bg-elevated)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    <p
                      className="text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Nueva actualizacion
                    </p>
                    <p
                      className="text-[11px] mt-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Se han agregado las herramientas normativas.
                    </p>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger
                className="p-2.5 rounded-xl transition-all outline-none bg-transparent border-none cursor-pointer"
                style={{ color: "var(--text-muted)" }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = "var(--primary)";
                  e.currentTarget.style.background = "var(--bg-elevated)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = "var(--text-muted)";
                  e.currentTarget.style.background = "transparent";
                }}
              >
                <HelpCircle size={18} />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-56 p-2 rounded-xl shadow-xl"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div className="flex flex-col gap-1">
                  {[
                    { icon: BookOpen, label: "Centro de Ayuda" },
                    { icon: HelpCircle, label: "Soporte Tecnico" },
                  ].map(({ icon: Icon, label }) => (
                    <button
                      key={label}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left"
                      style={{ color: "var(--text-secondary)" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background =
                          "var(--bg-elevated)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <Icon size={16} style={{ color: "var(--text-muted)" }} />
                      {label}
                    </button>
                  ))}
                  <div
                    className="h-px my-1"
                    style={{ background: "var(--border-subtle)" }}
                  />
                  <button
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left"
                    style={{ color: "var(--text-secondary)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "var(--bg-elevated)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    <kbd
                      className="px-1.5 py-0.5 rounded text-[9px] font-black"
                      style={{
                        background: "var(--bg-elevated)",
                        color: "var(--text-muted)",
                      }}
                    >
                      Cmd+K
                    </kbd>
                    Atajos de teclado
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div
            className="h-8 w-px hidden sm:block"
            style={{ background: "var(--border-default)" }}
          />

          <Popover>
            <PopoverTrigger className="flex items-center gap-3 cursor-pointer group outline-none bg-transparent border-none p-0">
              <div className="text-right hidden md:block">
                <span
                  className="text-sm font-black tracking-tight block leading-none"
                  style={{ color: "var(--text-primary)" }}
                >
                  {user?.displayName?.split(" ")[0] || "Operador"}
                </span>
                <p
                  className="text-[10px] font-bold uppercase tracking-widest mt-0.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  {user?.email?.split("@")[0] ?? "Ing. Civil"}
                </p>
              </div>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center transition-colors overflow-hidden"
                style={{
                  background: "var(--bg-elevated)",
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
                  <User
                    size={18}
                    style={{ color: "var(--text-muted)" }}
                    className="transition-colors"
                  />
                )}
              </div>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-56 p-2 rounded-xl shadow-xl"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
              }}
            >
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setSettingsOpen(true)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors"
                  style={{ color: "var(--text-secondary)" }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "var(--bg-elevated)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  <Settings size={16} />
                  Configuracion
                </button>
                <div
                  className="h-px my-1"
                  style={{ background: "var(--border-subtle)" }}
                />
                <button
                  onClick={signOut}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-bold rounded-lg transition-colors"
                  style={{ color: "#ef4444" }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "rgba(239,68,68,0.08)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  <LogOut size={16} />
                  Cerrar Sesion
                </button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </header>

      <ProfileSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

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
          <div
            className="absolute inset-0 backdrop-blur-sm"
            style={{ background: "rgba(15,23,42,0.45)" }}
          />
          <div
            className="relative w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
            }}
          >
            <div
              className="flex items-center gap-3 px-4 py-3.5"
              style={{ borderBottom: "1px solid var(--border-default)" }}
            >
              <Search
                size={16}
                style={{ color: "var(--text-muted)" }}
                className="flex-shrink-0"
              />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Escribe Crear, Buscar o el nombre del proyecto..."
                className="flex-1 bg-transparent text-sm font-medium outline-none"
                style={{ color: "var(--text-primary)" }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={14} />
                </button>
              )}
              <kbd
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery("");
                }}
                className="text-[9px] font-black px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-muted)",
                  border: "1px solid var(--border-default)",
                }}
              >
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto py-2">
              {results.length === 0 ? (
                <p
                  className="px-4 py-8 text-center text-sm uppercase tracking-widest font-bold"
                  style={{ color: "var(--text-muted)" }}
                >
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
                      <p
                        className="px-4 pt-2 pb-1 text-[9px] font-black uppercase tracking-[0.3em]"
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
                              className="w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left"
                              style={{
                                background: isActive
                                  ? "rgba(45,107,228,0.08)"
                                  : "transparent",
                              }}
                            >
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border transition-colors"
                                style={
                                  isActive
                                    ? {
                                        background: "var(--primary)",
                                        color: "#fff",
                                        borderColor: "var(--primary)",
                                      }
                                    : {
                                        background: "var(--bg-elevated)",
                                        color: "var(--text-muted)",
                                        borderColor: "var(--border-default)",
                                      }
                                }
                              >
                                <item.icon size={14} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className="text-sm font-bold truncate"
                                  style={{
                                    color: isActive
                                      ? "var(--primary)"
                                      : "var(--text-secondary)",
                                  }}
                                >
                                  {item.label}
                                </p>
                                {item.sublabel && (
                                  <p
                                    className="text-[10px] uppercase tracking-widest truncate"
                                    style={{ color: "var(--text-muted)" }}
                                  >
                                    {item.sublabel}
                                  </p>
                                )}
                              </div>
                              {isActive && (
                                <ArrowRight
                                  size={14}
                                  style={{ color: "var(--primary)" }}
                                  className="flex-shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                    </div>
                  );
                })
              )}
            </div>

            <div
              className="px-4 py-2.5 flex items-center gap-4"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              {[
                ["nav", "navegar"],
                ["enter", "abrir"],
                ["esc", "cerrar"],
              ].map(([key, label]) => (
                <span
                  key={key}
                  className="text-[9px] font-bold uppercase tracking-widest flex items-center gap-1"
                  style={{ color: "var(--text-muted)" }}
                >
                  <kbd
                    className="px-1 py-0.5 rounded text-[9px]"
                    style={{ background: "var(--bg-elevated)" }}
                  >
                    {key}
                  </kbd>
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </React.Fragment>
  );
}
