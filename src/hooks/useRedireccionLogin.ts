"use client";

/**
 * Auto-redirección de /login cuando ya hay sesión.
 *
 * Vive fuera de la página por dos motivos:
 *  1. La página de login ya es grande (formularios, intentos, Google, registro).
 *  2. El bucle /login ↔ /dashboard fue un bug real y merece una unidad
 *     aislada y fácil de revisar: sin cookie de servidor confirmada no se
 *     navega, y con `callbackUrl` (el proxy rechazó la sesión) tampoco. Si la
 *     cookie falta, se intenta reponer UNA vez; si falla, el usuario puede
 *     ingresar manualmente sin quedar atrapado en redirecciones.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { destinoLogin } from "@/lib/auth/destinoLogin";

export function useRedireccionLogin({
  loading,
  callbackUrl,
}: {
  /** Carga del formulario de login (no la de AuthContext). */
  loading: boolean;
  callbackUrl?: string;
}): void {
  const router = useRouter();
  const {
    user,
    sesion,
    loading: authLoading,
    sincronizarSesionServidor,
  } = useAuth();
  /** Evita reintentar sin fin si la cookie de servidor no se puede reponer. */
  const [sesionSinReparar, setSesionSinReparar] = useState(false);
  const reparandoSesion = useRef(false);

  useEffect(() => {
    if (loading || authLoading || !user) return;

    /**
     * Si el proxy nos mandó aquí (callbackUrl), la cookie `__session` faltaba o
     * no fue aceptada. No se navega automáticamente: se exige un login
     * explícito. Sin esta guarda, una cookie ausente producía el bucle
     * /dashboard → /login → /dashboard hasta agotar el límite de 10 req/min.
     */
    if (callbackUrl) return;

    const tieneCookieServidor = document.cookie
      .split("; ")
      .includes("session_active=1");

    const destino = destinoLogin({
      hayUsuario: Boolean(user),
      callbackUrl,
      tieneCookieServidor,
      organizationId: sesion?.organizationId,
    });

    if (destino) {
      router.replace(destino);
      return;
    }

    // Autenticado en Firebase, pero sin cookie de servidor: se intenta reparar
    // una sola vez. Si falla, no se navega (evita el bucle) y el usuario puede
    // reintentar el ingreso manualmente.
    if (sesionSinReparar || reparandoSesion.current) return;
    reparandoSesion.current = true;
    let cancelado = false;
    void sincronizarSesionServidor().then((ok) => {
      reparandoSesion.current = false;
      if (!ok) {
        if (!cancelado) setSesionSinReparar(true);
        return;
      }
      if (cancelado) return;
      router.replace(sesion?.organizationId ? "/dashboard" : "/onboarding");
    });
    return () => {
      cancelado = true;
    };
  }, [
    user,
    sesion,
    loading,
    authLoading,
    router,
    callbackUrl,
    sincronizarSesionServidor,
    sesionSinReparar,
  ]);
}
