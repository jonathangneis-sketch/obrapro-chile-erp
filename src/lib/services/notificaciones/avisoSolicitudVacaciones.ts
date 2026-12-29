/**
 * Aviso en la campana cuando un trabajador pide vacaciones desde el portal.
 *
 * Texto fijo: sin nombre, RUT ni observaciones (pueden traer datos de salud).
 * Es de mejor esfuerzo: nunca lanza, para que la solicitud no falle por el aviso.
 */
import { notificar } from "./notificar";

/** Quienes resuelven solicitudes en RR.HH. */
export const ROLES_AVISO_VACACIONES = ["SUPER_ADMIN", "ADMIN", "RRHH"] as const;

export async function avisarSolicitudVacaciones(p: {
  /** Siempre de la sesión verificada del portal. */
  organizationId: string;
  solicitudId: string;
}): Promise<void> {
  try {
    await notificar({
      organizationId: p.organizationId,
      evento: "solicitud_vacaciones_recibida",
      titulo: "Nueva solicitud de vacaciones",
      cuerpo: "Un trabajador pidió vacaciones desde el portal. Revísala en RR.HH.",
      tipo: "info",
      enlace: "/dashboard/rrhh/vacaciones",
      audiencia: { roles: [...ROLES_AVISO_VACACIONES] },
      claveUnica: `solicitud_vacaciones:${p.organizationId}:${p.solicitudId}`,
    });
  } catch {
    console.error("[avisoSolicitudVacaciones] no se pudo crear la notificación");
  }
}
