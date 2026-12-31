"use client";

/**
 * Aplica la caducidad de la sesión del portal (reglas en `lib/portal/sesionPortal`).
 *
 * Al vencer se cierra la sesión, salvo en dos casos en que cerrarla dejaría al
 * trabajador sin poder registrar su asistencia; entonces queda `restringida`
 * (solo la pantalla de Asistencia, sin liquidaciones ni documentos):
 *  - sin conexión con el servidor: no podría volver a entrar en la obra;
 *  - venció por inactividad y hay marcas por enviar: primero salen.
 */
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { authTimeGuardado, debeRegistrarActividad } from "@/lib/auth/bloqueoSesion";
import { contarPendientesOffline } from "@/lib/portal/colaOffline";
import {
  CLAVE_ACTIVIDAD_PORTAL,
  CLAVE_INGRESO_PORTAL,
  estadoSesionPortal,
  guardarMomento,
  leerMomento,
} from "@/lib/portal/sesionPortal";

export type CaducidadPortal = "vigente" | "vencida" | "restringida";

const EVENTOS_ACTIVIDAD = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
const REVISION_MS = 30_000;
const ESPERA_SERVIDOR_MS = 8_000;

/** `navigator.onLine` dice «hay señal» aunque no pase nada: se pregunta al servidor. */
async function hayServidor(): Promise<boolean> {
  if (!navigator.onLine) return false;
  const control = new AbortController();
  const tope = setTimeout(() => control.abort(), ESPERA_SERVIDOR_MS);
  try {
    await fetch("/api/salud", { cache: "no-store", signal: control.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(tope);
  }
}

export function useCaducidadPortal(
  user: User | null,
  salir: () => Promise<void>,
): CaducidadPortal {
  const [resultado, setResultado] = useState<{ user: User; estado: CaducidadPortal } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelado = false;
    let revisando = false;
    const guardado = authTimeGuardado(user);
    // Sin la hora anotada al entrar (sesiones anteriores), vale la del token.
    let ingresoDelToken = guardado === null ? null : guardado * 1000;

    const estado = () => {
      const ingresoMs = leerMomento(CLAVE_INGRESO_PORTAL) ?? ingresoDelToken;
      return ingresoMs === null
        ? null
        : estadoSesionPortal({
            ahoraMs: Date.now(),
            ultimaActividadMs: leerMomento(CLAVE_ACTIVIDAD_PORTAL),
            ingresoMs,
          });
    };
    const anotar = (e: CaducidadPortal) => {
      if (!cancelado) setResultado({ user, estado: e });
    };

    const revisar = async () => {
      const actual = estado();
      if (actual === null || actual === "abierto") {
        anotar("vigente");
        return;
      }
      if (revisando) return;
      revisando = true;
      try {
        setResultado((previo) =>
          previo?.user === user && previo.estado === "restringida" ? previo : { user, estado: "vencida" },
        );
        const sinServidor = !(await hayServidor());
        const porEnviar =
          actual === "bloqueado_inactividad" &&
          (await contarPendientesOffline(user.uid).catch(() => 0)) > 0;
        if (cancelado) return;
        if (sinServidor || porEnviar) anotar("restringida");
        else await salir();
      } finally {
        revisando = false;
      }
    };

    // Primero se comprueba y después se anota: un toque tardío no revive la sesión.
    const registrar = () => {
      const actual = estado();
      if (actual === null) return;
      if (actual !== "abierto") {
        void revisar();
        return;
      }
      const ahoraMs = Date.now();
      if (debeRegistrarActividad(leerMomento(CLAVE_ACTIVIDAD_PORTAL), ahoraMs)) {
        guardarMomento(CLAVE_ACTIVIDAD_PORTAL, ahoraMs);
      }
    };
    const alCambiar = () => void revisar();

    if (ingresoDelToken === null) {
      void user
        .getIdTokenResult()
        .then((r) => {
          ingresoDelToken = Number(r.claims.auth_time) * 1000;
          void revisar();
        })
        .catch(() => undefined);
    }
    void revisar();

    EVENTOS_ACTIVIDAD.forEach((ev) =>
      window.addEventListener(ev, registrar, { passive: true, capture: true }),
    );
    const intervalo = window.setInterval(alCambiar, REVISION_MS);
    document.addEventListener("visibilitychange", alCambiar);
    window.addEventListener("online", alCambiar);
    window.addEventListener("pageshow", alCambiar);
    return () => {
      cancelado = true;
      EVENTOS_ACTIVIDAD.forEach((ev) => window.removeEventListener(ev, registrar, { capture: true }));
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alCambiar);
      window.removeEventListener("online", alCambiar);
      window.removeEventListener("pageshow", alCambiar);
    };
  }, [user, salir]);

  // Un ingreso nuevo trae otro objeto `User`: no hereda el veredicto anterior.
  return user && resultado?.user === user ? resultado.estado : "vigente";
}
