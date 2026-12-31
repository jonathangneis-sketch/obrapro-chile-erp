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
  signInWithCustomToken,
  signOut,
  type User,
} from "firebase/auth";
import { getPortalAuth, portalFirebaseListo } from "@/lib/firebasePortal";
import { requiereCambioClave } from "@/lib/portal/clave";
import { anotarIngresoPortal } from "@/lib/portal/sesionPortal";

export interface PortalSession {
  user: User | null;
  cargando: boolean;
  disponible: boolean;
  /**
   * El trabajador debe cambiar la clave inicial antes de usar el portal.
   *
   * Se lee de los claims del token (`debeCambiarClave`) y, para las cuentas
   * antiguas creadas por RUT, se deduce del correo sintético. El servidor
   * bloquea igual las APIs con el cambio pendiente: esto es lo que manda al
   * trabajador a la pantalla correcta, no lo que decide.
   */
  debeCambiarClave: boolean;
  entrar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
  /** Pide el enlace de recuperación; devuelve el mensaje a mostrar. */
  recuperarClave: (rut: string) => Promise<string>;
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
      // detalle permite averiguar qué RUT están registrados (enumeración de
      // cuentas). Mismo criterio que el login del ERP.
      return "RUT o contraseña incorrectos.";
  }
}

export function usePortalSession(): PortalSession {
  const [user, setUser] = useState<User | null>(null);
  const [cargando, setCargando] = useState(true);
  const [debeCambiarClave, setDebeCambiarClave] = useState(false);

  useEffect(() => {
    const auth = getPortalAuth();
    if (!auth) {
      setCargando(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setDebeCambiarClave(false);
        setCargando(false);
        return;
      }
      // Los claims viajan en el token: se leen del resultado del token, sin
      // una llamada extra al servidor.
      void u
        .getIdTokenResult()
        .then((resultado) => {
          // Si el usuario cambió mientras se leía el token, el resultado ya no
          // es de la sesión actual: se descarta.
          if (auth.currentUser?.uid !== u.uid) return;
          setDebeCambiarClave(
            requiereCambioClave(
              resultado.claims as Record<string, unknown>,
              u.email,
            ),
          );
        })
        .catch(() => {
          if (auth.currentUser?.uid !== u.uid) return;
          // Si no se pueden leer los claims, el servidor es quien decide: no
          // se bloquea al trabajador por un fallo de red.
          setDebeCambiarClave(false);
        })
        .finally(() => {
          if (auth.currentUser?.uid === u.uid) setCargando(false);
        });
    });
    return () => unsub();
  }, []);

  const entrar = useCallback(async (rut: string, password: string) => {
    const auth = getPortalAuth();
    if (!auth) throw new Error("El portal no está disponible en este momento.");
    // El login pasa por NUESTRA ruta, no por el SDK directo: es la única forma
    // de aplicar el límite de intentos propio (por IP y por cuenta) antes de
    // que se pruebe siquiera una contraseña. La ruta verifica las credenciales
    // y devuelve un custom token que aquí se canjea por una sesión real.
    let resp: Response;
    try {
      resp = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rut: rut.trim(),
          password,
        }),
      });
    } catch {
      throw new Error("No hay conexión. Revisa tu señal e inténtalo de nuevo.");
    }

    const data = (await resp.json().catch(() => ({}))) as {
      customToken?: string;
      error?: string;
    };

    if (!resp.ok || !data.customToken) {
      throw new Error(data.error ?? "RUT o contraseña incorrectos.");
    }

    try {
      // Antes de abrir la sesión: la caducidad la lee apenas aparece el usuario.
      anotarIngresoPortal();
      await signInWithCustomToken(auth, data.customToken);
    } catch (err) {
      throw new Error(mensajeDeError((err as { code?: string })?.code ?? ""));
    }
  }, []);

  const salir = useCallback(async () => {
    const auth = getPortalAuth();
    if (auth) await signOut(auth);
  }, []);

  const recuperarClave = useCallback(async (rut: string): Promise<string> => {
    // El enlace lo genera y lo envía el servidor al correo REAL de la ficha
    // (`/api/portal/recuperar`). Las cuentas por RUT usan un correo sintético
    // que no es un buzón, así que no sirve `sendPasswordResetEmail` del SDK.
    let resp: Response;
    try {
      resp = await fetch("/api/portal/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rut: rut.trim() }),
      });
    } catch {
      throw new Error("No hay conexión. Revisa tu señal e inténtalo de nuevo.");
    }
    const data = (await resp.json().catch(() => ({}))) as {
      mensaje?: string;
      error?: string;
    };
    if (!resp.ok) {
      throw new Error(data.error ?? "No pudimos procesar la solicitud.");
    }
    return (
      data.mensaje ??
      "Si tu RUT está habilitado y tiene un correo registrado, te enviamos un enlace."
    );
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
    debeCambiarClave,
    entrar,
    salir,
    recuperarClave,
    authFetch,
  };
}
