/**
 * OBRAPRO CHILE — Correo de aviso de liquidación de sueldo disponible.
 * Proveedor: Resend (mismo que `invitacion.ts` y `/api/auth/reset-password`).
 *
 * ── Por qué el adjunto es configurable ──────────────────────────────────────
 * Una liquidación contiene datos personales sensibles (RUT, remuneración,
 * previsión de salud). El correo electrónico no es un canal cifrado extremo a
 * extremo: queda en servidores intermedios, en respaldos y en el historial del
 * destinatario. Adjuntar el PDF es la costumbre en Chile y es lo que el
 * trabajador espera poder archivar, así que es el comportamiento por defecto;
 * pero la organización que prefiera el criterio más estricto de la Ley 21.719
 * puede desactivarlo con `LIQUIDACION_EMAIL_ADJUNTAR_PDF=false` y el correo
 * pasa a ser solo un aviso con enlace al portal autenticado.
 *
 * A diferencia de `invitacion.ts`, este módulo NO se traga los fallos: si el
 * correo no salió, el llamador debe saberlo para no marcar la liquidación como
 * "notificada". Prometerle a RRHH que se avisó a un trabajador que nunca
 * recibió nada es justo el defecto que se corrigió en `/api/rrhh/notificar`.
 */
import { renderCorreo } from "./plantillaCorreo";
import { enviarPorResend, remitente } from "./transporteResend";

export interface LiquidacionEmailParams {
  destinatario: string;
  trabajadorNombre: string;
  organizacionNombre: string;
  periodo: string;
  /** Alcance líquido ya formateado en CLP (ej: "$1.234.567"). */
  liquidoFormateado: string;
  /** URL del portal donde el trabajador ve y firma el documento. */
  portalUrl: string;
  codigoVerificacion: string;
  /** Bytes del PDF. Si viene y el adjunto está habilitado, se envía adjunto. */
  pdfBuffer?: Buffer;
  nombreArchivoPdf: string;
  /**
   * Para la bitácora `correos_salientes` (a qué liquidación y organización
   * corresponde el correo). Opcionales: un llamador que no los tenga manda el
   * correo igual, solo queda sin la referencia al documento.
   */
  liquidacionId?: string;
  organizationId?: string;
}

export interface EmailResult {
  ok: boolean;
  error?: string;
  messageId?: string;
  /** true si el PDF viajó adjunto; false si solo se envió el aviso con enlace. */
  adjuntoIncluido: boolean;
}

/** ¿Debe adjuntarse el PDF? Por defecto sí; `false` explícito lo desactiva. */
export function adjuntarPdfHabilitado(): boolean {
  return process.env.LIQUIDACION_EMAIL_ADJUNTAR_PDF !== "false";
}

/** Nombre legible del periodo "2026-08" → "agosto de 2026". */
export function periodoLegible(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  const idx = Number(mes) - 1;
  if (!anio || Number.isNaN(idx) || idx < 0 || idx > 11) return periodo;
  return `${meses[idx]} de ${anio}`;
}

// El nombre del trabajador y el de la organización los escribe un humano en el
// ERP. Todo lo que se interpola en el HTML pasa por `esc` (`escapeHtml`): sin
// escapar, un nombre con `<` o `"` rompe el marcado y, en el peor caso, permite
// inyectar etiquetas en el correo que reciben terceros. El texto plano
// (`buildText`) no es HTML y va sin escapar.
function buildHtml(p: LiquidacionEmailParams, conAdjunto: boolean): string {
  const periodoTexto = periodoLegible(p.periodo);
  const notaEntrega = conAdjunto
    ? "Encontrarás el detalle completo en el PDF adjunto a este correo."
    : "Por seguridad, el documento no viaja adjunto: ábrelo desde el portal con tu cuenta.";
  return renderCorreo({
    categoria: `Liquidación de sueldo · ${p.organizacionNombre}`,
    tono: "ok",
    saludo: `Hola, ${p.trabajadorNombre}`,
    titulo: `Ya está disponible tu liquidación de ${periodoTexto}`,
    parrafos: [`${notaEntrega} En el portal puedes revisarla, descargarla y dejar registrado que la recibiste conforme.`],
    filas: [
      { etiqueta: "Líquido a pagar", valor: p.liquidoFormateado },
      { etiqueta: "Código de verificación", valor: p.codigoVerificacion },
    ],
    boton: { texto: "Ver mi liquidación", url: p.portalUrl },
    nota: "El código de verificación sirve para comprobar que el documento no fue alterado: debe coincidir con el que aparece en el portal y al pie del PDF. Si detectas un error en tu liquidación, responde este correo o habla con el área de Recursos Humanos antes de firmar.",
    destinatario: p.destinatario,
    preheader: `Tu liquidación de ${periodoTexto} ya está disponible`,
  }).html;
}

function buildText(p: LiquidacionEmailParams, conAdjunto: boolean): string {
  const periodoTexto = periodoLegible(p.periodo);
  return [
    `Hola ${p.trabajadorNombre},`,
    "",
    `Ya está disponible tu liquidación de sueldo de ${periodoTexto}.`,
    `Líquido a pagar: ${p.liquidoFormateado}`,
    "",
    conAdjunto
      ? "El detalle completo va adjunto en PDF."
      : "Por seguridad el documento no va adjunto: ábrelo desde el portal con tu cuenta.",
    "",
    `Ver en el portal: ${p.portalUrl}`,
    `Código de verificación: ${p.codigoVerificacion}`,
    "",
    `Si detectas un error, habla con Recursos Humanos de ${p.organizacionNombre} antes de firmar.`,
    "",
    "— ObraPro ERP",
  ].join("\n");
}

/**
 * Envía el aviso de liquidación disponible.
 * Devuelve `ok:false` con el motivo en vez de lanzar: el llamador decide si la
 * emisión completa falla o si continúa registrando que el correo no salió.
 */
export async function enviarEmailLiquidacion(
  params: LiquidacionEmailParams,
): Promise<EmailResult> {
  const conAdjunto = adjuntarPdfHabilitado() && !!params.pdfBuffer;

  // El envío (clave, reintentos, bitácora, aviso si falla) es del transporte;
  // aquí solo se arma el mensaje. `RESEND_FROM_LIQUIDACIONES` se sigue
  // respetando si alguien la configura, con respaldo en `RESEND_FROM_EMAIL`.
  const resultado = await enviarPorResend(
    {
      from: remitente(process.env.RESEND_FROM_LIQUIDACIONES, "ObraPro <no-reply@obrapro.cl>"),
      to: params.destinatario,
      subject: `Tu liquidación de sueldo de ${periodoLegible(params.periodo)} — ${params.organizacionNombre}`,
      html: buildHtml(params, conAdjunto),
      text: buildText(params, conAdjunto),
      ...(conAdjunto && params.pdfBuffer
        ? { attachments: [{ filename: params.nombreArchivoPdf, content: params.pdfBuffer }] }
        : {}),
    },
    {
      etiqueta: "email:liquidacion",
      evento: "liquidacion_emitida",
      destinatarioTipo: "trabajador",
      organizationId: params.organizationId ?? null,
      entidadRef: params.liquidacionId ? `liquidaciones_sueldo/${params.liquidacionId}` : null,
      // Sin clave de idempotencia a propósito: re-emitir regenera el PDF, y
      // Resend rechaza (409) una misma clave con un contenido distinto. El
      // reenvío duplicado ya lo evita `liquidacionEmisionService` con
      // `notificadaEn`.
    },
  );

  return resultado.ok
    ? { ok: true, messageId: resultado.messageId, adjuntoIncluido: conAdjunto }
    : { ok: false, error: resultado.error, adjuntoIncluido: false };
}
