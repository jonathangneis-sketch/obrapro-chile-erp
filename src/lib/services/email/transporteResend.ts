/**
 * ObraPro Chile — Transporte único de correo (Resend).
 *
 * ── Por qué existe (18-nov-2026) ────────────────────────────────────────────
 * `enviarEmail.ts` decía ser «un solo lugar que sabe cómo se manda un correo»,
 * pero había SIETE: liquidación, invitación, portal del trabajador, reporte
 * semanal, actas de reunión, restablecer contraseña y el propio `enviarEmail`.
 * Cada uno resolvía la clave, el remitente y el manejo de errores a su manera,
 * ninguno reintentaba y ninguno dejaba registro. Esta es la puerta única: todos
 * pasan por aquí, y aquí viven los reintentos, la clasificación del error y la
 * bitácora.
 *
 * Cada módulo sigue armando SU mensaje (asunto, HTML, texto, adjuntos): eso es
 * del dominio. Lo que se centraliza es el acto de enviarlo.
 *
 * ── Reintentos ──────────────────────────────────────────────────────────────
 * Hasta 3 intentos, y SOLO ante fallas transitorias declaradas (límite de tasa,
 * 5xx, red cortada). Cualquier otro error se trata como permanente y no se
 * reintenta: repetir un envío que el proveedor rechazó por el remitente o por
 * la dirección no cambia nada, y repetir uno que quizá sí salió duplicaría el
 * correo. Con `claveIdempotencia`, Resend descarta el duplicado por su cuenta.
 *
 * ── Aviso cuando falla ──────────────────────────────────────────────────────
 * Un correo que no sale deja una alerta (`alertas_sistema`, una por día) y un
 * aviso a `ALERTAS_EMAIL`. Ese aviso se manda por aquí mismo con el evento
 * `aviso_sistema`, que está excluido del aviso para que una falla del correo de
 * aviso no se llame a sí misma.
 */
import { createHash } from "node:crypto";
import {
  abrirRegistroCorreo,
  cerrarRegistroCorreo,
  type DatosRegistroCorreo,
} from "./bitacoraCorreos";
import type { MotivoFalloCorreo } from "./tiposCorreo";
import {
  clasificarErrorSmtp,
  configSmtp,
  enviarUnaVezPorSmtp,
  remitenteSmtp,
} from "./transporteSmtp";

/** Evento reservado: los avisos de falla del propio sistema. */
export const EVENTO_AVISO_SISTEMA = "aviso_sistema";

const SENTINEL = "PENDIENTE";
const INTENTOS_MAXIMOS = 3;
const ESPERAS_MS = [400, 1_200];

export interface AdjuntoCorreo {
  filename: string;
  content: Buffer | string;
}

export interface MensajeCorreo {
  from: string;
  /**
   * Una dirección, o varias cuando el mensaje es el mismo para todas (el acta
   * de una reunión). Para avisos personales va SIEMPRE una sola: un correo por
   * persona, para que nadie vea las direcciones de los demás.
   */
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  /**
   * Dirección a la que llegan las respuestas. Si no se indica, se usa
   * `CORREO_RESPONDER_A` (si está configurada). Sin ninguna de las dos, el
   * correo sale sin Reply-To y el pie de la plantilla pide no responder.
   */
  replyTo?: string;
  attachments?: AdjuntoCorreo[];
}

export interface ContextoCorreo {
  /** Etiqueta de los logs, igual que antes: "email:liquidacion", "cron", … */
  etiqueta: string;
  /** Evento del inventario de notificaciones: "liquidacion_emitida", … */
  evento: string;
  destinatarioTipo?: DatosRegistroCorreo["destinatarioTipo"];
  organizationId?: string | null;
  entidadRef?: string | null;
  /** Clave determinística para que Resend descarte un reenvío duplicado. */
  claveIdempotencia?: string | null;
}

export type ResultadoTransporte =
  | { ok: true; messageId?: string; intentos: number }
  | {
      ok: false;
      motivo: MotivoFalloCorreo;
      error: string;
      intentos: number;
      permanente: boolean;
    };

// ── Espera, con costura para las pruebas ────────────────────────────────────
type Espera = (ms: number) => Promise<void>;
const esperaReal: Espera = (ms) => new Promise((r) => setTimeout(r, ms));
let espera: Espera = esperaReal;

/** Solo para pruebas: evita que los reintentos tarden de verdad. */
export function setEsperaParaTests(fn: Espera | null): void {
  espera = fn ?? esperaReal;
}

// ── Clasificación del error del proveedor ───────────────────────────────────

/** Nombres de error de Resend que vale la pena reintentar. */
const NOMBRES_TRANSITORIOS = new Set([
  "rate_limit_exceeded",
  "too_many_requests",
  "internal_server_error",
  "application_error",
  "concurrent_idempotent_requests",
]);

/** Texto de fallas de red: la petición no llegó a destino. */
const RED = /fetch failed|socket hang up|econnreset|etimedout|enotfound|eai_again|network|aborted|timeout/i;

/**
 * El remitente de pruebas de Resend (`onboarding@resend.dev`) solo entrega al
 * correo de la cuenta; a cualquier otro destinatario responde 403. Es la causa
 * más probable de que «el sistema manda correos» y nadie los reciba, así que
 * se detecta y se nombra aparte.
 */
const REMITENTE_DE_PRUEBA =
  /only send testing emails|verify a domain|domain is not verified|resend\.dev/i;

interface ErrorProveedor {
  name?: string;
  message?: string;
  statusCode?: number;
}

function clasificarError(
  error: ErrorProveedor,
  remitente: string,
): { motivo: MotivoFalloCorreo; transitorio: boolean } {
  const nombre = (error.name ?? "").toLowerCase();
  const mensaje = error.message ?? "";
  const estado = error.statusCode ?? 0;

  if (NOMBRES_TRANSITORIOS.has(nombre) || estado === 429 || estado >= 500) {
    return { motivo: "error_proveedor", transitorio: true };
  }
  if (RED.test(mensaje)) {
    return { motivo: "error_proveedor", transitorio: true };
  }
  if (REMITENTE_DE_PRUEBA.test(mensaje) || REMITENTE_DE_PRUEBA.test(remitente)) {
    return { motivo: "remitente_de_prueba", transitorio: false };
  }
  return { motivo: "rechazado", transitorio: false };
}

function clasificarExcepcion(err: unknown): {
  motivo: MotivoFalloCorreo;
  transitorio: boolean;
} {
  const texto = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  return RED.test(texto)
    ? { motivo: "error_proveedor", transitorio: true }
    : { motivo: "rechazado", transitorio: false };
}

/**
 * Validación mínima, deliberadamente laxa: solo frena lo que con certeza no es
 * una dirección (vacía, `undefined` convertido a texto, sin arroba). Decidir si
 * `juan@gmail.con` existe no es tarea de este módulo — eso lo dice el
 * proveedor, y su respuesta queda en la bitácora. Validar de más aquí
 * significaría descartar en silencio correos que sí habrían llegado.
 */
export function direccionPlausible(valor: string | null | undefined): boolean {
  if (typeof valor !== "string") return false;
  const d = valor.trim();
  if (d.length < 3 || d.length > 254) return false;
  if (d === "undefined" || d === "null") return false;
  const arroba = d.indexOf("@");
  return arroba > 0 && arroba < d.length - 1;
}

// ── Envío ───────────────────────────────────────────────────────────────────

interface IntentoResultado {
  data?: { id?: string } | null;
  error?: ErrorProveedor | null;
}

type Intento =
  | { tipo: "ok"; id?: string }
  | { tipo: "fallo"; motivo: MotivoFalloCorreo; transitorio: boolean; error: string; crudo: unknown };

async function avisarCorreoFallido(
  contexto: ContextoCorreo,
  mensaje: MensajeCorreo,
  fallo: { motivo: MotivoFalloCorreo; error: string },
): Promise<void> {
  if (contexto.evento === EVENTO_AVISO_SISTEMA) return;
  const detalle = [
    `evento: ${contexto.evento}`,
    `asunto: ${mensaje.subject}`,
    `motivo: ${fallo.motivo}`,
    `detalle del proveedor: ${fallo.error}`,
  ];
  if (fallo.motivo === "credencial_invalida") {
    detalle.push(
      "El servidor SMTP rechazó la cuenta: revisa SMTP_USER y la contraseña de aplicación (SMTP_PASS) en Vercel.",
    );
  }
  if (fallo.motivo === "remitente_de_prueba") {
    detalle.push(
      "El remitente es el de pruebas de Resend: solo entrega al correo de la cuenta. " +
        "Verifica un dominio propio en resend.com/domains y deja RESEND_FROM_EMAIL con ese dominio.",
    );
  }
  try {
    // Import diferido: `avisoFallos` manda su correo por este mismo módulo.
    const { avisarFalla } = await import("@/lib/services/avisoFallos");
    await avisarFalla({
      origen: "correo",
      titulo: "Un correo del sistema no se pudo enviar",
      detalle,
    });
  } catch (e) {
    console.error("[transporte-correo] no se pudo avisar la falla:", e);
  }
}

/**
 * Manda el mensaje por Resend y devuelve lo que pasó de verdad.
 *
 * Nunca lanza: todos los caminos terminan en un `ResultadoTransporte`, para
 * que una falla de correo no tumbe la operación que lo originó (una denuncia,
 * una firma, un cierre de nómina).
 */
export async function enviarPorResend(
  mensaje: MensajeCorreo,
  contexto: ContextoCorreo,
): Promise<ResultadoTransporte> {
  const apiKey = process.env.RESEND_API_KEY;
  const destinatarios = Array.isArray(mensaje.to) ? mensaje.to : [mensaje.to];
  const destinatarioTexto = destinatarios.join(", ");
  const datosRegistro: DatosRegistroCorreo = {
    evento: contexto.evento,
    etiqueta: contexto.etiqueta,
    destinatario: destinatarioTexto,
    destinatarioTipo: contexto.destinatarioTipo ?? "externo",
    asunto: mensaje.subject,
    remitente: mensaje.from,
    organizationId: contexto.organizationId ?? null,
    entidadRef: contexto.entidadRef ?? null,
    claveIdempotencia: contexto.claveIdempotencia ?? null,
    conAdjunto: (mensaje.attachments?.length ?? 0) > 0,
  };

  const fallar = async (
    motivo: MotivoFalloCorreo,
    error: string,
    intentos: number,
    idRegistro: string | null,
  ): Promise<ResultadoTransporte> => {
    await cerrarRegistroCorreo(idRegistro, {
      estado: "fallido",
      intentos,
      motivo,
      ultimoError: error,
    });
    await avisarCorreoFallido(contexto, mensaje, { motivo, error });
    return { ok: false, motivo, error, intentos, permanente: motivo !== "error_proveedor" };
  };

  const smtp = configSmtp();
  if (!smtp && (!apiKey || apiKey === SENTINEL)) {
    // Fail-loud, no fail-silent: sin proveedor NO se avisó a nadie.
    console.warn(
      `[${contexto.etiqueta}] RESEND_API_KEY no configurada — no se envió correo a`,
      destinatarioTexto,
    );
    const id = await abrirRegistroCorreo(datosRegistro);
    return fallar(
      "sin_clave",
      "RESEND_API_KEY no configurada: no se envió ningún correo.",
      0,
      id,
    );
  }

  const invalida = destinatarios.find((d) => !direccionPlausible(d));
  if (destinatarios.length === 0 || invalida !== undefined) {
    console.warn(
      `[${contexto.etiqueta}] destinatario inválido — no se llamó al proveedor:`,
      invalida ?? "(lista vacía)",
    );
    const id = await abrirRegistroCorreo(datosRegistro);
    return fallar(
      "destinatario_invalido",
      `La dirección «${invalida ?? ""}» no tiene forma de correo.`,
      0,
      id,
    );
  }

  const idRegistro = await abrirRegistroCorreo(
    smtp ? { ...datosRegistro, remitente: remitenteSmtp(mensaje.from, smtp.direccion) } : datosRegistro,
  );
  const replyTo = direccionRespuesta(mensaje.replyTo);
  const payload = {
    from: normalizarRemitente(mensaje.from),
    to: mensaje.to,
    subject: mensaje.subject,
    ...(mensaje.html !== undefined ? { html: mensaje.html } : {}),
    ...(mensaje.text !== undefined ? { text: mensaje.text } : {}),
    ...(replyTo ? { replyTo } : {}),
    ...(mensaje.attachments ? { attachments: mensaje.attachments } : {}),
  };
  const opciones = contexto.claveIdempotencia
    ? { idempotencyKey: contexto.claveIdempotencia }
    : undefined;
  const nombreProveedor = smtp ? "SMTP" : "Resend";

  /** Un intento con el proveedor que corresponda, ya clasificado. */
  const unIntento = async (): Promise<Intento> => {
    if (smtp) {
      try {
        const r = await enviarUnaVezPorSmtp(smtp, payload);
        return { tipo: "ok", id: r.messageId };
      } catch (err) {
        return { tipo: "fallo", ...clasificarErrorSmtp(err), error: String(err), crudo: err };
      }
    }
    let resultado: IntentoResultado;
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      resultado = (await (opciones
        ? resend.emails.send(payload as never, opciones)
        : resend.emails.send(payload as never))) as IntentoResultado;
    } catch (err) {
      return { tipo: "fallo", ...clasificarExcepcion(err), error: String(err), crudo: err };
    }
    if (resultado?.error) {
      return {
        tipo: "fallo",
        ...clasificarError(resultado.error, mensaje.from),
        error: resultado.error.message ?? JSON.stringify(resultado.error),
        crudo: resultado.error,
      };
    }
    return { tipo: "ok", id: resultado?.data?.id };
  };

  let ultimoMotivo: MotivoFalloCorreo = "error_proveedor";
  let ultimoError = "sin detalle";

  for (let intento = 1; intento <= INTENTOS_MAXIMOS; intento += 1) {
    const r = await unIntento();
    if (r.tipo === "fallo") {
      ultimoMotivo = r.motivo;
      ultimoError = r.error;
      console.error(
        `[${contexto.etiqueta}] Error ${nombreProveedor} (intento ${intento}/${INTENTOS_MAXIMOS}):`,
        r.crudo,
      );
      if (!r.transitorio || intento === INTENTOS_MAXIMOS) {
        return fallar(ultimoMotivo, ultimoError, intento, idRegistro);
      }
      await espera(ESPERAS_MS[intento - 1] ?? ESPERAS_MS[ESPERAS_MS.length - 1]);
      continue;
    }

    if (!r.id) {
      // Aceptado sin identificador: cuenta como enviado (ver tiposCorreo.ts).
      console.warn(
        `[${contexto.etiqueta}] el proveedor aceptó el correo sin devolver identificador.`,
      );
    }
    await cerrarRegistroCorreo(idRegistro, {
      estado: "enviado",
      intentos: intento,
      proveedorId: r.id ?? null,
    });
    return { ok: true, messageId: r.id, intentos: intento };
  }

  return fallar(ultimoMotivo, ultimoError, INTENTOS_MAXIMOS, idRegistro);
}

/**
 * Remitente efectivo. Se centraliza porque cada módulo tenía su propia cadena
 * de respaldo y dos de las variables que usaban (`RESEND_FROM_LIQUIDACIONES`,
 * `RESEND_FROM_REPORTES`) no existen en Vercel, así que solo agregaban ramas
 * muertas.
 */
export function remitente(preferida?: string | undefined, porDefecto = "ObraPro <no-reply@obrapro.cl>"): string {
  const candidatos = [preferida, process.env.RESEND_FROM_EMAIL, porDefecto];
  for (const c of candidatos) {
    if (typeof c === "string" && c.trim().length > 0 && c !== SENTINEL) return c;
  }
  return porDefecto;
}

/**
 * Si el remitente configurado es una dirección suelta (`no-reply@empresa.cl`),
 * se le antepone el nombre de la marca para que el buzón muestre «OBRA PRO» y
 * no la dirección. Si ya trae nombre, no se toca.
 */
export function normalizarRemitente(desde: string): string {
  const d = desde.trim();
  if (/<[^>]+>/.test(d)) return d;
  return direccionPlausible(d) ? `OBRA PRO <${d}>` : d;
}

/**
 * Dirección de respuesta efectiva: la del mensaje, o `CORREO_RESPONDER_A`.
 * Se ignora lo que no tenga forma de correo (mejor sin Reply-To que con uno roto).
 */
export function direccionRespuesta(pedida?: string | null): string | null {
  for (const c of [pedida, process.env.CORREO_RESPONDER_A]) {
    if (typeof c === "string" && c !== SENTINEL && direccionPlausible(c.trim())) return c.trim();
  }
  return null;
}

/**
 * ¿El correo puede llegarle a CUALQUIER destinatario? Con SMTP sí; con Resend
 * solo si hay clave y el remitente no es el de pruebas (`onboarding@resend.dev`
 * entrega únicamente al dueño de la cuenta de Resend). Lo usan la recuperación
 * de contraseña y la verificación de correo para decidir si mandan su propio
 * correo o dejan que lo envíe Firebase, que sí llega a todos.
 */
export function puedeEntregarATodos(): boolean {
  if (configSmtp()) return true;
  const clave = process.env.RESEND_API_KEY;
  if (!clave || clave === SENTINEL) return false;
  return !remitenteEsDePrueba(remitente());
}

/**
 * Clave de idempotencia de un aviso que se manda como máximo una vez al día
 * (resúmenes de los cron). Si Vercel reintenta el cron o se dispara dos veces,
 * Resend descarta el segundo envío con la misma clave (vale 24 horas). Va
 * resumida con SHA-256 para no dejar correos ni nombres en la clave.
 */
export function claveDelDia(evento: string, ...partes: Array<string | null | undefined>): string {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
  const base = [evento, ...partes.map((p) => (p ?? "").trim().toLowerCase()), dia].join("|");
  return `${evento}/${createHash("sha256").update(base).digest("hex").slice(0, 40)}`;
}

/** ¿El remitente configurado es el de pruebas de Resend? */
export function remitenteEsDePrueba(desde = remitente()): boolean {
  return /resend\.dev/i.test(desde);
}

// ── Dominios verificados (para la ruta de salud) ────────────────────────────

export interface EstadoDominios {
  /** `false` si no se pudo preguntar (sin clave, clave solo de envío, red). */
  consultado: boolean;
  dominios: { nombre: string; estado: string }[];
  error?: string;
}

/**
 * Pregunta a Resend qué dominios tiene la cuenta y en qué estado están. Una
 * clave restringida a envío no puede listar dominios: en ese caso se informa
 * «no se pudo consultar», no «no hay dominios».
 */
export async function estadoDominiosResend(timeoutMs = 5_000): Promise<EstadoDominios> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === SENTINEL) {
    return { consultado: false, dominios: [], error: "RESEND_API_KEY no configurada" };
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<never>((_, rechazar) => {
      temporizador = setTimeout(() => rechazar(new Error("tiempo agotado")), timeoutMs);
    });
    try {
      const r = (await Promise.race([resend.domains.list(), limite])) as {
        data?: { data?: { name?: string; status?: string }[] } | null;
        error?: { message?: string } | null;
      };
      if (r.error) return { consultado: false, dominios: [], error: r.error.message ?? "error" };
      const lista = r.data?.data ?? [];
      return {
        consultado: true,
        dominios: lista.map((d) => ({ nombre: d.name ?? "?", estado: d.status ?? "desconocido" })),
      };
    } finally {
      if (temporizador) clearTimeout(temporizador);
    }
  } catch (e) {
    return { consultado: false, dominios: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/** Dominio del remitente: `ObraPro <rrhh@obrapro.cl>` → `obrapro.cl`. */
export function dominioDelRemitente(desde: string): string | null {
  const m = /@([^>\s]+)>?\s*$/.exec(desde.trim());
  return m ? m[1].toLowerCase() : null;
}
