"use client";

/**
 * Carga de una ruta `/api/portal/*` con los cuatro estados del portal
 * (cargando, error con reintento, datos) y el manejo de sesión que todas las
 * pantallas repetían: sin sesión → login; 401 → cerrar sesión y volver al login.
 *
 * Devuelve también `authFetch` para las acciones de la pantalla (guardar,
 * enviar) para no abrir una segunda sesión del portal en la misma página.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePortalSession } from "@/hooks/usePortalSession";

export function useCargaPortal<T>(url: string, mensajeError: string) {
  const router = useRouter();
  const {
    user,
    cargando: cargandoSesion,
    authFetch,
    salir,
  } = usePortalSession();
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Las funciones de la sesión pueden cambiar de identidad en cada render; sin
  // esto, `cargar` cambiaría siempre y la pantalla recargaría en bucle.
  const refs = useRef({ authFetch, salir, router });
  useEffect(() => {
    refs.current = { authFetch, salir, router };
  });

  useEffect(() => {
    if (!cargandoSesion && !user) refs.current.router.replace("/portal/login");
  }, [cargandoSesion, user]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await refs.current.authFetch(url);
      if (res.status === 401) {
        await refs.current.salir();
        refs.current.router.replace("/portal/login");
        return;
      }
      // 403 con `debeCambiarClave`: la sesión es válida pero la clave inicial
      // sigue pendiente. El servidor bloquea la respuesta; aquí se manda al
      // trabajador a la pantalla correcta.
      if (res.status === 403) {
        const cuerpo403 = await res
          .clone()
          .json()
          .catch(() => null);
        if (cuerpo403?.debeCambiarClave) {
          refs.current.router.replace("/portal/cambiar-clave");
          return;
        }
      }
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          typeof cuerpo?.error === "string" ? cuerpo.error : mensajeError,
        );
      setDatos(cuerpo as T);
    } catch (e) {
      // `fetch` falla con TypeError cuando no hay señal: el mensaje del navegador está en inglés.
      setError(
        e instanceof TypeError
          ? "Revisa tu conexión e inténtalo de nuevo."
          : e instanceof Error && e.message
            ? e.message
            : mensajeError,
      );
    } finally {
      setCargando(false);
    }
  }, [url, mensajeError]);

  useEffect(() => {
    if (user) void cargar();
  }, [user, cargar]);

  return {
    user,
    cargandoSesion,
    authFetch,
    datos,
    cargando,
    error,
    recargar: cargar,
  };
}
