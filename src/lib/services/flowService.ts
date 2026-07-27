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
 */

import { createHmac } from "crypto";

const FLOW_API_KEY = process.env.FLOW_API_KEY ?? "";
const FLOW_SECRET_KEY = process.env.FLOW_SECRET_KEY ?? "";
const FLOW_BASE_URL =
  process.env.FLOW_BASE_URL ?? "https://sandbox.flow.cl/api";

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

  const res = await fetch(`${FLOW_BASE_URL}/payment/create`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: buildSignedForm(params),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.status.toString());
    throw new Error(`Flow /payment/create falló: ${text}`);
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
  const url = `${FLOW_BASE_URL}/payment/getStatus?${signed.toString()}`;

  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => res.status.toString());
    throw new Error(`Flow /payment/getStatus falló: ${text}`);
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
