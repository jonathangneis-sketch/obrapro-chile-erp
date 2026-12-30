"use client";

/**
 * Barra superior del panel + buscador (⌘K) + panel de avisos.
 *
 * Una sola pieza de cada cosa: el buscador es este (el del menú lateral se
 * retiró), el perfil/tema/cierre de sesión están en `MenuUsuario` (pie del
 * menú) y no hay hamburguesa (el cajón se abre desde la barra inferior móvil).
 * Los resultados salen de `config/navegacion.ts`, filtrados por rol, con el
 * mismo candado de plan que el menú.
 *
 * Bajo `lg` la barra muestra solo el logo y la organización: buscar y avisos
 * son botones de la barra inferior, que llegan acá por eventos de ventana.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Command,
  Lock,
  Search,
  X,
} from "lucide-react";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { formatFechaHoraChile } from "@/lib/formato";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { planConfig } from "@/types/billing";
import {
  ATAJOS_BUSQUEDA,
  ENLACES_USUARIO,
  HREF_PLANES,
  TODOS_LOS_ITEMS,
  bloqueadoPorPlan,
  destinoDe,
  puedeVer,
} from "@/config/navegacion";
import {
  EVENTO_ABRIR_AVISOS,
  EVENTO_ABRIR_BUSQUEDA,
} from "@/components/kernel/eventosShell";

const projectRepo = projectApplicationService;

/** Espera tras la última tecla antes de consultar proyectos. */
const ESPERA_BUSQUEDA_MS = 250;

interface Resultado {
  id: string;
  label: string;
  sublabel?: string;
  href: string;
  icon: React.ElementType;
  group: string;
  bloqueado?: boolean;
}

/** Minúsculas y sin tildes, para que "licitacion" encuentre "Licitaciones". */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function CommandCenter() {
  const { user, sesion } = useAuth();
  const { canAccess } = usePermissions();
  const { plan, loading: cargandoPlan } = usePlanCompartido();
  const { workspaceActivo } = useWorkspace();
  const {
    notifications,
    unreadCount,
    markAllAsRead,
    markAsRead,
    errorCarga,
    recargar,
  } = useNotifications();
  const router = useRouter();

  const [buscando, setBuscando] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [avisosAbiertos, setAvisosAbiertos] = useState(false);
  const [hallazgo, setHallazgo] = useState<{
    q: string;
    items: Resultado[];
  }>({ q: "", items: [] });

  const panelAvisosRef = useRef<HTMLDivElement>(null);
  const focoPrevioRef = useRef<HTMLElement | null>(null);
  const planResuelto = cargandoPlan ? undefined : plan;
  const puedeProyectos = canAccess("proyectos");

  // ── Apertura / cierre ────────────────────────────────────────────────────
  const abrirBusqueda = useCallback(() => {
    focoPrevioRef.current = document.activeElement as HTMLElement | null;
    setAvisosAbiertos(false);
    setConsulta("");
    setIndiceActivo(0);
    setBuscando(true);
  }, []);

  const cerrarBusqueda = useCallback(() => {
    setBuscando(false);
    setConsulta("");
    focoPrevioRef.current?.focus?.();
  }, []);

  const alternarAvisos = useCallback(() => {
    setBuscando(false);
    setAvisosAbiertos((v) => !v);
  }, []);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        abrirBusqueda();
      } else if (e.key === "Escape") {
        setBuscando(false);
        setConsulta("");
        setAvisosAbiertos(false);
      }
    };
    window.addEventListener("keydown", alTeclear);
    window.addEventListener(EVENTO_ABRIR_BUSQUEDA, abrirBusqueda);
    window.addEventListener(EVENTO_ABRIR_AVISOS, alternarAvisos);
    return () => {
      window.removeEventListener("keydown", alTeclear);
      window.removeEventListener(EVENTO_ABRIR_BUSQUEDA, abrirBusqueda);
      window.removeEventListener(EVENTO_ABRIR_AVISOS, alternarAvisos);
    };
  }, [abrirBusqueda, alternarAvisos]);

  useEffect(() => {
    if (avisosAbiertos) panelAvisosRef.current?.focus();
  }, [avisosAbiertos]);

  // ── Resultados ───────────────────────────────────────────────────────────
  // Destinos fijos: los 11 ítems del menú y los atajos, solo los que el rol
  // puede ver. Los que el plan no incluye llevan a /dashboard/billing.
  const estaticos = useMemo<Resultado[]>(() => {
    const modulos: Resultado[] = TODOS_LOS_ITEMS.filter((i) =>
      puedeVer(i, canAccess),
    ).map((i) => {
      const bloqueado = bloqueadoPorPlan(i, planResuelto);
      return {
        id: i.id,
        label: i.nombre,
        sublabel: i.descripcion,
        href: destinoDe(i, bloqueado),
        icon: i.icon,
        group: "Módulos",
        bloqueado,
      };
    });
    const atajos: Resultado[] = ATAJOS_BUSQUEDA.filter((a) =>
      puedeVer(a, canAccess),
    ).map((a) => {
      const bloqueado = bloqueadoPorPlan(a, planResuelto);
      return {
        id: a.id,
        label: a.nombre,
        sublabel: a.descripcion,
        href: destinoDe(a, bloqueado),
        icon: a.icon,
        group: a.grupo,
        bloqueado,
      };
    });
    const cuenta: Resultado[] = ENLACES_USUARIO.filter((e) =>
      puedeVer(e, canAccess),
    ).map((e) => ({
      id: e.id,
      label: e.nombre,
      sublabel: "Cuenta y empresa",
      href: e.href,
      icon: e.icon,
      group: "Cuenta",
    }));
    return [...modulos, ...atajos, ...cuenta];
  }, [canAccess, planResuelto]);

  const q = normalizar(consulta.trim());

  // Proyectos: se consultan con espera de 250 ms (antes, una consulta por tecla).
  useEffect(() => {
    const organizationId = sesion?.organizationId; // las reglas exigen acotar por organización
    if (!buscando || !q || !user || !puedeProyectos || !organizationId) return;
    let vigente = true;
    const temporizador = setTimeout(async () => {
      try {
        const proyectos = await projectRepo.searchByUserId(user.uid, 10, organizationId);
        if (!vigente) return;
        setHallazgo({
          q,
          items: proyectos
            .map((p) => ({
              id: `proyecto-${p.id}`,
              label: p.nombre ?? "Proyecto",
              sublabel: (p.tipo as string | undefined) ?? "Proyecto",
              href: `/dashboard/proyectos/${p.id}`,
              icon: Briefcase,
              group: "Tus proyectos",
            }))
            .filter((r) => normalizar(`${r.label} ${r.sublabel}`).includes(q)),
        });
      } catch {
        if (vigente) setHallazgo({ q, items: [] });
      }
    }, ESPERA_BUSQUEDA_MS);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [buscando, q, user, sesion?.organizationId, puedeProyectos]);

  // Los grupos van contiguos: el orden de la lista es el orden en pantalla.
  const resultados = useMemo<Resultado[]>(() => {
    const coinciden = q
      ? estaticos.filter((r) =>
          normalizar(`${r.label} ${r.sublabel ?? ""}`).includes(q),
        )
      : estaticos;
    return [...coinciden, ...(q && hallazgo.q === q ? hallazgo.items : [])];
  }, [estaticos, q, hallazgo]);

  const indice = Math.min(indiceActivo, Math.max(resultados.length - 1, 0));
  const grupos = [...new Set(resultados.map((r) => r.group))];

  const irA = useCallback(
    (href: string) => {
      router.push(href);
      setBuscando(false);
      setConsulta("");
    },
    [router],
  );

  const alTeclearEnBuscador = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndiceActivo(Math.min(indice + 1, resultados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndiceActivo(Math.max(indice - 1, 0));
    } else if (e.key === "Enter" && resultados[indice]) {
      irA(resultados[indice].href);
    } else if (e.key === "Escape") {
      cerrarBusqueda();
    }
  };

  const nombreOrganizacion = workspaceActivo?.nombre ?? "—";

  return (
    <React.Fragment>
      <header className="vidrio vidrio-filo relative z-40 flex h-full w-full items-center gap-3 border-b px-4 md:px-6" style={{ borderRadius: 0 }}>
        {/* Bajo lg: solo el logo (el menú se abre desde la barra inferior). */}
        <Link
          href="/dashboard"
          aria-label="ObraPro — Inicio"
          className="shrink-0 text-[var(--text-primary)] lg:hidden"
        >
          <ObraProLogo variante="logotipo" alto={22} />
        </Link>

        {/* Desde lg: el buscador. */}
        <button
          type="button"
          onClick={abrirBusqueda}
          data-recorrido="buscador"
          className="group hidden h-9 w-full max-w-md flex-1 items-center justify-between gap-3 border border-transparent bg-[var(--bg-subtle)] px-3 text-[var(--text-muted)] transition-colors hover:border-[var(--border-default)] lg:flex"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search size={16} strokeWidth={1.5} className="shrink-0" />
            <span className="truncate text-[13px]">
              Buscar módulos y proyectos…
            </span>
          </span>
          <kbd className="flex shrink-0 items-center gap-1 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
            <Command size={10} /> K
          </kbd>
        </button>

        <div className="ml-auto flex min-w-0 items-center gap-5">
          {/* Organización */}
          <div className="flex min-w-0 flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Organización
            </span>
            <span className="max-w-[10rem] truncate text-[13px] font-semibold text-[var(--text-primary)] md:max-w-[14rem]">
              {nombreOrganizacion}
            </span>
          </div>

          {/* Plan: texto gris, sin caja de color */}
          <div className="hidden min-w-0 flex-col border-l border-[var(--border-subtle)] pl-5 md:flex">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Plan
            </span>
            <span className="flex items-baseline gap-2 text-[13px]">
              <span className="font-semibold text-[var(--text-secondary)]">
                {cargandoPlan ? "…" : planConfig(plan).nombre}
              </span>
              {!cargandoPlan && plan === "free" && (
                <Link
                  href={HREF_PLANES}
                  className="inline-flex min-h-6 items-center text-[12px] text-[var(--text-primary)] underline underline-offset-2 hover:no-underline"
                >
                  Mejorar
                </Link>
              )}
            </span>
          </div>

          {/* Avisos (bajo lg están en la barra inferior) */}
          <button
            type="button"
            onClick={alternarAvisos}
            data-recorrido="avisos"
            aria-label={
              unreadCount > 0 ? `Avisos, ${unreadCount} sin leer` : "Avisos"
            }
            aria-expanded={avisosAbiertos}
            className="relative hidden h-10 w-10 shrink-0 items-center justify-center border-l border-[var(--border-subtle)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:flex"
          >
            <Bell size={18} strokeWidth={1.5} />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center bg-[var(--text-primary)] px-1 text-[10px] font-semibold leading-none text-[var(--text-inverse)]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {/* Alternador circular de tema (Claro / Oscuro) */}
          <div className="flex items-center border-l border-[var(--border-subtle)] pl-3 shrink-0">
            <ThemeToggle size="sm" />
          </div>
        </div>
      </header>

      {/* ── Panel de avisos ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {avisosAbiertos && (
          <>
            <div
              aria-hidden
              className="fixed inset-0 z-[90]"
              onClick={() => setAvisosAbiertos(false)}
            />
            <motion.div
              ref={panelAvisosRef}
              tabIndex={-1}
              role="dialog"
              aria-label="Avisos"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="vidrio vidrio-denso fixed right-0 top-[var(--shell-header-h)] lg:right-4 lg:top-[calc(var(--shell-header-h)+8px)] z-[95] flex max-h-[calc(100dvh-var(--shell-header-h)-var(--bottom-nav-h)-env(safe-area-inset-bottom))] w-full flex-col overflow-hidden border border-[var(--border-default)] outline-none md:right-4 md:w-[360px] lg:max-h-[min(70dvh,520px)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Avisos
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllAsRead()}
                    className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                  >
                    <CheckCircle2 size={12} />
                    Marcar todo como leído
                  </button>
                )}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {errorCarga && (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3 text-[12px] text-[var(--text-secondary)]"
                  >
                    <span>No pudimos cargar tus avisos.</span>
                    <button
                      type="button"
                      onClick={() => void recargar()}
                      className="font-medium text-[var(--text-primary)] underline underline-offset-2"
                    >
                      Reintentar
                    </button>
                  </div>
                )}
                {notifications.length === 0 ? (
                  errorCarga ? null : (
                    <p className="px-5 py-10 text-center text-[12px] text-[var(--text-secondary)]">
                      No tienes avisos pendientes.
                    </p>
                  )
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markAsRead(n.id);
                        if (n.link) {
                          setAvisosAbiertos(false);
                          router.push(n.link);
                        }
                      }}
                      className={`flex w-full flex-col border-b border-[var(--border-subtle)] px-5 py-4 text-left transition-colors hover:bg-[var(--bg-subtle)] ${
                        n.read ? "" : "bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[13px] ${
                            n.read
                              ? "font-medium text-[var(--text-secondary)]"
                              : "font-semibold text-[var(--text-primary)]"
                          }`}
                        >
                          {n.title}
                        </span>
                        {!n.read && (
                          <span
                            aria-label="Sin leer"
                            className="h-2 w-2 shrink-0 bg-[var(--text-primary)]"
                          />
                        )}
                      </span>
                      <span className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                        {n.message}
                      </span>
                      {formatFechaHoraChile(n.createdAt, "") && (
                        <time
                          dateTime={n.createdAt.toISOString()}
                          className="mt-1 text-[11px] text-[var(--text-tertiary,var(--text-secondary))]"
                        >
                          {formatFechaHoraChile(n.createdAt, "")}
                        </time>
                      )}
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Buscador (paleta de comandos) ───────────────────────────────── */}
      <AnimatePresence>
        {buscando && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]"
          >
            <div
              aria-hidden
              className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_40%,transparent)]"
              onClick={cerrarBusqueda}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Buscar"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="vidrio vidrio-denso relative w-full max-w-2xl overflow-hidden border border-[var(--border-default)] shadow-modal"
            >
              <div className="flex items-center gap-3 border-b border-[var(--border-default)] px-4 py-3">
                <Search
                  size={18}
                  strokeWidth={1.5}
                  className="shrink-0 text-[var(--text-muted)]"
                />
                <input
                  autoFocus
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="lista-resultados"
                  aria-activedescendant={
                    resultados[indice] ? `resultado-${indice}` : undefined
                  }
                  aria-label="Buscar módulos y proyectos"
                  value={consulta}
                  onChange={(e) => {
                    setConsulta(e.target.value);
                    setIndiceActivo(0);
                  }}
                  onKeyDown={alTeclearEnBuscador}
                  placeholder="Buscar módulos y proyectos…"
                  className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-[var(--text-primary)] outline-none foco-visible placeholder:text-[var(--text-muted)]"
                />
                {consulta && (
                  <button
                    type="button"
                    onClick={() => {
                      setConsulta("");
                      setIndiceActivo(0);
                    }}
                    aria-label="Borrar búsqueda"
                    className="flex h-9 w-9 items-center justify-center text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    <X size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={cerrarBusqueda}
                  className="hidden h-8 items-center border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 font-mono text-[10px] font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] sm:flex"
                >
                  ESC
                </button>
                <button
                  type="button"
                  onClick={cerrarBusqueda}
                  aria-label="Cerrar buscador"
                  className="flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] sm:hidden"
                >
                  <X size={18} />
                </button>
              </div>

              <div
                id="lista-resultados"
                role="listbox"
                aria-label="Resultados"
                className="max-h-[min(360px,60dvh)] overflow-y-auto p-2"
              >
                {resultados.length === 0 ? (
                  <div className="flex flex-col items-center px-4 py-14">
                    <Search
                      size={28}
                      strokeWidth={1.5}
                      className="mb-3 text-[var(--border-default)]"
                    />
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      No se encontraron resultados
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Intenta con otra palabra clave.
                    </p>
                  </div>
                ) : (
                  grupos.map((grupo) => (
                    <div key={grupo} className="mb-2 last:mb-0">
                      <p className="px-3 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        {grupo}
                      </p>
                      {resultados.map((r, i) => {
                        if (r.group !== grupo) return null;
                        const activo = i === indice;
                        const Icono = r.icon;
                        return (
                          <button
                            key={r.id}
                            id={`resultado-${i}`}
                            type="button"
                            role="option"
                            aria-selected={activo}
                            onMouseEnter={() => setIndiceActivo(i)}
                            onClick={() => irA(r.href)}
                            className={`relative flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
                              activo ? "bg-[var(--bg-subtle)]" : ""
                            }`}
                          >
                            {activo && (
                              <span
                                aria-hidden
                                className="absolute inset-y-0 left-0 w-[2px] bg-[var(--primary)]"
                              />
                            )}
                            <Icono
                              size={18}
                              strokeWidth={1.5}
                              className={`shrink-0 ${
                                activo
                                  ? "text-[var(--text-primary)]"
                                  : "text-[var(--text-muted)]"
                              }`}
                            />
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block truncate text-[14px] ${
                                  r.bloqueado
                                    ? "text-[var(--text-muted)]"
                                    : "font-medium text-[var(--text-primary)]"
                                }`}
                              >
                                {r.label}
                              </span>
                              {(r.sublabel || r.bloqueado) && (
                                <span className="mt-0.5 block truncate text-[11px] text-[var(--text-muted)]">
                                  {r.bloqueado
                                    ? "No incluido en tu plan"
                                    : r.sublabel}
                                </span>
                              )}
                            </span>
                            {r.bloqueado ? (
                              <Lock
                                size={12}
                                strokeWidth={1.5}
                                aria-hidden
                                className="shrink-0 text-[var(--text-muted)]"
                              />
                            ) : (
                              <ChevronRight
                                size={16}
                                aria-hidden
                                className={`shrink-0 text-[var(--text-muted)] transition-opacity ${
                                  activo ? "opacity-100" : "opacity-0"
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              <div className="hidden items-center gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3 sm:flex">
                {[
                  ["↓↑", "Navegar"],
                  ["↵", "Seleccionar"],
                  ["esc", "Cerrar"],
                ].map(([tecla, etiqueta]) => (
                  <span
                    key={tecla}
                    className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]"
                  >
                    <kbd className="border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                      {tecla}
                    </kbd>
                    {etiqueta}
                  </span>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </React.Fragment>
  );
}
