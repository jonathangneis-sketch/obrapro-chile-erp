/**
 * Aviso al administrador cuando un integrante no reconoce un inicio de sesión
 * (botones «No fui yo» y «Avisar al administrador» del correo «¿Fuiste tú?»).
 *
 * Deja una notificación en la campana para los roles de administración (sin
 * datos sensibles en el cuerpo, como pide la regla de notificaciones) y manda
 * un correo al administrador de la organización, salvo que el administrador
 * sea la misma persona que reportó el acceso.
 */
import { notificar } from "@/lib/services/notificaciones/notificar";
import { correoAdministradorOrganizacion } from "@/lib/services/email/adminOrganizacion";
import { enviarPorResend, remitente } from "@/lib/services/email/transporteResend";
import { renderCorreo } from "@/lib/services/email/plantillaCorreo";
import { fechaHoraAviso } from "@/lib/services/email/avisoInicioSesion";
import { seguridadCuentaRepository, type AvisoInicioSesion } from "@/lib/repositories/SeguridadCuentaRepository";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export interface DatosAvisoAdministrador {
  avisoId: string;
  aviso: AvisoInicioSesion;
  /** `true` si la persona ya cerró sus sesiones desde el correo. */
  protegida: boolean;
}

/** Devuelve `true` si llegó a alguien (campana o correo). Nunca lanza. */
export async function avisarAdministradoresAccesoNoReconocido(d: DatosAvisoAdministrador): Promise<boolean> {
  const orgId = d.aviso.organizationId;
  if (!orgId) return false;
  const quien = d.aviso.email ?? "Un integrante";
  let llego = false;

  try {
    const r = await notificar({
      organizationId: orgId,
      evento: "acceso_no_reconocido",
      tipo: "warning",
      titulo: "Inicio de sesión no reconocido",
      cuerpo: d.protegida
        ? `${quien} no reconoció un inicio de sesión en su cuenta y ya cerró sus sesiones.`
        : `${quien} no reconoció un inicio de sesión en su cuenta y pidió avisarte.`,
      enlace: "/dashboard/configuracion/usuarios",
      audiencia: { roles: ["SUPER_ADMIN", "ADMIN"] },
      claveUnica: `acceso_no_reconocido:${d.avisoId}:${d.protegida ? "protegida" : "aviso"}`,
    });
    llego = r.creada;
  } catch (err) {
    console.error("[accesoNoReconocido] No se pudo crear la notificación:", err);
  }

  try {
    const org = await seguridadCuentaRepository.organizacion(orgId);
    // Sin quien reporta: si es administrador, que el correo le llegue a OTRO administrador.
    const miembros =
      org?.members && typeof org.members === "object"
        ? Object.fromEntries(Object.entries(org.members as Record<string, unknown>).filter(([uid]) => uid !== d.aviso.uid))
        : undefined;
    const admin = org ? await correoAdministradorOrganizacion(orgId, miembros) : null;
    if (admin && admin.toLowerCase() !== (d.aviso.email ?? "").toLowerCase()) {
      const origen = origenPublicoApp();
      const fecha = d.aviso.creadoEl ? new Date(d.aviso.creadoEl) : new Date();
      const correo = renderCorreo({
        categoria: "Seguridad de tu organización",
        iconoCategoria: "escudo",
        tono: "critico",
        titulo: "Acceso no reconocido",
        subtitulo: org?.nombre ? `En una cuenta de **${org.nombre}**` : "En una cuenta de tu organización",
        parrafos: [
          d.protegida
            ? `**${quien}** indicó que no reconoce un inicio de sesión en su cuenta. Ya cerramos todas sus sesiones y le pedimos crear una contraseña nueva.`
            : `**${quien}** indicó que no reconoce un inicio de sesión en su cuenta y pidió avisarte.`,
          "Te sugerimos revisar los permisos de esta persona y, si hace falta, conversar con ella para confirmar que recuperó el acceso.",
        ],
        filas: [
          { etiqueta: "Cuenta", valor: quien, icono: "cuenta" },
          { etiqueta: "Dispositivo", valor: d.aviso.dispositivo || "No identificado", icono: "computador" },
          { etiqueta: "Ubicación aproximada", valor: d.aviso.ubicacion ?? "No disponible", icono: "ubicacion" },
          { etiqueta: "Fecha y hora", valor: fechaHoraAviso(fecha), icono: "fecha" },
        ],
        boton: { texto: "Revisar usuarios", url: `${origen}/dashboard/configuracion/usuarios` },
        preheader: `${quien} no reconoce un inicio de sesión`,
        origen,
      });
      const r = await enviarPorResend(
        {
          from: remitente(process.env.RESEND_FROM_SEGURIDAD),
          to: admin,
          subject: `Acceso no reconocido en una cuenta de ${org?.nombre ?? "tu organización"}`,
          html: correo.html,
          text: correo.texto,
        },
        {
          etiqueta: "email:acceso-no-reconocido",
          evento: "acceso_no_reconocido",
          destinatarioTipo: "usuario",
          organizationId: orgId,
          entidadRef: `avisos_inicio_sesion/${d.avisoId}`,
          claveIdempotencia: `acceso-no-reconocido/${d.avisoId}/${d.protegida ? "p" : "a"}`,
        },
      );
      llego = llego || r.ok;
    }
  } catch (err) {
    console.error("[accesoNoReconocido] No se pudo avisar por correo:", err);
  }
  return llego;
}
