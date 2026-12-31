/**
 * Caducidad de la sesión del Portal del Trabajador (reglas puras, sin React).
 *
 * El portal muestra liquidaciones en teléfonos que se comparten: la sesión se
 * cierra tras 15 minutos sin uso y, como máximo, 12 horas después de entrar.
 * El servidor aplica el mismo máximo sobre `auth_time` (`verificarSesionPortal`).
 *
 * Cerrar la sesión no borra las marcas sin señal: quedan en el teléfono y las
 * envía la misma persona al volver a entrar.
 */
import { estadoBloqueo, type EstadoBloqueo } from "@/lib/auth/bloqueoSesion";

export const PORTAL_INACTIVIDAD_MS = 15 * 60 * 1000;
export const PORTAL_SESION_MAXIMA_MS = 12 * 60 * 60 * 1000;

/** El portal tiene una sola sesión por navegador: basta una clave de cada una. */
export const CLAVE_ACTIVIDAD_PORTAL = "portal:ultimaActividad";
export const CLAVE_INGRESO_PORTAL = "portal:ingreso";

export function leerMomento(clave: string): number | null {
  try {
    const valor = window.localStorage.getItem(clave);
    return valor ? Number(valor) : null;
  } catch {
    return null;
  }
}

export function guardarMomento(clave: string, ms: number): void {
  try {
    window.localStorage.setItem(clave, String(ms));
  } catch {
    /* sin almacenamiento: manda la hora de ingreso del token */
  }
}

/**
 * Se llama al escribir la clave, con el reloj del teléfono: así un teléfono con
 * la hora corrida no queda expulsado apenas entra.
 */
export function anotarIngresoPortal(ahoraMs = Date.now()): void {
  guardarMomento(CLAVE_INGRESO_PORTAL, ahoraMs);
  guardarMomento(CLAVE_ACTIVIDAD_PORTAL, ahoraMs);
}

export function estadoSesionPortal(entrada: {
  ahoraMs: number;
  ultimaActividadMs: number | null;
  ingresoMs: number;
}): EstadoBloqueo {
  return estadoBloqueo(
    {
      ahoraMs: entrada.ahoraMs,
      ultimaActividadMs: entrada.ultimaActividadMs,
      authTimeSeg: entrada.ingresoMs / 1000,
    },
    { idleMs: PORTAL_INACTIVIDAD_MS, topeMs: PORTAL_SESION_MAXIMA_MS },
  );
}
