"use client";

/**
 * Menú lateral del panel + barra inferior móvil.
 *
 * Toda la estructura sale de `config/navegacion.ts` (la misma lista que usa el
 * buscador). Reglas visuales: iconos sin fondo ni color, texto en grises, y la
 * única marca de color es la barra de 2 px del ítem activo. Lo que el rol no
 * puede ver se oculta; lo que el plan no incluye se muestra con un candado
 * discreto y lleva a /dashboard/billing.
 *
 * Bajo `lg` el menú es un cajón (Escape, scroll del fondo bloqueado y foco
 * atrapado). El CSS del colapso de 76 px vive en `shell.css`.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Lock,
  Menu,
  Search,
  X,
} from "lucide-react";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { cn } from "@/lib/utils";
import { sidebarConfig } from "@/config/sidebarConfig";
import {
  ITEM_CONFIGURACION,
  ITEMS_NAVEGACION,
  SECCIONES,
  VERSION_APP,
  bloqueadoPorPlan,
  destinoDe,
  esItemActivo,
  itemsDeSeccion,
  puedeVer,
  type ItemNavegacion,
} from "@/config/navegacion";
import { CARPETAS_FIJAS_PROYECTOS } from "@/lib/navegacion/volver";
import { usePermissions } from "@/hooks/usePermissions";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { useNotifications } from "@/contexts/NotificationContext";
import SidebarToggle from "@/components/kernel/SidebarToggle";
import MenuUsuario from "@/components/kernel/MenuUsuario";
import {
  CLASE_COLAPSADO,
  leerPreferenciaColapso,
  useMediaQuery,
  useMenuColapsado,
} from "@/components/kernel/sidebarColapso";
import {
  EVENTO_ABRIR_AVISOS,
  EVENTO_ABRIR_BUSQUEDA,
  EVENTO_ABRIR_MENU,
  emitirEventoShell,
} from "@/components/kernel/eventosShell";

// ── Ítem del menú ──────────────────────────────────────────────────────────

function ItemMenu({
  item,
  activo,
  bloqueado,
  colapsado,
  onNavegar,
}: {
  item: ItemNavegacion;
  activo: boolean;
  bloqueado: boolean;
  colapsado: boolean;
  onNavegar?: () => void;
}) {
  const Icono = item.icon;
  const titulo = bloqueado
    ? `${item.nombre} — no incluido en tu plan`
    : colapsado
      ? item.nombre
      : undefined;

  return (
    <Link
      href={destinoDe(item, bloqueado)}
      onClick={onNavegar}
      title={titulo}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "sb-fila group relative flex h-11 items-center gap-3 px-4 text-[13px] outline-none transition-colors lg:h-10",
        "focus-visible:bg-[var(--bg-subtle)] focus-visible:text-[var(--text-primary)]",
        activo
          ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
          : bloqueado
            ? "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
      )}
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
        className={cn(
          "shrink-0 transition-colors",
          activo
            ? "text-[var(--text-primary)]"
            : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
        )}
      />
      <span className="sidebar-label min-w-0 flex-1 truncate">
        {item.nombre}
      </span>
      {bloqueado && (
        <>
          <Lock
            size={12}
            strokeWidth={1.5}
            aria-hidden
            className="sidebar-label shrink-0 text-[var(--text-muted)]"
          />
          <span className="sr-only">(no incluido en tu plan)</span>
        </>
      )}
    </Link>
  );
}

// ── Cuerpo del menú ────────────────────────────────────────────────────────

function ContenidoMenu({ onNavegar }: { onNavegar?: () => void }) {
  const pathname = usePathname();
  const { canAccess } = usePermissions();
  const { plan, loading } = usePlanCompartido();
  const colapsado = useMenuColapsado();
  const planResuelto = loading ? undefined : plan;

  const visibles = useMemo(
    () =>
      ITEMS_NAVEGACION.filter(
        (i) => !sidebarConfig.hidden.includes(i.id) && puedeVer(i, canAccess),
      ),
    [canAccess],
  );
  const verConfiguracion =
    !sidebarConfig.hidden.includes(ITEM_CONFIGURACION.id) &&
    puedeVer(ITEM_CONFIGURACION, canAccess);

  const dibujar = (item: ItemNavegacion) => (
    <ItemMenu
      key={item.id}
      item={item}
      activo={esItemActivo(item, pathname)}
      bloqueado={bloqueadoPorPlan(item, planResuelto)}
      colapsado={colapsado}
      onNavegar={onNavegar}
    />
  );

  return (
    <>
      <nav
        aria-label="Menú principal"
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-2"
      >
        {visibles.filter((i) => i.seccion === null).map(dibujar)}

        {SECCIONES.map((seccion) => {
          const items = itemsDeSeccion(visibles, seccion.id);
          if (items.length === 0) return null;
          return (
            <div key={seccion.id} role="group" aria-label={seccion.nombre}>
              <p
                aria-hidden
                className="px-4 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]"
              >
                <span className="sidebar-label block">{seccion.nombre}</span>
                <span className="sb-linea-rotulo" />
              </p>
              {items.map(dibujar)}
            </div>
          );
        })}
      </nav>

      {/* Pie: Configuración + menú de usuario real */}
      <div className="shrink-0 border-t border-[var(--border-default)] py-1">
        {verConfiguracion && dibujar(ITEM_CONFIGURACION)}
        <MenuUsuario onNavegar={onNavegar} />
        <div className="sb-version px-4 pb-2 pt-1 font-mono text-[10px] text-[var(--text-muted)]">
          <span className="sidebar-label block">
            ObraPro Chile · v{VERSION_APP}
          </span>
        </div>
        <SidebarToggle className="sb-toggle-foot" />
      </div>
    </>
  );
}

// ── Barra inferior móvil ───────────────────────────────────────────────────

const CLASE_ACCESO_INFERIOR =
  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium outline-none transition-colors focus-visible:bg-[var(--bg-subtle)]";

function BarraInferior({
  onAbrirMenu,
  menuAbierto,
}: {
  onAbrirMenu: () => void;
  menuAbierto: boolean;
}) {
  const pathname = usePathname();
  const { canAccess, ready } = usePermissions();
  const { unreadCount } = useNotifications();

  const inicio = ITEMS_NAVEGACION.find((i) => i.id === "inicio");
  const proyectos = ITEMS_NAVEGACION.find((i) => i.id === "proyectos");

  const enlaces = [inicio, proyectos].filter(
    (i): i is ItemNavegacion =>
      !!i && (i.id === "inicio" || (ready && puedeVer(i, canAccess))),
  );

  const colorDe = (activo: boolean) =>
    activo
      ? "text-[var(--text-primary)]"
      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]";

  const marcaActivo = (
    <span
      aria-hidden
      className="absolute left-3 right-3 top-[-1px] h-[2px] bg-[var(--primary)]"
    />
  );

  const dibujarEnlace = (item: ItemNavegacion) => {
    const activo = esItemActivo(item, pathname);
    const Icono = item.icon;
    return (
      <Link
        key={item.id}
        href={item.href}
        aria-current={activo ? "page" : undefined}
        className={cn(CLASE_ACCESO_INFERIOR, colorDe(activo))}
      >
        {activo && marcaActivo}
        <Icono size={20} strokeWidth={activo ? 2 : 1.5} />
        <span className="truncate">{item.nombre}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Accesos principales"
      className="fixed inset-x-0 bottom-0 z-[60] flex items-stretch border-t border-[var(--border-default)] bg-[var(--bg-surface)] lg:hidden"
      style={{
        height: "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {inicio && dibujarEnlace(inicio)}
      {proyectos && enlaces.includes(proyectos) && dibujarEnlace(proyectos)}

      <button
        type="button"
        onClick={() => emitirEventoShell(EVENTO_ABRIR_BUSQUEDA)}
        className={cn(CLASE_ACCESO_INFERIOR, colorDe(false))}
      >
        <Search size={20} strokeWidth={1.5} />
        <span>Buscar</span>
      </button>

      <button
        type="button"
        onClick={() => emitirEventoShell(EVENTO_ABRIR_AVISOS)}
        className={cn(CLASE_ACCESO_INFERIOR, colorDe(false))}
      >
        <span className="relative">
          <Bell size={20} strokeWidth={1.5} />
          {unreadCount > 0 && (
            <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-[var(--text-primary)] px-1 text-[10px] font-semibold leading-none text-[var(--text-inverse)]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        <span>Avisos</span>
      </button>

      <button
        type="button"
        onClick={onAbrirMenu}
        aria-haspopup="dialog"
        aria-expanded={menuAbierto}
        className={cn(CLASE_ACCESO_INFERIOR, colorDe(menuAbierto))}
      >
        <Menu size={20} strokeWidth={1.5} />
        <span>Menú</span>
      </button>
    </nav>
  );
}

// ── Sidebar ────────────────────────────────────────────────────────────────

const SELECTOR_ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Colapso del menú global.
 *
 * Dentro de un proyecto manda `ProjectSidebar`, así que el menú global se
 * repliega. Eso es estado de CONTEXTO, no una preferencia: no se persiste y
 * se revierte al salir (cuando se persistía, el botón para desplegarlo —que
 * vive dentro del propio menú— quedaba invisible, también en las sesiones
 * siguientes). Fuera de un proyecto manda la preferencia explícita del usuario.
 *
 * Las carpetas fijas bajo /proyectos (nuevo, cierre, cubicaciones…) NO son
 * un proyecto: la lista sale de `volver.ts`, la misma que usa el botón Volver.
 */
function useColapsoPorContexto() {
  const pathname = usePathname();
  const idProyecto = pathname?.match(/^\/dashboard\/proyectos\/([^/]+)/)?.[1];
  const dentroDeProyecto =
    !!idProyecto &&
    !(CARPETAS_FIJAS_PROYECTOS as readonly string[]).includes(idProyecto);

  useEffect(() => {
    document.body.classList.toggle(
      CLASE_COLAPSADO,
      dentroDeProyecto || leerPreferenciaColapso(),
    );
  }, [dentroDeProyecto]);

  // Al salir del panel el menú ya no existe: no dejar la clase en el <body>.
  useEffect(() => {
    return () => document.body.classList.remove(CLASE_COLAPSADO);
  }, []);
}

export default function Sidebar() {
  useColapsoPorContexto();

  const [abierto, setAbierto] = useState(false);
  const esEscritorio = useMediaQuery("(min-width: 1024px)");
  // El cajón solo existe bajo lg; al ensanchar la ventana se cierra solo.
  const cajonAbierto = abierto && !esEscritorio;

  const asideRef = useRef<HTMLElement>(null);
  const disparadorRef = useRef<HTMLElement | null>(null);

  const abrir = useCallback(() => {
    disparadorRef.current = document.activeElement as HTMLElement | null;
    setAbierto(true);
  }, []);
  const cerrar = useCallback(() => setAbierto(false), []);

  // Apertura por evento (otras piezas del shell no importan al Sidebar).
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR_MENU, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_MENU, abrir);
  }, [abrir]);

  // Cajón abierto: Escape, scroll del fondo bloqueado y foco atrapado.
  useEffect(() => {
    if (!cajonAbierto) return;
    const aside = asideRef.current;
    if (!aside) return;

    const html = document.documentElement;
    const overflowHtml = html.style.overflow;
    const overflowBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const enfocables = () =>
      Array.from(aside.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES));
    (aside.querySelector<HTMLElement>("[data-cerrar-menu]") ?? enfocables()[0])
      ?.focus();

    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        cerrar();
        return;
      }
      if (e.key !== "Tab") return;
      const activo = document.activeElement as HTMLElement | null;
      // Foco en un panel flotante propio del menú (usuario, tema): no se toca.
      if (
        activo &&
        !aside.contains(activo) &&
        activo.closest('[data-slot="popover-content"], [data-foco-propio]')
      ) {
        return;
      }
      const lista = enfocables();
      if (lista.length === 0) return;
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      if (!activo || !aside.contains(activo)) {
        e.preventDefault();
        primero.focus();
      } else if (e.shiftKey && activo === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && activo === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alTeclear);

    return () => {
      document.removeEventListener("keydown", alTeclear);
      html.style.overflow = overflowHtml;
      document.body.style.overflow = overflowBody;
      disparadorRef.current?.focus?.();
    };
  }, [cajonAbierto, cerrar]);

  return (
    <>
      {cajonAbierto && (
        <div
          aria-hidden
          className="fixed inset-0 z-[70] bg-[color-mix(in_srgb,var(--ink)_40%,transparent)] lg:hidden"
          onClick={cerrar}
        />
      )}

      <aside
        ref={asideRef}
        id="main-sidebar-aside"
        aria-label="Menú lateral"
        role={cajonAbierto ? "dialog" : undefined}
        aria-modal={cajonAbierto ? true : undefined}
        // Cajón cerrado = fuera de pantalla: que tampoco se pueda tabular.
        inert={!esEscritorio && !cajonAbierto}
        className={cn(
          "fixed inset-y-0 left-0 z-[80] flex h-full shrink-0 flex-col overflow-hidden rounded-none",
          "border-r border-[var(--border-default)] bg-[var(--bg-surface)]",
          "transition-transform duration-200 ease-out motion-reduce:transition-none",
          "lg:static lg:z-auto lg:translate-x-0 lg:transition-none",
          cajonAbierto ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Cabecera: 72 px, igual que la barra superior (línea común). */}
        <div className="sb-cabecera flex h-[var(--shell-header-h)] shrink-0 items-center justify-between gap-2 border-b border-[var(--border-default)] px-4">
          <Link
            href="/dashboard"
            onClick={cerrar}
            className="flex h-9 items-center text-[var(--text-primary)] outline-none"
            aria-label="Ir al inicio"
          >
            <span className="sb-logo-completo block">
              <ObraProLogo variante="logotipo" alto={24} />
            </span>
            <span className="sb-logo-isotipo">
              <ObraProLogo variante="isotipo" alto={24} />
            </span>
          </Link>

          <SidebarToggle className="sb-toggle-cabecera" />

          <button
            type="button"
            data-cerrar-menu
            onClick={cerrar}
            className="flex h-11 w-11 items-center justify-center text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] lg:hidden"
            aria-label="Cerrar menú"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <ContenidoMenu onNavegar={cerrar} />
      </aside>

      <BarraInferior onAbrirMenu={abrir} menuAbierto={cajonAbierto} />
    </>
  );
}
