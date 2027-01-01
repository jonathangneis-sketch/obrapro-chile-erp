"use client";

/**
 * Barra inferior del celular y la tablet (bajo 1024 px).
 *
 * Desde 1024 px el buscador y la campana viven en la barra superior
 * (CommandCenter) y aquí se ocultan. Bajo esa medida esos dos botones de la
 * barra superior no se muestran, así que esta barra es la única forma de
 * abrirlos: emite los eventos del shell que CommandCenter escucha.
 *
 * Diseño calmado (30-dic-2026): cada destino marca dónde está la persona con
 * el mismo recurso que el menú lateral (tinta + una raya naranja de 2 px, el
 * único acento) y `aria-current`. Íconos que dicen lo que hacen: casa para
 * Inicio, casco para Obras, menú para el menú. Cada botón ocupa todo su alto
 * (76 px), de sobra sobre los 44 px que pide un dedo.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, HardHat, House, Menu, Search } from "lucide-react";
import {
  EVENTO_ABRIR_AVISOS,
  EVENTO_ABRIR_BUSQUEDA,
  emitirEventoShell,
} from "@/components/kernel/eventosShell";
import { esItemActivo } from "@/config/navegacion";
import { useNotifications } from "@/contexts/NotificationContext";
import { usePermissions } from "@/hooks/usePermissions";
import { cn } from "@/lib/utils";

const CLASE_ITEM =
  "relative flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-2 text-caption font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]";

const CLASE_ACTIVO = "text-[var(--text-primary)] font-semibold";

/** Raya de 2 px sobre el ítem activo: el mismo acento que el menú lateral. */
function MarcaActivo() {
  return (
    <span
      aria-hidden
      data-testid="nav-movil-marca-activo"
      className="absolute inset-x-[28%] top-0 h-[2px] bg-[var(--primary)]"
      style={{ borderRadius: 0 }}
    />
  );
}

const DESTINO_INICIO = { href: "/dashboard", matchPrefix: ["/dashboard"], exacto: true } as const;
const DESTINO_OBRAS = {
  href: "/dashboard/proyectos",
  matchPrefix: ["/dashboard/proyectos"],
} as const;

export default function BarraInferiorMovil({
  onAbrirMenu,
}: {
  onAbrirMenu: () => void;
}) {
  const { unreadCount } = useNotifications();
  const pathname = usePathname();
  // Mismo criterio que el menú lateral: un rol sin acceso a Proyectos (RR.HH.,
  // Contador, Bodeguero) no debe ver un botón que el guardián de rutas rechaza.
  const { canAccess } = usePermissions();

  const enInicio = esItemActivo(DESTINO_INICIO, pathname);
  const enObras = esItemActivo(DESTINO_OBRAS, pathname);

  return (
    <nav
      aria-label="Accesos móviles principales"
      data-recorrido="menu-movil"
      className="fixed inset-x-0 bottom-0 z-[60] flex items-stretch border-t vidrio vidrio-filo lg:hidden"
      style={{
        height: "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
        borderRadius: 0,
      }}
    >
      <Link
        href="/dashboard"
        aria-current={enInicio ? "page" : undefined}
        className={cn(CLASE_ITEM, enInicio && CLASE_ACTIVO)}
      >
        {enInicio && <MarcaActivo />}
        <House size={20} strokeWidth={enInicio ? 2.2 : 1.8} aria-hidden />
        <span>Inicio</span>
      </Link>
      {canAccess("proyectos") && (
        <Link
          href="/dashboard/proyectos"
          aria-current={enObras ? "page" : undefined}
          className={cn(CLASE_ITEM, enObras && CLASE_ACTIVO)}
        >
          {enObras && <MarcaActivo />}
          <HardHat size={20} strokeWidth={enObras ? 2.2 : 1.8} aria-hidden />
          <span>Proyectos</span>
        </Link>
      )}
      <button
        type="button"
        onClick={() => emitirEventoShell(EVENTO_ABRIR_BUSQUEDA)}
        data-testid="nav-movil-buscar"
        className={CLASE_ITEM}
        style={{ borderRadius: 0 }}
      >
        <Search size={20} strokeWidth={1.8} aria-hidden />
        <span>Buscar</span>
      </button>
      <button
        type="button"
        onClick={() => emitirEventoShell(EVENTO_ABRIR_AVISOS)}
        data-testid="nav-movil-avisos"
        aria-label={
          unreadCount > 0 ? `Avisos, ${unreadCount} sin leer` : "Avisos"
        }
        className={CLASE_ITEM}
        style={{ borderRadius: 0 }}
      >
        <span className="relative">
          <Bell size={20} strokeWidth={1.8} aria-hidden />
          {unreadCount > 0 && (
            <span
              data-testid="nav-movil-avisos-contador"
              className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-[var(--text-primary)] px-1 text-caption font-semibold text-[var(--bg-surface)]"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        <span>Avisos</span>
      </button>
      <button
        type="button"
        onClick={onAbrirMenu}
        className={CLASE_ITEM}
        style={{ borderRadius: 0 }}
      >
        <Menu size={20} strokeWidth={1.8} aria-hidden />
        <span>Menú</span>
      </button>
    </nav>
  );
}
