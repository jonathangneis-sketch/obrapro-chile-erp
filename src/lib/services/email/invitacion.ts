/**
 * Email de invitación a organización — ObraPro Chile
 * Proveedor: Resend (https://resend.com)
 *
 * Flujo:
 *  1. /api/org/invite llama sendEmailInvitacion() después de crear el doc en Firestore
 *  2. Si RESEND_API_KEY no está configurada (PENDIENTE), loguea el link y retorna ok: false
 *     — el flujo de invitación sigue funcionando, el link se muestra en la UI igual.
 *  3. Si falla el envío de email, NO rompe la respuesta (el invId y token igual se devuelven).
 */

import { formatFechaConOpciones } from "@/lib/formato";
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";

interface InvitacionEmailParams {
  destinatario: string; // email del invitado
  organizacionNombre: string;
  link: string; // /unirse?token=UUID
  expiresAt: string; // ISO string
}

interface EmailResult {
  ok: boolean;
  error?: string;
  messageId?: string;
}

/**
 * Genera el HTML del email de invitación.
 * Diseño minimalista corporativo — coherente con la identidad ObraPro.
 *
 * El nombre de la organización y el correo del invitado los escribe una
 * persona: pasan por `esc`. Los `href` del enlace llevan la URL que arma el
 * servidor y no se escapan; el texto visible del enlace sí.
 */
function buildHtml({
  destinatario,
  organizacionNombre,
  link,
  expiresAt,
}: InvitacionEmailParams): string {
  const fechaExp = formatFechaConOpciones(new Date(expiresAt), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invitación a ${esc(organizacionNombre)} — ObraPro</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:#15448C;padding:28px 36px;">
              <span style="font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.3px;">ObraPro</span>
              <span style="font-size:12px;color:#8EB4E8;margin-left:8px;font-weight:400;">Centro Operacional de Ingeniería</span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 36px 28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:0.8px;font-weight:600;">Invitación de equipo</p>
              <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;line-height:1.3;">
                Te invitaron a colaborar en<br/><span style="color:#15448C;">${esc(organizacionNombre)}</span>
              </h1>
              <p style="margin:0 0 28px;font-size:14px;color:#4B5563;line-height:1.6;">
                Haz clic en el botón para aceptar la invitación y unirte al espacio de trabajo. El enlace es válido hasta el <strong>${fechaExp}</strong>.
              </p>

              <!-- CTA -->
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="border-radius:8px;background:#15448C;">
                    <a href="${link}"
                       style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;letter-spacing:0.2px;">
                      Aceptar invitación →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0;font-size:12px;color:#9CA3AF;line-height:1.5;">
                Si no esperabas esta invitación, puedes ignorar este correo.<br/>
                También puedes copiar y pegar este enlace en tu navegador:
              </p>
              <p style="margin:6px 0 0;font-size:11px;color:#6B7280;word-break:break-all;">
                <a href="${link}" style="color:#15448C;">${esc(link)}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
              <p style="margin:0;font-size:11px;color:#9CA3AF;line-height:1.5;">
                ObraPro Chile · Plataforma de Gestión de Proyectos de Ingeniería<br/>
                Este correo fue enviado a <a href="mailto:${esc(destinatario)}" style="color:#6B7280;">${esc(destinatario)}</a>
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

/**
 * Envía el email de invitación vía Resend.
 * Si RESEND_API_KEY no está configurada o falla, retorna ok:false sin lanzar excepción.
 */
export async function sendEmailInvitacion(
  params: InvitacionEmailParams,
): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_EMAIL ?? "ObraPro <invitaciones@obrapro.cl>";

  if (!apiKey || apiKey === "PENDIENTE") {
    console.warn(
      "[email] RESEND_API_KEY no configurada — link de invitación:",
      params.link,
    );
    return { ok: false, error: "RESEND_API_KEY no configurada" };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);

    const { data, error } = await resend.emails.send({
      from,
      to: params.destinatario,
      subject: `Te invitaron a ${params.organizacionNombre} en ObraPro`,
      html: buildHtml(params),
    });

    if (error) {
      console.error("[email] Error Resend:", error);
      return { ok: false, error: error.message };
    }

    return { ok: true, messageId: data?.id };
  } catch (err) {
    console.error("[email] Excepción al enviar:", err);
    return { ok: false, error: String(err) };
  }
}
