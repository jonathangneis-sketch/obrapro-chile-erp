"use client";

/**
 * Bloqueo de pantalla por inactividad (capa de React).
 *
 * Las reglas viven en `lib/auth/bloqueoSesion.ts`. Este hook solo:
 *  - lee la última actividad de ESTA cuenta en este equipo,
 *  - graba actividad humana SOLO mientras la pantalla está abierta,
 *  - reevalúa cada 15 s, al volver a la pestaña y cuando otra pestaña cambia la actividad,
 *  - desbloquea reautenticando la MISMA cuenta con su contraseña.
 *
 * No cierra sesión ni borra datos locales: el bloqueo no toca la cola offline.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  claveActividad,
  debeRegistrarActividad,
  estadoBloqueo,
  tieneContrasena,
  type EstadoBloqueo,
} from "@/lib/auth/bloqueoSesion";

export type EstadoPantalla = "cargando" | EstadoBloqueo;

const EVENTOS_ACTIVIDAD = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
const INTERVALO_REVISION_MS = 15 * 1000;

function leerActividad(uid: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const valor = window.localStorage.getItem(claveActividad(uid));
    return valor ? Number(valor) : null;
  } catch {
    // Sin almacenamiento (modo privado estricto): la regla usa auth_time.
    return null;
  }
}

function escribirActividad(uid: string, ahoraMs: number): void {
  try {
    window.localStorage.setItem(claveActividad(uid), String(ahoraMs));
  } catch {
    /* sin almacenamiento: no hay forma de recordar actividad */
  }
}

export function useBloqueoSesion(opciones: {
  user: User | null;
  activo: boolean;
  alDesbloquear?: () => Promise<void> | void;
}) {
  const { user, activo, alDesbloquear } = opciones;
  const uid = user?.uid ?? null;
  const aplica =
    activo && !!user && tieneContrasena(user.providerData.map((p) => p.providerId));

  const [ahora, setAhora] = useState(() => Date.now());
  const [authTimeSeg, setAuthTimeSeg] = useState<number | null>(null);

  // Estado en ref para que los escuchadores de actividad lean el valor actual
  // sin volver a suscribirse en cada cambio.
  const estadoRef = useRef<EstadoPantalla>("cargando");

  // auth_time del token firmado por Google (no un dato del navegador).
  useEffect(() => {
    if (!aplica || !user) return;
    let cancelado = false;
    user
      .getIdTokenResult()
      .then((r) => {
        if (!cancelado) setAuthTimeSeg(Number(r.claims.auth_time));
      })
      .catch(() => {
        // Sin token legible se bloquea (fallo seguro) en vez de quedar cargando.
        if (!cancelado) setAuthTimeSeg(0);
      });
    return () => {
      cancelado = true;
    };
  }, [aplica, user]);

  // Revisión periódica, al volver a la pestaña y cuando otra pestaña cambia la actividad.
  useEffect(() => {
    if (!aplica || !uid) return;
    const revisar = () => setAhora(Date.now());
    const intervalo = window.setInterval(revisar, INTERVALO_REVISION_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    const alStorage = (e: StorageEvent) => {
      if (e.key !== claveActividad(uid)) return;
      // Otra pestaña desbloqueó: releer auth_time para no quedar bloqueada por un dato viejo.
      auth?.currentUser
        ?.getIdTokenResult()
        .then((r) => setAuthTimeSeg(Number(r.claims.auth_time)))
        .catch(() => undefined);
      revisar();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", revisar);
    window.addEventListener("storage", alStorage);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", revisar);
      window.removeEventListener("storage", alStorage);
    };
  }, [aplica, uid]);

  // Actividad humana: solo cuenta mientras la pantalla está ABIERTA.
  // Si estuviera bloqueada, mover el mouse no debe desbloquear nada.
  useEffect(() => {
    if (!aplica || !uid) return;
    const registrar = () => {
      if (estadoRef.current !== "abierto") return;
      const ahoraMs = Date.now();
      if (debeRegistrarActividad(leerActividad(uid), ahoraMs)) {
        escribirActividad(uid, ahoraMs);
      }
    };
    EVENTOS_ACTIVIDAD.forEach((ev) =>
      window.addEventListener(ev, registrar, { passive: true }),
    );
    return () => {
      EVENTOS_ACTIVIDAD.forEach((ev) => window.removeEventListener(ev, registrar));
    };
  }, [aplica, uid]);

  let estado: EstadoPantalla = "abierto";
  if (aplica && uid) {
    estado =
      authTimeSeg === null
        ? "cargando"
        : estadoBloqueo({
            ahoraMs: ahora,
            ultimaActividadMs: leerActividad(uid),
            authTimeSeg,
          });
  }
  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  const desbloquear = useCallback(
    async (contrasena: string) => {
      const actual = auth?.currentUser;
      if (!actual?.email) {
        throw Object.assign(new Error("sin-sesion"), { code: "auth/no-current-user" });
      }
      // Lanza el error de Firebase si la contraseña no es correcta o no hay red.
      // En ese caso la pantalla sigue bloqueada.
      await reauthenticateWithCredential(
        actual,
        EmailAuthProvider.credential(actual.email, contrasena),
      );
      // Token nuevo: auth_time pasa a ser ahora, así que reinicia el tope de 12 h.
      const resultado = await actual.getIdTokenResult(true);
      setAuthTimeSeg(Number(resultado.claims.auth_time));
      const ahoraMs = Date.now();
      escribirActividad(actual.uid, ahoraMs);
      setAhora(ahoraMs);
      await alDesbloquear?.();
    },
    [alDesbloquear],
  );

  return { estado, desbloquear };
}
