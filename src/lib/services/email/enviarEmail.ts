/**
 * OBRAPRO CHILE — Envío de correo (base compartida).
 *
 * Un solo lugar que sabe cómo se manda un correo: si no hay `RESEND_API_KEY`,
 * NO se lanza una excepción — se avisa por log y se devuelve `ok: false`, para
 * que el flujo que llama (una denuncia, una firma, un aviso) no se caiga por
 * un problema del proveedor de correo.
 *
 * El aviso va en el log a propósito: un correo que no sale tiene que quedar
 * registrado, no desaparecer en silencio.
 */
export interface ResultadoEmail {
  ok: boolean;
  error?: string;
  messageId?: string;
}

export async function enviarEmail(
  destinatario: string,
  asunto: string,
  html: string,
  etiqueta = "email",
): Promise<ResultadoEmail> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_EMAIL ?? "ObraPro RRHH <rrhh@obrapro.cl>";

  if (!apiKey || apiKey === "PENDIENTE") {
    console.warn(
      `[${etiqueta}] RESEND_API_KEY no configurada — asunto:`,
      asunto,
      "para:",
      destinatario,
    );
    return { ok: false, error: "RESEND_API_KEY no configurada" };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: destinatario,
      subject: asunto,
      html,
    });
    if (error) {
      console.error(`[${etiqueta}] Error Resend:`, error);
      return { ok: false, error: error.message };
    }
    return { ok: true, messageId: data?.id };
  } catch (err) {
    console.error(`[${etiqueta}] Excepción:`, err);
    return { ok: false, error: String(err) };
  }
}
