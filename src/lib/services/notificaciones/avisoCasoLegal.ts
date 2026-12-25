/**
 * ObraPro Chile — Aviso en la campana de un caso legal con plazo corriendo.
 *
 * Cuando un trabajador ingresa una denuncia Ley Karin o una solicitud de
 * derechos ARCOP por el portal, la empresa se entera por correo. Si ese correo
 * falla o nadie lo lee, el plazo legal corre en silencio. Este aviso deja además
 * una notificación en la campana para los mismos roles que usa el cron de
 * plazos legales (SUPER_ADMIN / ADMIN / RRHH).
 *
 * Reglas:
 *  - El texto es fijo y genérico: NUNCA lleva nombre, RUT, correo, detalle ni
 *    contenido de la denuncia o solicitud.
 *  - `claveUnica` sale del id del registro: un reintento no duplica el aviso.
 *  - Es de mejor esfuerzo: nunca lanza. Si falla, solo se registra una
 *    constante corta y el código/nombre del error (jamás su mensaje).
 */
import { notificar } from "./notificar";

export type CasoLegalPortal = "ley_karin" | "arcop";

export const ROLES_AVISO_CASO_LEGAL = ["SUPER_ADMIN", "ADMIN", "RRHH"] as const;

const CONFIG = {
  ley_karin: {
    evento: "denuncia_karin_recibida",
    titulo: "Nueva denuncia Ley Karin recibida",
    cuerpo: "Ingresó una denuncia por el portal. El plazo legal ya está corriendo: revísala en RR.HH.",
    enlace: "/dashboard/rrhh/ley-karin",
    marca: "[avisoCasoLegal] no se pudo crear la notificación de denuncia Ley Karin",
  },
  arcop: {
    evento: "solicitud_arcop_recibida",
    titulo: "Nueva solicitud de derechos ARCOP recibida",
    cuerpo: "Ingresó una solicitud por el portal. El plazo legal ya está corriendo: revísala en RR.HH.",
    enlace: "/dashboard/rrhh/derechos-arcop",
    marca: "[avisoCasoLegal] no se pudo crear la notificación de solicitud ARCOP",
  },
} as const;

/** Clave estable por registro: la misma denuncia/solicitud nunca genera dos avisos. */
export function claveAvisoCasoLegal(caso: CasoLegalPortal, organizationId: string, registroId: string): string {
  return `${CONFIG[caso].evento}:${organizationId}:${registroId}`;
}

/** Solo código o nombre del error: el mensaje puede traer datos personales. */
function codigoSeguro(e: unknown): string {
  const err = e as { code?: unknown; name?: unknown } | null;
  if (typeof err?.code === "string" || typeof err?.code === "number") return String(err.code).slice(0, 60);
  if (typeof err?.name === "string") return err.name.slice(0, 60);
  return "desconocido";
}

export async function avisarCasoLegalEnCampana(p: {
  caso: CasoLegalPortal;
  /** Siempre de la sesión verificada del portal, nunca del cuerpo de la petición. */
  organizationId: string;
  registroId: string;
}): Promise<void> {
  const c = CONFIG[p.caso];
  try {
    await notificar({
      organizationId: p.organizationId,
      evento: c.evento,
      titulo: c.titulo,
      cuerpo: c.cuerpo,
      tipo: "warning",
      enlace: c.enlace,
      audiencia: { roles: [...ROLES_AVISO_CASO_LEGAL] },
      claveUnica: claveAvisoCasoLegal(p.caso, p.organizationId, p.registroId),
    });
  } catch (e) {
    console.error(c.marca, codigoSeguro(e));
  }
}
