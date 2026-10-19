"use client";

/**
 * Guardián de sesión del Portal del Trabajador.
 *
 * Antes cada pantalla repetía su propio «si no hay sesión, ve al login». Eso
 * dejaba huecos: una pantalla nueva sin guard revisaba la sesión tarde o no
 * la revisaba, y el cambio de contraseña inicial no existía como flujo.
 *
 * Este guard pone las tres reglas en un solo lugar:
 *
 *  1. Sin sesión → al login (salvo las páginas públicas).
 *  2. Con cambio de clave pendiente → a la pantalla de cambio de clave.
 *  3. Con sesión y ya en el login → al inicio del portal.
 *
 * La regla 2 es navegación; el BLOQUEO real está en el servidor
 * (`verificarSesionPortal`): si alguien salta la pantalla, las APIs siguen
 * respondiendo 403 hasta que cambie la clave.
 */
import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePortalSession } from "@/hooks/usePortalSession";

const RUTA_LOGIN = "/portal/login";
const RUTA_INICIO = "/portal";
const RUTA_CAMBIO_CLAVE = "/portal/cambiar-clave";

export function PortalGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cargando, debeCambiarClave } = usePortalSession();

  /** Login y verificación pública de documentos: se pueden ver sin sesión. */
  const esPublica =
    pathname === RUTA_LOGIN ||
    pathname?.startsWith("/portal/verificar") === true;
  const esCambioClave = pathname === RUTA_CAMBIO_CLAVE;

  useEffect(() => {
    if (cargando) return;

    if (!user) {
      if (!esPublica) router.replace(RUTA_LOGIN);
      return;
    }

    if (debeCambiarClave && !esCambioClave) {
      router.replace(RUTA_CAMBIO_CLAVE);
      return;
    }

    if (pathname === RUTA_LOGIN) {
      router.replace(debeCambiarClave ? RUTA_CAMBIO_CLAVE : RUTA_INICIO);
    }
  }, [
    cargando,
    user,
    debeCambiarClave,
    esPublica,
    esCambioClave,
    pathname,
    router,
  ]);

  // Mientras se resuelve la sesión se deja pintar la página: cada pantalla
  // tiene su propio estado de carga.
  if (cargando) return <>{children}</>;

  // Sin sesión (y sin ser pública) o con cambio pendiente: no se muestra el
  // contenido, se redirige.
  if (!user && !esPublica) return null;
  if (user && debeCambiarClave && !esCambioClave) return null;

  return <>{children}</>;
}
