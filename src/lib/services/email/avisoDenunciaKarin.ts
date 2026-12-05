import { adminDb } from "@/lib/firebaseAdmin";
import { avisarFalla } from "@/lib/services/avisoFallos";
import {
  etiquetaTipoDenuncia,
  notificarDenunciaKarinRecibida,
} from "@/lib/services/email/leyKarin";
import { fechaCorta } from "@/lib/portal/fechas";

export interface AvisoDenunciaKarin {
  organizationId: string;
  tipo: string;
  tokenSeguimiento: string;
  descripcion: string;
  anonima: boolean;
  /** Origen de la denuncia, solo para el mensaje de error: "portal" | "canal-publico". */
  canal: string;
  /** Base de la app (https://...), sin barra final. */
  appOrigin: string;
}

/**
 * Avisa a RRHH que entró una denuncia Ley Karin. Lo usan los dos canales de
 * entrada (portal del trabajador y formulario público) para que ninguno quede
 * sin aviso.
 *
 * Nunca lanza: la denuncia YA quedó guardada y el panel de RRHH la muestra. Pero
 * si no hay a quién avisar, o el correo falla, deja una alerta crítica del
 * sistema: la empresa tiene un plazo legal corriendo y no puede enterarse por
 * casualidad.
 */
export async function avisarDenunciaKarinARrhh(p: AvisoDenunciaKarin): Promise<boolean> {
  try {
    const snap = await adminDb().collection("organizaciones").doc(p.organizationId).get();
    const org = snap.exists ? snap.data() : undefined;
    const destinatario: string | null =
      (typeof org?.emailRrhh === "string" && org.emailRrhh.trim()) ||
      (typeof org?.emailContacto === "string" && org.emailContacto.trim()) ||
      (typeof org?.emailAdmin === "string" && org.emailAdmin.trim()) ||
      null;

    if (!destinatario) {
      await avisarFalla({
        origen: "ley-karin-aviso",
        titulo: "Entró una denuncia Ley Karin y no hay correo de RRHH configurado",
        detalle: [
          `Organización ${p.organizationId} · canal ${p.canal} · código ${p.tokenSeguimiento}.`,
          "Nadie fue notificado. Revisa la bandeja de Ley Karin y configura el correo de RRHH.",
        ],
        gravedad: "critica",
      });
      return false;
    }

    const r = await notificarDenunciaKarinRecibida({
      destinatario,
      empresaNombre: org?.razonSocial ?? org?.nombre ?? "tu empresa",
      tipoLabel: etiquetaTipoDenuncia(p.tipo),
      tokenSeguimiento: p.tokenSeguimiento,
      descripcion: p.descripcion.trim(),
      anonima: p.anonima,
      fecha: fechaCorta(new Date()),
      panelUrl: `${p.appOrigin}/dashboard/rrhh/ley-karin`,
    });
    if (!r.ok) throw new Error(r.error ?? "El correo no se pudo enviar.");
    return true;
  } catch (err) {
    await avisarFalla({
      origen: "ley-karin-aviso",
      titulo: "No se pudo avisar a RRHH de una denuncia Ley Karin",
      detalle: [
        `Organización ${p.organizationId} · canal ${p.canal} · código ${p.tokenSeguimiento}.`,
        err instanceof Error ? err.message : String(err),
      ],
      gravedad: "critica",
    }).catch(() => undefined);
    return false;
  }
}
