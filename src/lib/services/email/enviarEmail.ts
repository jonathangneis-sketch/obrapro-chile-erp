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
      from: remitente(opciones.remitente, "ObraPro RRHH <rrhh@obrapro.cl>"),
      to: destinatario,
      subject: asunto,
      html,
    },
    {
      etiqueta,
      evento: opciones.evento ?? etiqueta,
      destinatarioTipo: opciones.destinatarioTipo,
      organizationId: opciones.organizationId,
      entidadRef: opciones.entidadRef,
    },
  );

  return resultado.ok
    ? { ok: true, messageId: resultado.messageId }
    : { ok: false, error: resultado.error };
}
