"use client";

/**
 * Bloqueo por inactividad (30 min) y tope de 12 h, para cuentas con contraseña.
 *
 * Envuelve TODO el panel, no solo el contenido: con la pantalla bloqueada, el
 * menú, el buscador y los avisos también muestran datos de la empresa. Mientras
 * está bloqueado, nada de eso se monta. No cierra sesión ni borra lo pendiente.
 *
 * En celulares y tablets no actúa: tienen su propio bloqueo y se usan en obra sin
 * señal, donde no habría cómo comprobar la contraseña y el equipo quedaría inútil.
 */

import { useCallback, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useBloqueoSesion } from "@/hooks/useBloqueoSesion";
import { processOfflineQueue } from "@/lib/services/offlineQueueService";
import { LoadingScreen, getClientCookie } from "./DashboardShell";
import { PantallaBloqueo } from "./PantallaBloqueo";

/** Equipo táctil sin mouse: celular o tablet. */
function esEquipoTactil(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(hover: none) and (pointer: coarse)").matches;
}

export function PuertaBloqueo({ children }: { children: ReactNode }) {
  const { user, sincronizarSesionServidor } = useAuth();
  const [esInvitado] = useState(() => getClientCookie("guest_session") === "true");
  const [tactil] = useState(esEquipoTactil);

  const alDesbloquear = useCallback(async () => {
    await sincronizarSesionServidor();
    // Bloqueado nadie atiende el regreso de la señal: lo que quedó en cola se sube ahora.
    if (navigator.onLine) await processOfflineQueue();
  }, [sincronizarSesionServidor]);

  const { estado, desbloquear } = useBloqueoSesion({ user, activo: !esInvitado && !tactil, alDesbloquear });

  if (estado === "cargando") return <LoadingScreen />;
  if (estado !== "abierto") {
    return <PantallaBloqueo email={user?.email} motivo={estado} onDesbloquear={desbloquear} />;
  }
  return <>{children}</>;
}
