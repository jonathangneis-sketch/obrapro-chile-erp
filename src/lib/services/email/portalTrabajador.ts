/**
 * OBRAPRO CHILE — Correo de activación de la cuenta del Portal del Trabajador.
 * Proveedor: Resend (mismo que `invitacion.ts` y `liquidacion.ts`).
 *
 * El enlace que viaja aquí es un link de establecimiento de contraseña generado
 * por Firebase Auth (`generatePasswordResetLink`), de un solo uso y con
 * caducidad propia del proveedor. Nunca se envía una contraseña en el correo:
 * una contraseña escrita en un email queda para siempre en la bandeja del
 * destinatario y en los respaldos del servidor de correo.
 */
import { renderCorreo } from "./plantillaCorreo";
import { enviarPorResend, remitente } from "./transporteResend";

export interface PortalInviteEmailParams {
  destinatario: string;
  trabajadorNombre: string;
  organizacionNombre: string;
  /** Link de Firebase Auth para definir la contraseña. */
  link: string;
  portalUrl: string;
}

export interface EmailResult {
  ok: boolean;
  error?: string;
  messageId?: string;
}

function buildHtml(p: PortalInviteEmailParams): string {
  return renderCorreo({
    categoria: "Portal del Trabajador · Activación de cuenta",
    tono: "info",
    saludo: `Hola, ${p.trabajadorNombre}`,
    titulo: `${p.organizacionNombre} te habilitó tu portal`,
    parrafos: [
      "Desde el Portal del Trabajador puedes revisar y descargar tus liquidaciones de sueldo, consultar tus datos y dejar registrado que recibiste tus documentos conforme. Define tu contraseña para entrar:",
    ],
    boton: { texto: "Crear mi contraseña", url: p.link },
    enlaces: [{ texto: "Entrar al portal", url: p.portalUrl }],
    nota: "Una vez definida, entra al portal con tu RUT y esa contraseña. El enlace de arriba es de un solo uso y caduca: si expira, pídele a Recursos Humanos que restablezca tu clave. Tu cuenta del portal es personal: solo da acceso a TUS documentos, no a información de la empresa ni de otros trabajadores. Si no esperabas este correo, ignóralo y avisa a Recursos Humanos.",
    destinatario: p.destinatario,
    preheader: `${p.organizacionNombre} te habilitó el Portal del Trabajador`,
  }).html;
}

export async function enviarEmailInvitacionPortal(
  params: PortalInviteEmailParams,
): Promise<EmailResult> {
  const resultado = await enviarPorResend(
    {
      from: remitente(process.env.RESEND_FROM_LIQUIDACIONES, "ObraPro <no-reply@obrapro.cl>"),
      to: params.destinatario,
      subject: `Activa tu Portal del Trabajador — ${params.organizacionNombre}`,
      html: buildHtml(params),
      text: [
        `Hola ${params.trabajadorNombre},`,
        "",
        `${params.organizacionNombre} habilitó tu Portal del Trabajador en ObraPro.`,
        "Define tu contraseña aquí (enlace de un solo uso):",
        params.link,
        "",
        `Luego entra en: ${params.portalUrl}`,
      ].join("\n"),
    },
    {
      etiqueta: "email:portal",
      evento: "portal_invitacion",
      destinatarioTipo: "trabajador",
    },
  );

  return resultado.ok
    ? { ok: true, messageId: resultado.messageId }
    : { ok: false, error: resultado.error };
}
