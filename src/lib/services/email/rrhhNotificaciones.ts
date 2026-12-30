/**
 * OBRAPRO CHILE — Servicio de notificaciones por email (RRHH)
 *
 * Usa Resend (ya cableado en el proyecto) para enviar avisos a los trabajadores
 * cuando:
 *  - Se emite una nueva liquidación de sueldo
 *  - Un contrato queda disponible para firmar
 *  - Se emite un finiquito para su revisión y firma
 *  - Se aprueba o rechaza una solicitud de vacaciones
 *  - Vencen documentos legales del trabajador (aviso al empleador)
 *
 * Si RESEND_API_KEY no está configurada, loguea el aviso y retorna ok: false
 * sin lanzar excepción — el flujo de RRHH continúa aunque el correo falle.
 */
import { enviarEmail } from "./enviarEmail";
import { claveDelDia } from "./transporteResend";
import { renderCorreo, type TonoEtiqueta } from "./plantillaCorreo";

interface NotificacionLiquidacionParams {
  destinatario: string;
  nombreTrabajador: string;
  periodo: string;
  alcanceLiquido: number;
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

// Regla de esta sección: todo texto que se interpola en el HTML (nombres, fechas,
// motivos, detalle, respuesta…) pasa por `esc`, porque lo escribe una persona o
// sale de una ficha. No se escapan los `href` (llevan URLs que arma el servidor)
// ni el asunto (no es HTML).

function htmlLiquidacion({
  nombreTrabajador,
  periodo,
  alcanceLiquido,
  portalUrl,
}: NotificacionLiquidacionParams): string {
  const fmt = (n: number) =>
    n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  return renderCorreo({
    categoria: "Liquidación disponible",
    tono: "ok",
    saludo: `Hola, ${nombreTrabajador}`,
    titulo: "Tu liquidación de sueldo está lista",
    parrafos: [
      `Tu liquidación de sueldo del periodo **${periodo}** ya está disponible en el portal.`,
      "Ingresa al portal para revisar el detalle y firmar electrónicamente tu liquidación.",
    ],
    filas: [{ etiqueta: "Alcance líquido", valor: fmt(alcanceLiquido) }],
    boton: { texto: "Ver mi liquidación", url: portalUrl },
    preheader: `Liquidación del periodo ${periodo}`,
  }).html;
}

function htmlVacacionesAprobadas({
  nombreTrabajador,
  fechaInicio,
  fechaFin,
  diasHabiles,
  saldoRestante,
  comprobanteUrl,
}: NotificacionVacacionesParams): string {
  return renderCorreo({
    categoria: "Vacaciones aprobadas",
    tono: "ok",
    saludo: `Hola, ${nombreTrabajador}`,
    titulo: "Tu solicitud de feriado legal fue aprobada",
    parrafos: ["Tu solicitud de feriado legal ha sido **aprobada**. Aquí tienes el resumen:"],
    filas: [
      { etiqueta: "Período", valor: `${fechaInicio} → ${fechaFin}` },
      { etiqueta: "Días hábiles", valor: `${diasHabiles} días` },
      { etiqueta: "Saldo restante", valor: `${saldoRestante} días disponibles` },
    ],
    boton: { texto: "Descargar comprobante", url: comprobanteUrl },
    preheader: `Vacaciones aprobadas del ${fechaInicio} al ${fechaFin}`,
  }).html;
}

function htmlVacacionesRechazadas({
  nombreTrabajador,
  fechaInicio,
  fechaFin,
  diasHabiles,
  motivo,
  portalUrl,
}: NotificacionVacacionesRechazadasParams): string {
  const filas = [
    { etiqueta: "Período solicitado", valor: `${fechaInicio} → ${fechaFin}` },
    { etiqueta: "Días hábiles", valor: `${diasHabiles} días` },
  ];
  if (motivo) filas.push({ etiqueta: "Motivo", valor: motivo });
  return renderCorreo({
    categoria: "Solicitud de feriado legal",
    tono: "aviso",
    saludo: `Hola, ${nombreTrabajador}`,
    titulo: "Tu solicitud de feriado legal fue rechazada",
    parrafos: ["Tu solicitud de feriado legal fue **rechazada**. Tu saldo de días disponibles no se vio afectado."],
    filas,
    boton: { texto: "Ver en el portal", url: portalUrl },
    preheader: "Tu solicitud de feriado legal fue rechazada",
  }).html;
}

/* ── Función de envío base ────────────────────────────────────────────────── */

async function enviar(
  destinatario: string,
  asunto: string,
  html: string,
  claveIdempotencia?: string,
): Promise<EmailResult> {
  // El envío vive en `enviarEmail.ts` para que todos los correos del proyecto
  // (RRHH, Ley Karin, invitaciones) compartan el mismo comportamiento: si no
  // hay clave del proveedor, se avisa por log y se sigue con el flujo.
  return enviarEmail(destinatario, asunto, html, "rrhhEmail", claveIdempotencia ? { claveIdempotencia } : {});
}

/* ── Funciones públicas ───────────────────────────────────────────────────── */

export async function notificarLiquidacion(
  params: NotificacionLiquidacionParams,
): Promise<EmailResult> {
  return enviar(
    params.destinatario,
    `Tu liquidación de ${params.periodo} está disponible — ObraPro`,
    htmlLiquidacion(params),
  );
}

export async function notificarVacacionesAprobadas(
  params: NotificacionVacacionesParams,
): Promise<EmailResult> {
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

const diasTexto = (n: number) => (n === 1 ? "1 día" : `${n} días`);

function htmlVencimientosEmpleador({
  empresaNombre,
  alertas,
  panelUrl,
}: NotificacionVencimientosEmpleadorParams): string {
  const nivelTono: Record<string, TonoEtiqueta> = {
    vencido: "critico",
    critico: "aviso",
    urgente: "aviso",
    proximo: "neutro",
  };
  const nivelLabel: Record<string, string> = {
    vencido: "VENCIDO",
    critico: "CRÍTICO",
    urgente: "URGENTE",
    proximo: "PRÓXIMO",
  };
  const cuenta = (...niveles: string[]) => alertas.filter((a) => niveles.includes(a.nivel)).length;
  const vencidas = cuenta("vencido");
  const criticas = cuenta("critico", "urgente");
  const proximas = alertas.length - vencidas - criticas;
  const plural = alertas.length === 1 ? "" : "s";

  const filas = alertas.map((a) => {
    const dias =
      a.diasRestantes === null
        ? "—"
        : a.diasRestantes < 0
          ? `Venció hace ${diasTexto(Math.abs(a.diasRestantes))}`
          : diasTexto(a.diasRestantes);
    return [
      { texto: a.trabajadorNombre, negrita: true, subtexto: `${a.detalle} · ${a.rut}\n${a.accionSugerida}` },
      dias,
      {
        texto: nivelLabel[a.nivel] ?? a.nivel.toUpperCase(),
        pildora: nivelTono[a.nivel] ?? "neutro",
      },
    ];
  });

  return renderCorreo({
    categoria: "Gestión de RR.HH.",
    etiquetaEncabezado: "Resumen diario",
    tono: vencidas > 0 ? "critico" : "aviso",
    saludo: `Hola, equipo de ${empresaNombre}:`,
    titulo: "tienes alertas pendientes por revisar.",
    parrafos: [
      `Se detectaron **${alertas.length} alerta${plural}** de vencimientos de RR.HH. que requieren atención hoy. Actúa antes de que venzan para evitar infracciones laborales y sanciones de la Dirección del Trabajo.`,
    ],
    resumen: [
      { valor: String(vencidas), etiqueta: "Vencidas", detalle: "Requieren acción inmediata", tono: vencidas > 0 ? "critico" : "neutro" },
      { valor: String(criticas), etiqueta: "Críticas", detalle: "Críticas o urgentes", tono: criticas > 0 ? "aviso" : "neutro" },
      { valor: String(proximas), etiqueta: "Próximas", detalle: "Con más plazo", tono: "neutro" },
    ],
    tabla: { columnas: ["Trabajador y alerta", "Plazo", "Estado"], filas },
    boton: { texto: "Ver panel completo", url: panelUrl },
    nota: "Este aviso se envía diariamente de forma automática. Para desactivarlo, contacta al administrador de tu organización.",
    preheader: `${alertas.length} alerta${plural} de RR.HH. pendiente${plural} en ${empresaNombre}`,
  }).html;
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
    // Un resumen por empresa y día, aunque el cron se reintente.
    claveDelDia("vencimientos-rrhh", params.empresaNombre, params.destinatario),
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
  return renderCorreo({
    categoria: `Nueva solicitud de ${derechoLabel}`,
    tono: "aviso",
    titulo: `Un trabajador de ${empresaNombre} ejerció un derecho ARCOP`,
    parrafos: [`**${trabajadorNombre}** (${trabajadorRut})`, detalle],
    puntos: [
      `Plazo legal: debes responder antes del **${fechaLimiteTexto}** (30 días corridos, Ley 21.719).`,
      `${empresaNombre} es el Responsable del Tratamiento: la decisión es tuya, ObraPro solo la registra.`,
    ],
    boton: { texto: "Revisar solicitud", url: panelUrl },
    preheader: `Responde antes del ${fechaLimiteTexto}`,
  }).html;
}

function htmlSolicitudArcopResuelta({
  nombreTrabajador,
  derechoLabel,
  acogida,
  respuesta,
  portalUrl,
}: NotificacionSolicitudArcopResueltaParams): string {
  return renderCorreo({
    categoria: `Tu solicitud de ${derechoLabel} fue respondida`,
    tono: acogida ? "ok" : "aviso",
    saludo: `Hola, ${nombreTrabajador}`,
    titulo: acogida ? "Tu solicitud fue acogida" : "Tu solicitud fue rechazada",
    parrafos: [
      respuesta,
      "Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia de Protección de Datos Personales.",
    ],
    filas: [{ etiqueta: "Estado", valor: acogida ? "Acogida" : "Rechazada" }],
    boton: { texto: "Ver en el portal", url: portalUrl },
    preheader: `Tu solicitud de ${derechoLabel} fue ${acogida ? "acogida" : "rechazada"}`,
  }).html;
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
    n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  return renderCorreo({
    categoria: "Finiquito disponible",
    tono: "aviso",
    saludo: `Hola, ${nombreTrabajador}`,
    titulo: "Tu finiquito está disponible",
    parrafos: [
      `**${empresaNombre}** ha generado tu finiquito laboral. Revisa los detalles y firma electrónicamente en el portal.`,
    ],
    filas: [
      { etiqueta: "Fecha de término", valor: fechaTermino },
      { etiqueta: "Causal", valor: causalLabel },
      { etiqueta: "Monto total", valor: fmt(montoTotal) },
    ],
    boton: { texto: "Ver mi finiquito", url: portalUrl },
    nota: "Tienes derecho a ser asesorado por un ministro de fe (notario, inspector del trabajo, o delegado sindical) antes de firmar. El finiquito debe ser ratificado dentro de los 10 días hábiles siguientes a la fecha de término (Art. 177 CT).",
    preheader: "Revisa y firma tu finiquito en el portal",
  }).html;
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
  return renderCorreo({
    categoria: "Contrato de trabajo",
    tono: "info",
    saludo: `Bienvenido/a, ${nombreTrabajador}`,
    titulo: "Tu contrato de trabajo está listo para firmar",
    parrafos: [
      `**${empresaNombre}** ha generado tu contrato de trabajo. Revísalo y fírmalo electrónicamente en el portal.`,
    ],
    filas: [
      { etiqueta: "Tipo de contrato", valor: tipoContrato },
      { etiqueta: "Cargo", valor: cargo },
      { etiqueta: "Inicio", valor: fechaInicio },
    ],
    boton: { texto: "Revisar y firmar contrato", url: portalUrl },
    nota: "De acuerdo al Art. 9 del Código del Trabajo, el contrato debe ser firmado dentro de los primeros 15 días de incorporación (5 días para contratos por obra o faena).",
    preheader: "Revisa y firma tu contrato en el portal",
  }).html;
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
