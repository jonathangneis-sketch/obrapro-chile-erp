/**
 * Enlace y vigencia de una invitación al equipo (server-only por uso: lo
 * llaman las rutas `/api/org/invite`, `/api/org/invitations` y
 * `/api/org/invitations/[id]/reenviar`).
 *
 * Existe para que crear una invitación y reenviarla armen EXACTAMENTE el
 * mismo enlace y el mismo plazo. Antes cada ruta lo escribía a mano.
 *
 * El origen se resuelve con `resolverAppOrigin(request)` y, si no hay, con
 * `origenPublicoApp()`: en producción nunca sale localhost ni un origen que
 * venga de las cabeceras de quien llama.
 */
import { origenPublicoApp, resolverAppOrigin } from "@/lib/utils/appOrigin";

/** Días que dura una invitación desde que se crea (o se renueva). */
export const DIAS_VALIDEZ_INVITACION = 7;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Fecha de vencimiento (ISO) de una invitación creada o renovada ahora. */
export function vencimientoInvitacion(ahoraMs: number = Date.now()): string {
  return new Date(ahoraMs + DIAS_VALIDEZ_INVITACION * MS_POR_DIA).toISOString();
}

/** Enlace absoluto para aceptar la invitación: `${origen}/unirse?token=…`. */
export function enlaceInvitacion(
  request: { headers: { get(name: string): string | null } } | null | undefined,
  token: string,
): string {
  const appUrl = resolverAppOrigin(request) || origenPublicoApp();
  return `${appUrl}/unirse?token=${token}`;
}
