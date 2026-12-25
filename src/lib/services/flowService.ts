/**
 * ObraPro Chile — Flow Payment Gateway Service
 *
 * Integración con Flow (flow.cl), el gateway de pagos SaaS chileno.
 * Documentación oficial: https://www.flow.cl/docs/api.html
 *
 * Variables de entorno requeridas:
 *   FLOW_API_KEY      — Clave de API entregada por Flow al crear la cuenta
 *   FLOW_SECRET_KEY   — Clave secreta para firmar requests (HMAC-SHA256)
 *   FLOW_BASE_URL     — https://sandbox.flow.cl/api  (test)
 *                       https://www.flow.cl/api       (producción)
 *                       OBLIGATORIA en producción (ver `baseUrl`).
 */

import { createHmac } from "crypto";
import { avisarFalla } from "@/lib/services/avisoFallos";

const FLOW_API_KEY = process.env.FLOW_API_KEY ?? "";
const FLOW_SECRET_KEY = process.env.FLOW_SECRET_KEY ?? "";

const FLOW_SANDBOX_URL = "https://sandbox.flow.cl/api";

/** Tope de espera por llamada a Flow (EST-09): sin esto una caída de Flow deja colgada la función. */
export const FLOW_TIMEOUT_MS = 10_000;

/** La pasarela está mal configurada para este ambiente (no se debe cobrar). */
export class FlowConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FlowConfigError";
  }
}

/**
 * Flow respondió con error (`status` = código HTTP) o no respondió (`status`
 * null: tiempo agotado o red caída). Los 4xx suelen ser "token desconocido" o
 * parámetros inválidos; los 5xx y la falta de respuesta son transitorios.
 */
export class FlowApiError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = "FlowApiError";
    this.status = status;
  }
  get esClienteError(): boolean {
    return this.status !== null && this.status >= 400 && this.status < 500;
  }
}

/**
 * URL base de Flow.
 *
 * SEC-05 / COB-19: antes, si faltaba `FLOW_BASE_URL` se usaba el sandbox en
 * silencio; en producción eso permitiría "pagar" con tarjetas de prueba y
 * obtener un plan de pago gratis. Ahora, en producción real (NODE_ENV y
 * VERCEL_ENV ambos "production") la variable es obligatoria y no puede apuntar
 * al sandbox: se falla de forma visible (error claro + aviso al dueño) y no se
 * crea ni se confirma ningún pago. En desarrollo y Preview se sigue usando el
 * sandbox por omisión.
 */
export function esProduccionReal(): boolean {
  return process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production";
}

async function baseUrl(): Promise<string> {
  const configurada = process.env.FLOW_BASE_URL?.trim();
  if (!esProduccionReal()) return configurada || FLOW_SANDBOX_URL;

  let problema: string | null = null;
  if (!configurada) {
    problema = "Falta FLOW_BASE_URL en Producción (antes se usaba el sandbox por omisión).";
  } else if (/sandbox/i.test(configurada)) {
    problema = "FLOW_BASE_URL apunta al sandbox de Flow en Producción.";
  }
  if (problema) {
    await avisarFalla({
      origen: "flow-config",
      titulo: "Cobros bloqueados: Flow mal configurado en Producción",
      detalle: [
        problema,
        "No se crean ni confirman pagos hasta corregirlo. Definir FLOW_BASE_URL=https://www.flow.cl/api con las claves de producción en Vercel (Production) y volver a desplegar.",
      ],
      gravedad: "critica",
    });
    throw new FlowConfigError(
      "Flow no está bien configurado para producción (FLOW_BASE_URL). No se puede procesar el pago.",
    );
  }
  return configurada!;
}

/** `fetch` con tope de tiempo. Un tiempo agotado se informa como `FlowApiError` sin código HTTP. */
async function fetchFlow(ruta: string, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(FLOW_TIMEOUT_MS) });
  } catch (e) {
    const nombre = (e as { name?: string } | null)?.name;
    if (nombre === "TimeoutError" || nombre === "AbortError") {
      throw new FlowApiError(
        `Flow ${ruta} no respondió en ${FLOW_TIMEOUT_MS / 1000} s`,
        null,
      );
    }
    throw e;
  }
}

export interface FlowPaymentParams {
  commerceOrder: string;
  subject: string;
  amount: number;
  email: string;
  urlConfirmation: string;
  urlReturn: string;
  currency?: string;
  paymentMethod?: number;
}

export interface FlowPaymentResponse {
  token: string;
  url: string;
  redirectUrl: string;
}

export interface FlowPaymentStatus {
  flowOrder: number;
  commerceOrder: string;
  requestDate: string;
  status: number;
  subject: string;
  currency: string;
  amount: number;
  payer: string;
  optional?: Record<string, string>;
  pendingInfo?: { media: string; date: string };
  paymentData?: {
    date: string;
    media: string;
    conversionDate: string;
    conversionRate: number;
    amount: number;
    currency: string;
    fee: number;
    balance: number;
    transferDate: string;
  };
  merchantId: string;
}

// Genera la firma HMAC-SHA256 requerida por Flow.
// Algoritmo: concatenar parámetros en orden alfabético como "key1value1key2value2",
// luego HMAC-SHA256 con la secret key.
function sign(params: Record<string, string | number>): string {
  const keys = Object.keys(params).sort();
  const toSign = keys.map((k) => `${k}${params[k]}`).join("");
  return createHmac("sha256", FLOW_SECRET_KEY).update(toSign).digest("hex");
}

// Construye FormData firmado para enviar a Flow.
function buildSignedForm(
  params: Record<string, string | number>,
): URLSearchParams {
  const signature = sign(params);
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    form.append(k, String(v));
  }
  form.append("s", signature);
  return form;
}

/**
 * Crea una orden de pago en Flow y retorna el token + URL de redirección.
 * El cliente debe ser redirigido a `redirectUrl` para completar el pago.
 */
export async function createFlowPayment(
  p: FlowPaymentParams,
): Promise<FlowPaymentResponse> {
  const params: Record<string, string | number> = {
    apiKey: FLOW_API_KEY,
    commerceOrder: p.commerceOrder,
    subject: p.subject,
    currency: p.currency ?? "CLP",
    amount: p.amount,
    email: p.email,
    paymentMethod: p.paymentMethod ?? 9,
    urlConfirmation: p.urlConfirmation,
    urlReturn: p.urlReturn,
  };

  const base = await baseUrl();
  const res = await fetchFlow("/payment/create", `${base}/payment/create`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: buildSignedForm(params),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.status.toString());
    throw new FlowApiError(`Flow /payment/create falló: ${text}`, res.status);
  }

  const data = (await res.json()) as { token: string; url: string };
  return {
    token: data.token,
    url: data.url,
    redirectUrl: `${data.url}?token=${data.token}`,
  };
}

/**
 * Obtiene el estado de un pago usando el token entregado por Flow en el webhook.
 * status: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado
 */
export async function getFlowPaymentStatus(
  token: string,
): Promise<FlowPaymentStatus> {
  const params: Record<string, string | number> = {
    apiKey: FLOW_API_KEY,
    token,
  };

  const signed = buildSignedForm(params);
  const base = await baseUrl();
  const url = `${base}/payment/getStatus?${signed.toString()}`;

  const res = await fetchFlow("/payment/getStatus", url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => res.status.toString());
    throw new FlowApiError(`Flow /payment/getStatus falló: ${text}`, res.status);
  }

  return res.json() as Promise<FlowPaymentStatus>;
}

export function flowConfigured(): boolean {
  const key = FLOW_API_KEY;
  const secret = FLOW_SECRET_KEY;
  // Reject empty strings or placeholder values set during dev setup
  const isReal = (v: string) => Boolean(v) && v !== "PENDIENTE" && !v.startsWith("YOUR_");
  return isReal(key) && isReal(secret);
}
