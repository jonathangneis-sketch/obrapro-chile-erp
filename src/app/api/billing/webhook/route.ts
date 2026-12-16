import { NextRequest, NextResponse } from "next/server";
import { flowConfigured } from "@/lib/services/flowService";
import { procesarPagoFlow } from "@/lib/services/billingProcesador";
import { createHmac, timingSafeEqual } from "crypto";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIP } from "@/lib/security/apiAuth";
import { avisarFalla } from "@/lib/services/avisoFallos";

/**
 * POST /api/billing/webhook
 *
 * Receptor de la confirmación de Flow (`urlConfirmation`). Flow llama a esta URL
 * después de que el usuario completa (o rechaza) el pago.
 *
 * ── COB-01: el `token` es suficiente ────────────────────────────────────────
 * La documentación pública de Flow (https://developers.flow.cl/api) solo
 * garantiza que la confirmación trae `token` (POST application/x-www-form-urlencoded).
 * Hasta dic-2026 este receptor exigía además un parámetro `s` (firma) y
 * descartaba con 200 lo que no lo traía: si Flow no lo envía, ningún pago
 * activaría el plan y Flow no reintentaría. Ahora:
 *   · llega `s` y es válida  → se procesa;
 *   · llega `s` e inválida   → se rechaza (200 sin detalle) y se avisa;
 *   · no llega `s`           → se procesa igual. La autoridad es la consulta
 *     firmada `payment/getStatus` a Flow con el token + coincidencia de orden y
 *     monto (ver `billingProcesador.ts`, que documenta por qué es seguro: token
 *     de un solo uso emitido por Flow, estado consultado a Flow, orden y monto
 *     verificados, `paid` idempotente en transacción).
 *
 * PRUEBA EN SANDBOX (paso 6 de docs/BILLING_SANDBOX.md): anotar en los logs de
 * esta ruta si Flow envía `s` y qué otros parámetros trae. Si llega `s` y se
 * rechaza por firma inválida, el aviso `billing-webhook` lo delata: significa
 * que Flow firma con otro conjunto de parámetros y hay que ajustar
 * `verifyFlowSignature` (o quitar el rechazo).
 *
 * Flow status codes: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado.
 *
 * Respuestas:
 *   - 200 cuando la llamada no es procesable por culpa del emisor (sin token,
 *     firma inválida, token que Flow no reconoce, rate limit): Flow no debe
 *     reintentar y no se le revela por qué.
 *   - 500 cuando el pago es legítimo pero NO pudimos procesarlo (falló Firestore
 *     o la consulta a Flow, o aún no existe la orden). Flow reintenta mientras no
 *     reciba 200, y el proceso es idempotente. Además se avisa (`avisarFalla`).
 */

/**
 * Verifica la firma HMAC-SHA256 `s` cuando Flow la incluye en el body: concatena
 * "key1value1key2value2..." en orden alfabético con la clave secreta. Devuelve
 * `null` si no hay `s` (no es un error: ver COB-01), y `true`/`false` si hay.
 */
function verifyFlowSignature(params: URLSearchParams): boolean | null {
  const s = params.get("s");
  if (!s) return null;
  const secretKey = process.env.FLOW_SECRET_KEY;
  if (!secretKey) return false;

  const entries: Record<string, string> = {};
  for (const [k, v] of params.entries()) {
    if (k !== "s") entries[k] = v;
  }
  const sorted = Object.keys(entries).sort();
  const toSign = sorted.map((k) => `${k}${entries[k]}`).join("");
  const expected = createHmac("sha256", secretKey).update(toSign).digest("hex");
  // Comparación en tiempo constante: `===` sobre strings filtra información de
  // temporización que un atacante puede usar para forjar la firma byte a byte.
  const expBuf = Buffer.from(expected, "utf8");
  const sBuf = Buffer.from(s, "utf8");
  if (expBuf.length !== sBuf.length) return false;
  return timingSafeEqual(expBuf, sBuf);
}

export async function POST(request: NextRequest) {
  // Rate limit: 30 req/min por IP (DDoS con firmas inválidas es barato para
  // un atacante pero caro de procesar en HMAC + consultas a Flow).
  const ip = getClientIP(request);
  const rl = await checkRateLimitAsync(`billing-webhook:${ip}`, { windowMs: 60_000, max: 30 });
  if (!rl.allowed) {
    return new NextResponse("ok", {
      status: 200, // Siempre 200 para Flow — no revelar límites al atacante
      headers: rateLimitHeaders(rl),
    });
  }

  // Rechazar si Flow no está configurado.
  if (!flowConfigured()) {
    return new NextResponse("ok", { status: 200 });
  }

  let token: string | null = null;
  let rawParams: URLSearchParams | null = null;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await request.text();
      rawParams = new URLSearchParams(text);
      token = rawParams.get("token");
    } else {
      const body = (await request.json()) as { token?: string };
      token = body.token ?? null;
    }
  } catch {
    return new NextResponse("ok", { status: 200 });
  }

  if (!token) {
    return new NextResponse("ok", { status: 200 });
  }

  // Límite por token: frena el martilleo del mismo token inventado contra
  // `getStatus` sin afectar los reintentos normales de Flow.
  const rlToken = await checkRateLimitAsync(`billing-webhook-token:${token.slice(0, 64)}`, {
    windowMs: 60_000,
    max: 20,
  });
  if (!rlToken.allowed) {
    return new NextResponse("ok", { status: 200 });
  }

  // `s` es opcional. Si viene y es inválida, se rechaza y se avisa. Un body JSON
  // no puede traer firma verificable (Flow envía form-urlencoded).
  const firma = rawParams ? verifyFlowSignature(rawParams) : null;
  if (firma === false) {
    console.warn("[billing/webhook] Firma `s` presente pero inválida — se rechaza la llamada");
    const orden = rawParams?.get("commerceOrder") ?? undefined;
    await avisarFalla({
      origen: "billing-webhook",
      titulo: "Webhook de Flow rechazado: firma s inválida",
      detalle: [
        `Llegó una confirmación con token ${token.slice(0, 8)}… y una firma s que no coincide, y se descartó.`,
        "Si coincide con un pago real, Flow podría firmar con otros parámetros: revisar el registro de la ruta y `verifyFlowSignature` en billing/webhook/route.ts.",
      ],
      gravedad: "aviso",
      claveExtra: orden ? `firma-${orden}` : "firma",
    });
    return new NextResponse("ok", { status: 200 });
  }

  try {
    const r = await procesarPagoFlow(token);

    if (r.resultado === "token_desconocido") {
      // Flow no reconoce el token y no es de ninguna orden nuestra: no activa
      // nada y no se revela nada. Se deja un aviso (uno por día).
      await avisarFalla({
        origen: "billing-webhook",
        titulo: "Webhook de Flow con un token desconocido",
        detalle: [
          `Llegó una confirmación con token ${token.slice(0, 8)}… que Flow no reconoce y que no corresponde a ninguna orden.`,
          "Si se repite, puede ser un sondeo; si coincide con un pago real, revisar el panel de Flow.",
        ],
        gravedad: "aviso",
        claveExtra: "token-desconocido",
      });
      return new NextResponse("ok", { status: 200 });
    }

    if (r.resultado === "sin_orden") {
      // Pago confirmado por Flow sin orden: o el webhook llegó antes de que el
      // checkout guardara la orden (carrera real, se resuelve solo en el
      // reintento de Flow) o hay una orden perdida. Se avisa y se pide reintento.
      await avisarFalla({
        origen: "billing-webhook",
        titulo: "Pago de Flow sin orden asociada",
        detalle: [
          `Flow informó un pago (token ${token.slice(0, 8)}…) que no calza con ninguna orden en billing_orders.`,
          "Si se repite, hay un cobro sin suscripción: revisar el panel de Flow.",
        ],
        gravedad: "aviso",
      });
      return new NextResponse("reintentar", { status: 500 });
    }
  } catch (error) {
    console.error("[billing/webhook] Error procesando pago:", error);
    await avisarFalla({
      origen: "billing-webhook",
      titulo: "No se pudo confirmar un pago de Flow",
      detalle: [
        `Token ${token.slice(0, 8)}…: ${error instanceof Error ? error.message : "error desconocido"}`,
        "Flow reintentará la confirmación; si sigue fallando, el cliente pagó y su plan no se activa.",
      ],
      gravedad: "critica",
    });
    return new NextResponse("reintentar", { status: 500 });
  }

  return new NextResponse("ok", { status: 200 });
}
