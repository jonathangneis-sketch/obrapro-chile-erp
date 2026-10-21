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

function esc(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(p: PortalInviteEmailParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Activa tu Portal del Trabajador — ${esc(p.organizacionNombre)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

          <tr>
            <td style="background:#0F2A4A;padding:28px 36px;">
              <span style="font-size:20px;font-weight:700;color:#FFFFFF;">ObraPro</span>
              <span style="font-size:12px;color:#8FA3BE;margin-left:8px;">Portal del Trabajador</span>
            </td>
          </tr>

          <tr>
            <td style="padding:36px 36px 28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:0.8px;font-weight:600;">Activación de cuenta</p>
              <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;line-height:1.3;">
                Hola ${esc(p.trabajadorNombre)},<br/>${esc(p.organizacionNombre)} te habilitó tu portal
              </h1>
              <p style="margin:0 0 24px;font-size:14px;color:#4B5563;line-height:1.6;">
                Desde el Portal del Trabajador puedes revisar y descargar tus liquidaciones de sueldo,
                consultar tus datos y dejar registrado que recibiste tus documentos conforme.
                Define tu contraseña para entrar:
              </p>

              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="border-radius:8px;background:#2563EB;">
                    <a href="${esc(p.link)}"
                       style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;">
                      Crear mi contraseña →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0;font-size:12px;color:#6B7280;line-height:1.6;">
                Una vez definida, entra en <a href="${esc(p.portalUrl)}" style="color:#2563EB;">${esc(p.portalUrl)}</a>
                con tu RUT y esa contraseña. El enlace de arriba es de un solo uso y caduca:
                si expira, pídele a Recursos Humanos que restablezca tu clave.
              </p>
              <p style="margin:16px 0 0;font-size:12px;color:#9CA3AF;line-height:1.6;">
                Tu cuenta del portal es personal: solo da acceso a TUS documentos, no a información de la
                empresa ni de otros trabajadores. Si no esperabas este correo, ignóralo y avisa a Recursos Humanos.
              </p>
            </td>
          </tr>

          <tr>
            <td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
              <p style="margin:0;font-size:11px;color:#9CA3AF;line-height:1.5;">
                ${esc(p.organizacionNombre)} · Portal desarrollado con ObraPro ERP<br/>
                Enviado a ${esc(p.destinatario)}
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function enviarEmailInvitacionPortal(
  params: PortalInviteEmailParams,
): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_LIQUIDACIONES ??
    process.env.RESEND_FROM_EMAIL ??
    "ObraPro <no-reply@obrapro.cl>";

  if (!apiKey || apiKey === "PENDIENTE") {
    console.warn(
      "[email:portal] RESEND_API_KEY no configurada — no se envió invitación a",
      params.destinatario,
    );
    return {
      ok: false,
      error: "RESEND_API_KEY no configurada: no se envió ningún correo.",
    };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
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
    });

    if (error) {
      console.error("[email:portal] Error Resend:", error);
      return { ok: false, error: error.message };
    }
    return { ok: true, messageId: data?.id };
  } catch (err) {
    console.error("[email:portal] Excepción al enviar:", err);
    return { ok: false, error: String(err) };
  }
}
