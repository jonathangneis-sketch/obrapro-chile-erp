/**
 * OBRAPRO CHILE — Envío de correo (fachada de uso general).
 *
 * Es la forma corta de mandar un correo simple (asunto + HTML) y conserva la
 * firma que ya usaban las denuncias, los avisos de RR.HH. y el acceso al panel:
 * si no hay `RESEND_API_KEY` NO se lanza una excepción, se devuelve `ok: false`
 * para que el flujo que llama no se caiga por un problema del proveedor.
 *
 * Lo que cambió el 18-nov-2026: por debajo ya no habla con Resend, delega en
 * `transporteResend.ts` — la puerta única donde viven los reintentos, la
 * clasificación del error, la bitácora `correos_salientes` y el aviso a
 * `ALERTAS_EMAIL` cuando un correo no sale. El `etiqueta` que ya se pasaba
 * sigue yendo a los logs, y el `evento` nuevo es el que queda en la bitácora.
 */
import {
  enviarPorResend,
  remitente,
  type ContextoCorreo,
} from "./transporteResend";

export interface ResultadoEmail {
  ok: boolean;
  error?: string;
  messageId?: string;
}

export interface OpcionesEnvio {
  /** Evento del inventario de notificaciones, p. ej. "denuncia_karin". */
  evento?: string;
  destinatarioTipo?: ContextoCorreo["destinatarioTipo"];
  organizationId?: string | null;
  /** Documento que originó el correo, p. ej. "denuncias_karin/abc". */
  entidadRef?: string | null;
  /** Remitente distinto del configurado (casi nunca hace falta). */
  remitente?: string;
  /** Evita duplicados si el mismo aviso se dispara dos veces (ver `claveDelDia`). */
  claveIdempotencia?: string | null;
  /** Versión en texto plano. Si no se pasa, se deriva del HTML. */
  texto?: string;
}

/**
 * Texto plano a partir del HTML de la plantilla: los correos que solo traen
 * HTML se entregan peor (filtros de spam) y se leen mal con lectores de
 * pantalla. Es una conversión simple, suficiente para nuestro propio HTML.
 */
export function textoDesdeHtml(html: string): string {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<div[^>]*display:none[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, url: string, txt: string) => {
      const t = txt.replace(/<[^>]+>/g, "").trim();
      return t && !t.includes(url) ? `${t} (${url.replace(/&amp;/g, "&")})` : url.replace(/&amp;/g, "&");
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h1|h2|h3|tr|li|table|div)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&#8250;|&rarr;|&#10003;|&#10005;|&#9679;|&#8199;|&#65279;|&#847;/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join("\n")
    .trim();
}

export async function enviarEmail(
  destinatario: string,
  asunto: string,
  html: string,
  etiqueta = "email",
  opciones: OpcionesEnvio = {},
): Promise<ResultadoEmail> {
  const resultado = await enviarPorResend(
    {
      from: remitente(opciones.remitente, "OBRA PRO RR.HH. <rrhh@obrapro.cl>"),
      to: destinatario,
      subject: asunto,
      html,
      text: opciones.texto ?? textoDesdeHtml(html),
    },
    {
      etiqueta,
      evento: opciones.evento ?? etiqueta,
      destinatarioTipo: opciones.destinatarioTipo,
      organizationId: opciones.organizationId,
      entidadRef: opciones.entidadRef,
      claveIdempotencia: opciones.claveIdempotencia ?? null,
    },
  );

  return resultado.ok
    ? { ok: true, messageId: resultado.messageId }
    : { ok: false, error: resultado.error };
}
