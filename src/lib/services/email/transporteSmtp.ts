/**
 * ObraPro Chile — Envío por SMTP (alternativa gratuita a Resend sin dominio).
 *
 * ── Por qué existe (19-nov-2026) ────────────────────────────────────────────
 * Resend solo entrega a terceros desde un dominio propio verificado, y el dueño
 * todavía no tiene dominio. Sin esto, ningún trabajador recibe su liquidación.
 * Una cuenta de Gmail con «contraseña de aplicación» puede enviar por SMTP sin
 * costo (Google limita a unos cientos de destinatarios por día), con su propia
 * firma DKIM, así que los correos llegan.
 *
 * Se activa solo si están `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS`; si están, el
 * transporte único (`transporteResend.ts`) manda por aquí en vez de Resend.
 * Ninguna credencial pasa por el código: viven en las variables de Vercel.
 *
 * ── El remitente ────────────────────────────────────────────────────────────
 * Gmail reescribe el remitente a la cuenta autenticada. Por eso se conserva el
 * NOMBRE visible que pidió cada módulo («ObraPro RRHH») y se cambia la
 * dirección por la de la cuenta (`SMTP_FROM` o `SMTP_USER`).
 */
import type { MotivoFalloCorreo } from "./tiposCorreo";

const SENTINEL = "PENDIENTE";

export interface ConfigSmtp {
  host: string;
  port: number;
  /** TLS directo (465). Con 587 se usa STARTTLS. */
  secure: boolean;
  user: string;
  pass: string;
  /** Dirección que va en el remitente. */
  direccion: string;
}

const usable = (v: string | undefined): v is string =>
  typeof v === "string" && v.trim().length > 0 && v !== SENTINEL;

/** Configuración SMTP desde el entorno, o `null` si no está completa. */
export function configSmtp(): ConfigSmtp | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!usable(host) || !usable(user) || !usable(pass)) return null;
  const puerto = Number(process.env.SMTP_PORT ?? "465");
  const port = Number.isInteger(puerto) && puerto > 0 ? puerto : 465;
  const direccion = usable(process.env.SMTP_FROM) ? process.env.SMTP_FROM.trim() : user.trim();
  return { host: host.trim(), port, secure: port === 465, user: user.trim(), pass, direccion };
}

/** `ObraPro RRHH <rrhh@obrapro.cl>` + `cuenta@gmail.com` → `ObraPro RRHH <cuenta@gmail.com>`. */
export function remitenteSmtp(fromPedido: string, direccion: string): string {
  const m = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(fromPedido);
  const nombre = (m?.[1] ?? "").trim() || "ObraPro";
  const limpio = nombre.replace(/["<>\r\n]/g, "");
  return `${limpio} <${direccion}>`;
}

interface ErrorSmtp {
  code?: string;
  responseCode?: number;
  message?: string;
}

/**
 * Clasifica un error de nodemailer.
 *  - Credenciales (EAUTH, 535): permanente, con su propio motivo, porque la
 *    solución es distinta (revisar la contraseña de aplicación).
 *  - Conexión, tiempo, 4xx: transitorio.
 *  - 5xx y el resto: rechazo permanente.
 */
export function clasificarErrorSmtp(err: unknown): {
  motivo: MotivoFalloCorreo;
  transitorio: boolean;
} {
  const e = (typeof err === "object" && err !== null ? err : {}) as ErrorSmtp;
  const codigo = e.code ?? "";
  const respuesta = e.responseCode ?? 0;
  if (codigo === "EAUTH" || respuesta === 535 || respuesta === 534) {
    return { motivo: "credencial_invalida", transitorio: false };
  }
  if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ECONNRESET"].includes(codigo)) {
    return { motivo: "error_proveedor", transitorio: true };
  }
  if (respuesta >= 400 && respuesta < 500) {
    return { motivo: "error_proveedor", transitorio: true };
  }
  return { motivo: "rechazado", transitorio: false };
}

export interface MensajeSmtp {
  from: string;
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  /** Dirección a la que llegan las respuestas (Reply-To). */
  replyTo?: string;
  attachments?: { filename: string; content: Buffer | string }[];
}

/** Un intento de envío. Lanza el error de nodemailer tal cual si falla. */
export async function enviarUnaVezPorSmtp(
  cfg: ConfigSmtp,
  mensaje: MensajeSmtp,
): Promise<{ messageId?: string }> {
  const nodemailer = await import("nodemailer");
  const transporte = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  const info = await transporte.sendMail({
    from: remitenteSmtp(mensaje.from, cfg.direccion),
    to: mensaje.to,
    subject: mensaje.subject,
    ...(mensaje.html !== undefined ? { html: mensaje.html } : {}),
    ...(mensaje.text !== undefined ? { text: mensaje.text } : {}),
    ...(mensaje.replyTo ? { replyTo: mensaje.replyTo } : {}),
    ...(mensaje.attachments ? { attachments: mensaje.attachments } : {}),
  });
  return { messageId: typeof info?.messageId === "string" ? info.messageId : undefined };
}
