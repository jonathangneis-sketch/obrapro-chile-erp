"use client";

/**
 * Barra inferior del celular y la tablet (bajo 1024 px).
 *
 * Desde 1024 px el buscador y la campana viven en la barra superior
 * (CommandCenter) y aquí se ocultan. Bajo esa medida esos dos botones de la
 * barra superior no se muestran, así que esta barra es la única forma de
 * abrirlos: emite los eventos del shell que CommandCenter escucha.
 */
import Link from "next/link";
import { Bell, FolderOpen, LayoutGrid, Search, Users } from "lucide-react";
import {
  EVENTO_ABRIR_AVISOS,
  EVENTO_ABRIR_BUSQUEDA,
  emitirEventoShell,
} from "@/components/kernel/eventosShell";
import { useNotifications } from "@/contexts/NotificationContext";
import { usePermissions } from "@/hooks/usePermissions";

const CLASE_ITEM =
  "flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]";

export default function BarraInferiorMovil({
  onAbrirMenu,
}: {
  onAbrirMenu: () => void;
}) {
  const { unreadCount } = useNotifications();
  // Mismo criterio que el menú lateral: un rol sin acceso a Proyectos (RR.HH.,
  // Contador, Bodeguero) no debe ver un botón que el guardián de rutas rechaza.
  const { canAccess } = usePermissions();

  return (
    <nav
      aria-label="Accesos móviles principales"
      data-recorrido="menu-movil"
      className="fixed inset-x-0 bottom-0 z-[60] flex items-stretch border-t border-[var(--border-default)] bg-[var(--bg-surface)] lg:hidden"
      style={{
        height: "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <Link href="/dashboard" className={CLASE_ITEM}>
        <FolderOpen size={19} />
        <span>Inicio</span>
      </Link>
      {canAccess("proyectos") && (
        <Link href="/dashboard/proyectos" className={CLASE_ITEM}>
          <LayoutGrid size={19} />
          <span>Proyectos</span>
        </Link>
      )}
      <button
        type="button"
        onClick={() => emitirEventoShell(EVENTO_ABRIR_BUSQUEDA)}
        data-testid="nav-movil-buscar"
        className={CLASE_ITEM}
      >
        <Search size={19} />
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
      >
        <span className="relative">
          <Bell size={19} />
          {unreadCount > 0 && (
            <span
              data-testid="nav-movil-avisos-contador"
              className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-[var(--text-primary)] px-1 text-[10px] font-semibold text-[var(--bg-surface)]"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        <span>Avisos</span>
      </button>
      <button type="button" onClick={onAbrirMenu} className={CLASE_ITEM}>
        <Users size={19} />
        <span>Menú</span>
      </button>
    </nav>
  );
}
