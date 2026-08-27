"use client";

/**
 * OBRAPRO CHILE — Sesión del Portal del Trabajador (cliente).
 *
 * Reemplaza el mecanismo anterior, que guardaba el RUT en `localStorage`
 * (`localStorage.setItem("portal_rut", rut)`) y trataba eso como sesión: sin
 * contraseña real, cualquiera podía escribir el RUT de un compañero y ver sus
 * liquidaciones. Aquí la sesión es un usuario de Firebase Auth y cada llamada al
 * backend viaja con su ID token, que el servidor verifica.
 *
 * `authFetch` centraliza el envío del token para que ninguna pantalla del portal
 * tenga que acordarse de adjuntarlo — olvidarlo en una sola llamada es lo que
 * produce endpoints que "funcionan" sin autenticación.
 */
import { useCallback, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User,
} from "firebase/auth";
import { getPortalAuth, portalFirebaseListo } from "@/lib/firebasePortal";

export interface PortalSession {
  user: User | null;
  cargando: boolean;
  disponible: boolean;
  entrar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
  recuperarClave: (email: string) => Promise<void>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

/** Traduce los códigos de Firebase a mensajes que un trabajador entienda. */
function mensajeDeError(code: string): string {
  switch (code) {
    case "auth/too-many-requests":
      return "Demasiados intentos. Espera unos minutos antes de volver a intentar.";
    case "auth/user-disabled":
      return "Tu acceso al portal fue desactivado. Contacta a Recursos Humanos.";
    case "auth/network-request-failed":
      return "No hay conexión. Revisa tu señal e inténtalo de nuevo.";
    default:
      // No se distingue "no existe la cuenta" de "contraseña incorrecta": ese
      // detalle permite averiguar qué correos están registrados (enumeración de
      // cuentas). Mismo criterio que el login del ERP.
      return "Correo o contraseña incorrectos.";
  }
}

export function usePortalSession(): PortalSession {
  const [user, setUser] = useState<User | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const auth = getPortalAuth();
    if (!auth) {
      setCargando(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setCargando(false);
    });
    return () => unsub();
  }, []);

  const entrar = useCallback(async (email: string, password: string) => {
    const auth = getPortalAuth();
    if (!auth) throw new Error("El portal no está disponible en este momento.");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(mensajeDeError((err as { code?: string })?.code ?? ""));
    }
  }, []);

  const salir = useCallback(async () => {
    const auth = getPortalAuth();
    if (auth) await signOut(auth);
  }, []);

  const recuperarClave = useCallback(async (email: string) => {
    const auth = getPortalAuth();
    if (!auth) throw new Error("El portal no está disponible en este momento.");
    // Siempre se responde igual haya o no cuenta con ese correo: confirmar la
    // existencia sería, otra vez, enumeración de cuentas.
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/too-many-requests") {
        throw new Error("Demasiados intentos. Espera unos minutos.");
      }
      // Silencio deliberado para el resto de códigos.
    }
  }, []);

  const authFetch = useCallback(
    async (input: string, init?: RequestInit): Promise<Response> => {
      const auth = getPortalAuth();
      const actual = auth?.currentUser;
      if (!actual) throw new Error("Tu sesión expiró. Vuelve a entrar.");
      const token = await actual.getIdToken();
      return fetch(input, {
        ...init,
        headers: {
          ...(init?.headers ?? {}),
          Authorization: `Bearer ${token}`,
        },
      });
    },
    [],
  );

  return {
    user,
    cargando,
    disponible: portalFirebaseListo,
    entrar,
    salir,
    recuperarClave,
    authFetch,
  };
}
