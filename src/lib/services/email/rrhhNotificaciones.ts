/**
 * OBRAPRO CHILE — Servicio de notificaciones por email (RRHH)
 *
 * Usa Resend (ya cableado en el proyecto) para enviar avisos a los trabajadores
 * cuando:
 *  - Se emite una nueva liquidación de sueldo
 *  - Un contrato queda disponible para firmar
 *  - Se aprueba una solicitud de vacaciones
 *  - Cualquier documento laboral se genera o modifica
 *
 * Si RESEND_API_KEY no está configurada, loguea el aviso y retorna ok: false
 * sin lanzar excepción — el flujo de RRHH continúa aunque el correo falle.
 */

interface NotificacionLiquidacionParams {
  destinatario: string;
  nombreTrabajador: string;
  periodo: string;
  alcanceLiquido: number;
  portalUrl: string;
}

interface NotificacionDocumentoParams {
  destinatario: string;
  nombreTrabajador: string;
  tipoDocumento: string;
  empresaNombre: string;
  portalUrl: string;
}

interface NotificacionVacacionesParams {
  destinatario: string;
  nombreTrabajador: string;
  fechaInicio: string;
  fechaFin: string;
  diasHabiles: number;
  saldoRestante: number;
  comprobanteUrl: string;
}

interface NotificacionVacacionesRechazadasParams {
  destinatario: string;
  nombreTrabajador: string;
  fechaInicio: string;
  fechaFin: string;
  diasHabiles: number;
  motivo?: string;
  portalUrl: string;
}

interface EmailResult {
  ok: boolean;
  error?: string;
  messageId?: string;
}

/* ── Generadores de HTML ──────────────────────────────────────────────────── */

function htmlLiquidacion({ nombreTrabajador, periodo, alcanceLiquido, portalUrl }: NotificacionLiquidacionParams): string {
  const fmt = (n: number) => n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Tu liquidación está lista — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Liquidación disponible</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;">Tu liquidación de sueldo del periodo <strong>${periodo}</strong> ya está disponible en el portal.</p>
        <div style="background:#F0FDF4;border:1px solid #22C55E;border-radius:8px;padding:16px;margin-bottom:24px;text-align:center;">
          <p style="margin:0;font-size:13px;color:#16A34A;font-weight:600;">Alcance Líquido</p>
          <p style="margin:4px 0 0;font-size:28px;font-weight:700;color:#15803D;">${fmt(alcanceLiquido)}</p>
        </div>
        <p style="margin:0 0 24px;font-size:14px;color:#4B5563;">Ingresa al portal para revisar el detalle y firmar electrónicamente tu liquidación.</p>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Ver mi liquidación →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function htmlDocumentoParaFirmar({ nombreTrabajador, tipoDocumento, empresaNombre, portalUrl }: NotificacionDocumentoParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Documento para firmar — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Documento pendiente</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;"><strong>${empresaNombre}</strong> ha generado un <strong>${tipoDocumento}</strong> que requiere tu firma electrónica.</p>
        <div style="background:#FFF7ED;border:1px solid #F59E0B;border-radius:8px;padding:16px;margin-bottom:24px;">
          <p style="margin:0;font-size:13px;color:#B45309;font-weight:600;">⚠ Acción requerida</p>
          <p style="margin:4px 0 0;font-size:13px;color:#92400E;">Revisa el documento y firma con tu PIN de firma electrónica antes de la fecha indicada.</p>
        </div>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Firmar documento →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function htmlVacacionesAprobadas({ nombreTrabajador, fechaInicio, fechaFin, diasHabiles, saldoRestante, comprobanteUrl }: NotificacionVacacionesParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Vacaciones aprobadas — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Vacaciones aprobadas ✓</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;">Tu solicitud de feriado legal ha sido <strong style="color:#16A34A">aprobada</strong>.</p>
        <div style="background:#F0FDF4;border:1px solid #22C55E;border-radius:8px;padding:16px;margin-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:13px;color:#16A34A;font-weight:600;">Período:</td><td style="font-size:13px;color:#15803D;text-align:right;font-weight:700;">${fechaInicio} → ${fechaFin}</td></tr>
            <tr><td style="font-size:13px;color:#16A34A;font-weight:600;padding-top:8px;">Días hábiles:</td><td style="font-size:13px;color:#15803D;text-align:right;font-weight:700;padding-top:8px;">${diasHabiles} días</td></tr>
            <tr><td style="font-size:13px;color:#16A34A;font-weight:600;padding-top:8px;">Saldo restante:</td><td style="font-size:13px;color:#15803D;text-align:right;font-weight:700;padding-top:8px;">${saldoRestante} días disponibles</td></tr>
          </table>
        </div>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${comprobanteUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Descargar comprobante →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function htmlVacacionesRechazadas({
  nombreTrabajador,
  fechaInicio,
  fechaFin,
  diasHabiles,
  motivo,
  portalUrl,
}: NotificacionVacacionesRechazadasParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Solicitud de vacaciones rechazada — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Solicitud de feriado legal</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;">Tu solicitud de feriado legal fue <strong style="color:#B91C1C">rechazada</strong>. Tu saldo de días disponibles no se vio afectado.</p>
        <div style="background:#FEF2F2;border:1px solid #EF4444;border-radius:8px;padding:16px;margin-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:13px;color:#B91C1C;font-weight:600;">Período solicitado:</td><td style="font-size:13px;color:#991B1B;text-align:right;font-weight:700;">${fechaInicio} → ${fechaFin}</td></tr>
            <tr><td style="font-size:13px;color:#B91C1C;font-weight:600;padding-top:8px;">Días hábiles:</td><td style="font-size:13px;color:#991B1B;text-align:right;font-weight:700;padding-top:8px;">${diasHabiles} días</td></tr>
          </table>
          ${motivo ? `<p style="margin:12px 0 0;font-size:13px;color:#991B1B;white-space:pre-wrap;"><strong>Motivo:</strong> ${motivo}</p>` : ""}
        </div>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Ver en el portal →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/* ── Función de envío base ────────────────────────────────────────────────── */

async function enviar(destinatario: string, asunto: string, html: string): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from   = process.env.RESEND_FROM_EMAIL ?? "ObraPro RRHH <rrhh@obrapro.cl>";

  if (!apiKey || apiKey === "PENDIENTE") {
    console.warn("[rrhhEmail] RESEND_API_KEY no configurada — asunto:", asunto, "para:", destinatario);
    return { ok: false, error: "RESEND_API_KEY no configurada" };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({ from, to: destinatario, subject: asunto, html });
    if (error) { console.error("[rrhhEmail] Error Resend:", error); return { ok: false, error: error.message }; }
    return { ok: true, messageId: data?.id };
  } catch (err) {
    console.error("[rrhhEmail] Excepción:", err);
    return { ok: false, error: String(err) };
  }
}

/* ── Funciones públicas ───────────────────────────────────────────────────── */

export async function notificarLiquidacion(params: NotificacionLiquidacionParams): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Tu liquidación de ${params.periodo} está disponible — ObraPro`,
    htmlLiquidacion(params),
  );
}

export async function notificarDocumentoParaFirmar(params: NotificacionDocumentoParams): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `${params.tipoDocumento} pendiente de firma — ObraPro`,
    htmlDocumentoParaFirmar(params),
  );
}

export async function notificarVacacionesAprobadas(params: NotificacionVacacionesParams): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    "Tu solicitud de vacaciones fue aprobada — ObraPro",
    htmlVacacionesAprobadas(params),
  );
}

export async function notificarVacacionesRechazadas(
  params: NotificacionVacacionesRechazadasParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    "Tu solicitud de vacaciones fue rechazada — ObraPro",
    htmlVacacionesRechazadas(params),
  );
}

/* ── Notificación de vencimientos al empleador ────────────────────────────── */

export interface AlertaResumenEmail {
  trabajadorNombre: string;
  rut: string;
  tipo: string;
  detalle: string;
  diasRestantes: number | null;
  nivel: string;
  accionSugerida: string;
}

export interface NotificacionVencimientosEmpleadorParams {
  /** Correo del responsable RRHH de la organización. */
  destinatario: string;
  /** Nombre de la organización/empresa, para el encabezado del correo. */
  empresaNombre: string;
  /** Alertas filtradas (solo crítico/urgente/vencido) a incluir en el resumen. */
  alertas: AlertaResumenEmail[];
  /** URL del panel de vencimientos en ObraPro. */
  panelUrl: string;
}

function htmlVencimientosEmpleador({
  empresaNombre,
  alertas,
  panelUrl,
}: NotificacionVencimientosEmpleadorParams): string {
  const nivelColor: Record<string, string> = {
    vencido:  "#EF4444",
    critico:  "#F97316",
    urgente:  "#EAB308",
    proximo:  "#3B82F6",
  };
  const nivelLabel: Record<string, string> = {
    vencido:  "VENCIDO",
    critico:  "CRÍTICO",
    urgente:  "URGENTE",
    proximo:  "PRÓXIMO",
  };

  const filas = alertas.map((a) => {
    const color = nivelColor[a.nivel] ?? "#6B7280";
    const label = nivelLabel[a.nivel] ?? a.nivel.toUpperCase();
    const dias  = a.diasRestantes === null
      ? "—"
      : a.diasRestantes < 0
        ? `Venció hace ${Math.abs(a.diasRestantes)} días`
        : `${a.diasRestantes} días`;
    return `<tr style="border-bottom:1px solid #E5E7EB;">
      <td style="padding:10px 8px;font-size:13px;color:#111827;font-weight:600;">${a.trabajadorNombre}</td>
      <td style="padding:10px 8px;font-size:12px;color:#6B7280;">${a.rut}</td>
      <td style="padding:10px 8px;font-size:12px;color:#374151;">${a.detalle}</td>
      <td style="padding:10px 8px;font-size:12px;font-weight:700;color:${color};">${label}</td>
      <td style="padding:10px 8px;font-size:12px;color:#374151;">${dias}</td>
      <td style="padding:10px 8px;font-size:12px;color:#6B7280;">${a.accionSugerida}</td>
    </tr>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Alertas RRHH — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="680" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Alertas de Vencimientos RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Resumen diario · ${new Date().toLocaleDateString("es-CL")}</p>
        <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#111827;">Alertas pendientes en ${empresaNombre}</h1>
        <p style="margin:0 0 24px;font-size:14px;color:#4B5563;line-height:1.6;">
          Se detectaron <strong>${alertas.length} alerta${alertas.length === 1 ? "" : "s"}</strong> que requieren atención hoy.
          Actúa antes de que venzan para evitar infracciones laborales y sanciones de la Dirección del Trabajo.
        </p>
        <div style="overflow-x:auto;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;">
            <thead>
              <tr style="background:#F9FAFB;">
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">Trabajador</th>
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">RUT</th>
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">Alerta</th>
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">Nivel</th>
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">Plazo</th>
                <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#6B7280;text-align:left;text-transform:uppercase;letter-spacing:.6px;">Acción</th>
              </tr>
            </thead>
            <tbody>${filas}</tbody>
          </table>
        </div>
        <div style="margin-top:28px;">
          <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
            <a href="${panelUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Ver panel completo →</a>
          </td></tr></table>
        </div>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Este aviso se envía diariamente de forma automática. Para desactivarlo, contacta al administrador de tu organización.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Envía un resumen de alertas críticas de vencimiento al responsable de RRHH.
 *
 * Llamado exclusivamente por el cron `/api/cron/vencimientos-rrhh`. Si no hay
 * alertas de nivel crítico o urgente, NO envía correo para no generar ruido.
 */
export async function notificarVencimientosEmpleador(
  params: NotificacionVencimientosEmpleadorParams,
): Promise<EmailResult> {
  if (params.alertas.length === 0) {
    return { ok: true, messageId: "no-alertas" };
  }
  return enviar(
    params.destinatario,
    `⚠ ${params.alertas.length} alerta${params.alertas.length === 1 ? "" : "s"} RRHH pendiente${params.alertas.length === 1 ? "" : "s"} — ${params.empresaNombre}`,
    htmlVencimientosEmpleador(params),
  );
}

/* ── Derechos ARCOP (Ley 21.719) ───────────────────────────────────────────── */

export interface NotificacionSolicitudArcopRecibidaParams {
  /** Correo del responsable RRHH de la organización (Responsable del Tratamiento). */
  destinatario: string;
  empresaNombre: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  /** Etiqueta ya resuelta con `LABEL_DERECHO` — "Rectificación" u "Oposición". */
  derechoLabel: string;
  detalle: string;
  /** Fecha límite legal, ya formateada ("dd-mm-aaaa"). */
  fechaLimiteTexto: string;
  panelUrl: string;
}

export interface NotificacionSolicitudArcopResueltaParams {
  destinatario: string;
  nombreTrabajador: string;
  derechoLabel: string;
  /** `true` si RRHH la acogió, `false` si la rechazó — cambia el tono del correo. */
  acogida: boolean;
  respuesta: string;
  portalUrl: string;
}

function htmlSolicitudArcopRecibida({
  empresaNombre,
  trabajadorNombre,
  trabajadorRut,
  derechoLabel,
  detalle,
  fechaLimiteTexto,
  panelUrl,
}: NotificacionSolicitudArcopRecibidaParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Nueva solicitud de derechos ARCOP — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Ley 21.719 · Datos Personales</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Nueva solicitud de ${derechoLabel}</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Un trabajador de ${empresaNombre} ejerció un derecho ARCOP</h1>
        <p style="margin:0 0 4px;font-size:14px;color:#111827;font-weight:600;">${trabajadorNombre} <span style="color:#6B7280;font-weight:400;">(${trabajadorRut})</span></p>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;white-space:pre-wrap;">${detalle}</p>
        <div style="background:#FFF7ED;border:1px solid #F59E0B;border-radius:8px;padding:16px;margin-bottom:24px;">
          <p style="margin:0;font-size:13px;color:#B45309;font-weight:600;">⚠ Plazo legal</p>
          <p style="margin:4px 0 0;font-size:13px;color:#92400E;">Debes responder antes del <strong>${fechaLimiteTexto}</strong> (30 días corridos, Ley 21.719). ${empresaNombre} es el Responsable del Tratamiento — la decisión es tuya, ObraPro solo la registra.</p>
        </div>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${panelUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Revisar solicitud →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function htmlSolicitudArcopResuelta({
  nombreTrabajador,
  derechoLabel,
  acogida,
  respuesta,
  portalUrl,
}: NotificacionSolicitudArcopResueltaParams): string {
  const colorFondo = acogida ? "#F0FDF4" : "#FEF2F2";
  const colorBorde = acogida ? "#22C55E" : "#EF4444";
  const colorTexto = acogida ? "#15803D" : "#B91C1C";
  const estadoLabel = acogida ? "Acogida" : "Rechazada";
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Respuesta a tu solicitud — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Tu solicitud de ${derechoLabel} fue respondida</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <div style="background:${colorFondo};border:1px solid ${colorBorde};border-radius:8px;padding:16px;margin-bottom:20px;">
          <p style="margin:0;font-size:13px;color:${colorTexto};font-weight:700;">${estadoLabel}</p>
          <p style="margin:8px 0 0;font-size:14px;color:#374151;line-height:1.6;white-space:pre-wrap;">${respuesta}</p>
        </div>
        <p style="margin:0 0 24px;font-size:13px;color:#6B7280;line-height:1.6;">Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia de Protección de Datos Personales.</p>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Ver en el portal →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Avisa al responsable RRHH que un trabajador presentó una solicitud de
 * Rectificación u Oposición. Se dispara desde `POST /api/portal/derechos-arcop`
 * apenas se crea el registro — el plazo de 30 días corre desde ese instante,
 * así que RRHH necesita enterarse de inmediato, no en el resumen del cron.
 */
export async function notificarSolicitudArcopRecibida(
  params: NotificacionSolicitudArcopRecibidaParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Nueva solicitud de ${params.derechoLabel} — ${params.trabajadorNombre}`,
    htmlSolicitudArcopRecibida(params),
  );
}

/**
 * Avisa al trabajador que su solicitud fue resuelta (acogida o rechazada).
 * Se dispara desde `PATCH /api/rrhh/derechos-arcop/[id]` al responder.
 */
export async function notificarSolicitudArcopResuelta(
  params: NotificacionSolicitudArcopResueltaParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Tu solicitud de ${params.derechoLabel} fue respondida — ObraPro`,
    htmlSolicitudArcopResuelta(params),
  );
}

/* ── Finiquito ─────────────────────────────────────────────────────────────── */

export interface NotificacionFiniquitoParams {
  destinatario: string;
  nombreTrabajador: string;
  empresaNombre: string;
  /** Fecha efectiva de término (Art. 162 CT). */
  fechaTermino: string;
  /** Causal legal aplicada (Art. 159/160/161). */
  causalLabel: string;
  /** Monto total del finiquito, CLP. */
  montoTotal: number;
  portalUrl: string;
}

function htmlFiniquito({
  nombreTrabajador,
  empresaNombre,
  fechaTermino,
  causalLabel,
  montoTotal,
  portalUrl,
}: NotificacionFiniquitoParams): string {
  const fmt = (n: number) =>
    n.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Finiquito disponible — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Finiquito disponible</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Hola, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;"><strong>${empresaNombre}</strong> ha generado tu finiquito laboral. Revisa los detalles y firma electrónicamente en el portal.</p>
        <div style="background:#FEF2F2;border:1px solid #EF4444;border-radius:8px;padding:16px;margin-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:13px;color:#B91C1C;font-weight:600;">Fecha de término:</td><td style="font-size:13px;color:#991B1B;text-align:right;font-weight:700;">${fechaTermino}</td></tr>
            <tr><td style="font-size:13px;color:#B91C1C;font-weight:600;padding-top:8px;">Causal:</td><td style="font-size:13px;color:#991B1B;text-align:right;font-weight:700;padding-top:8px;">${causalLabel}</td></tr>
            <tr><td style="font-size:13px;color:#B91C1C;font-weight:600;padding-top:8px;">Monto total:</td><td style="font-size:13px;color:#991B1B;text-align:right;font-weight:700;padding-top:8px;">${fmt(montoTotal)}</td></tr>
          </table>
        </div>
        <p style="margin:0 0 16px;font-size:13px;color:#6B7280;line-height:1.5;">Tienes derecho a ser asesorado por un ministro de fe (notario, inspector del trabajo, o delegado sindical) antes de firmar. El finiquito debe ser ratificado dentro de los 10 días hábiles siguientes a la fecha de término (Art. 177 CT).</p>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Ver mi finiquito →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Notifica al trabajador que su finiquito está disponible para revisión y
 * firma electrónica en el portal. Se dispara al generar el finiquito.
 *
 * Referencia legal: Art. 177 del Código del Trabajo — el finiquito debe ser
 * ratificado ante un ministro de fe dentro de 10 días hábiles.
 */
export async function notificarFiniquito(
  params: NotificacionFiniquitoParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Tu finiquito laboral está disponible — ${params.empresaNombre}`,
    htmlFiniquito(params),
  );
}

/* ── Contrato nuevo ──────────────────────────────────────────────────────── */

export interface NotificacionContratoParams {
  destinatario: string;
  nombreTrabajador: string;
  empresaNombre: string;
  tipoContrato: string;
  cargo: string;
  fechaInicio: string;
  portalUrl: string;
}

function htmlContratoCreado({
  nombreTrabajador,
  empresaNombre,
  tipoContrato,
  cargo,
  fechaInicio,
  portalUrl,
}: NotificacionContratoParams): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Contrato de trabajo — ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#0F2A4A;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#8EB4E8;margin-left:8px;">Centro de RRHH</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Contrato de trabajo</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">Bienvenido/a, ${nombreTrabajador}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;"><strong>${empresaNombre}</strong> ha generado tu contrato de trabajo. Revísalo y fírmalo electrónicamente en el portal.</p>
        <div style="background:#EFF6FF;border:1px solid #3B82F6;border-radius:8px;padding:16px;margin-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:13px;color:#1D4ED8;font-weight:600;">Tipo de contrato:</td><td style="font-size:13px;color:#1E40AF;text-align:right;font-weight:700;">${tipoContrato}</td></tr>
            <tr><td style="font-size:13px;color:#1D4ED8;font-weight:600;padding-top:8px;">Cargo:</td><td style="font-size:13px;color:#1E40AF;text-align:right;font-weight:700;padding-top:8px;">${cargo}</td></tr>
            <tr><td style="font-size:13px;color:#1D4ED8;font-weight:600;padding-top:8px;">Inicio:</td><td style="font-size:13px;color:#1E40AF;text-align:right;font-weight:700;padding-top:8px;">${fechaInicio}</td></tr>
          </table>
        </div>
        <p style="margin:0 0 16px;font-size:13px;color:#6B7280;line-height:1.5;">De acuerdo al Art. 9 del Código del Trabajo, el contrato debe ser firmado dentro de los primeros 15 días de incorporación (5 días para contratos por obra o faena).</p>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#15448C;">
          <a href="${portalUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Revisar y firmar contrato →</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Notifica al trabajador que su contrato de trabajo ha sido generado y
 * está disponible para firma electrónica en el portal.
 *
 * Referencia legal: Art. 9 del Código del Trabajo — el contrato debe
 * firmarse dentro de 15 días (5 para contratos por obra/faena).
 */
export async function notificarContratoCreado(
  params: NotificacionContratoParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Tu contrato de trabajo en ${params.empresaNombre} está listo para firmar`,
    htmlContratoCreado(params),
  );
}
