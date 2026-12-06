import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  getFlowPaymentStatus,
  flowConfigured,
} from "@/lib/services/flowService";
import { createHmac, timingSafeEqual } from "crypto";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIP } from "@/lib/security/apiAuth";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { sumarUnMes } from "@/lib/utils/sumarUnMes";

/**
 * POST /api/billing/webhook
 *
 * Receptor del webhook de Flow. Flow llama a esta URL después de que el usuario
 * completa (o rechaza) el pago. El parámetro `token` llega en el body como
 * application/x-www-form-urlencoded.
 *
 * Flow status codes: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado.
 *
 * Respuestas:
 *   - 200 siempre que la llamada no sea procesable por culpa del emisor (sin
 *     token, firma inválida, rate limit): Flow no debe reintentar, y no se le
 *     revela por qué.
 *   - 500 cuando el pago es legítimo (firma válida) pero NO pudimos procesarlo
 *     (falló Firestore o la consulta a Flow, o aún no existe la orden). Flow
 *     reintenta mientras no reciba 200, y el proceso es idempotente (una orden
 *     "paid" no se activa dos veces). Hasta nov-2026 el catch respondía 200: si
 *     fallaba la base, el cliente pagaba, Flow daba el aviso por entregado y la
 *     suscripción no se activaba nunca, sin que nadie se enterara. Ahora además
 *     se avisa (`avisarFalla`, una alerta por día) para no depender de que el
 *     cliente reclame.
 */
/**
 * Verifica la firma HMAC-SHA256 que Flow incluye como parámetro `s` en el body.
 * Flow firma todos los parámetros del webhook con la misma clave secreta usada
 * para crear pagos: concatena "key1value1key2value2..." en orden alfabético.
 */
function verifyFlowSignature(params: URLSearchParams): boolean {
  const secretKey = process.env.FLOW_SECRET_KEY;
  if (!secretKey) return false;
  const s = params.get("s");
  if (!s) return false;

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

  // Verificar firma HMAC de Flow — si falla, rechazar silenciosamente (200 para no revelar info).
  // Flow siempre envía form-urlencoded con `s`: un body JSON no trae firma y
  // antes se saltaba la verificación por completo.
  if (!rawParams || !verifyFlowSignature(rawParams)) {
    console.warn(
      "[billing/webhook] Firma HMAC inválida — posible llamada no autorizada",
    );
    // Se sigue descartando con 200 (no se revela nada al emisor), pero ya no en
    // silencio: si Flow no mandara `s` en la confirmación real, todos los pagos
    // se descartarían sin que nadie lo notara. Un aviso por día (origen+clave).
    const orden = rawParams?.get("commerceOrder") ?? undefined;
    await avisarFalla({
      origen: "billing-webhook",
      titulo: "Webhook de Flow descartado por firma inválida o ausente",
      detalle: [
        `Llegó una confirmación con token ${token.slice(0, 8)}… sin firma HMAC válida y se descartó.`,
        "Si coincide con un pago real, revisar que Flow envíe el parámetro `s` en la URL de confirmación.",
      ],
      gravedad: "aviso",
      claveExtra: orden ? `firma-${orden}` : "firma",
    });
    return new NextResponse("ok", { status: 200 });
  }

  try {
    // Verificar el estado del pago en Flow (nunca confiar en el body del webhook).
    const status = await getFlowPaymentStatus(token);

    // Buscar la orden en nuestra base de datos usando el commerceOrder.
    const ordersSnap = await adminDb()
      .collection("billing_orders")
      .where("flowToken", "==", token)
      .limit(1)
      .get();

    if (ordersSnap.empty) {
      // Firma válida pero sin orden: o el webhook llegó antes de que el checkout
      // guardara la orden (carrera real, se resuelve solo en el reintento de
      // Flow) o hay una orden perdida. Se avisa y se pide reintento.
      await avisarFalla({
        origen: "billing-webhook",
        titulo: "Pago de Flow sin orden asociada",
        detalle: [
          `Flow confirmó un pago (token ${token.slice(0, 8)}…) que no calza con ninguna orden en billing_orders.`,
          "Si se repite, hay un cobro sin suscripción: revisar el panel de Flow.",
        ],
        gravedad: "aviso",
      });
      return new NextResponse("reintentar", { status: 500 });
    }

    const orderDoc = ordersSnap.docs[0];
    const order = orderDoc.data();

    // Idempotencia — si la orden ya fue procesada, no volver a activar.
    if (
      order.estado === "paid" ||
      order.estado === "rejected" ||
      order.estado === "cancelled"
    ) {
      return new NextResponse("ok", { status: 200 });
    }

    // status 2 = pagado con éxito.
    if (status.status === 2) {
      // CORRECTITUD: nunca activar sin verificar que Flow confirma ESTA orden y
      // por al menos el monto esperado. Sin esto, un pago por un monto menor (o
      // de otra orden) podría activar el plan Pro indebidamente.
      const montoOk =
        typeof status.amount === "number" &&
        status.amount >= Number(order.amount ?? 0);
      const ordenOk =
        !status.commerceOrder || status.commerceOrder === order.commerceOrder;
      if (!montoOk || !ordenOk) {
        console.error(
          `[billing/webhook] Inconsistencia de pago: esperado monto=${order.amount} orden=${order.commerceOrder}, ` +
            `Flow reportó monto=${status.amount} orden=${status.commerceOrder}. No se activa.`,
        );
        await orderDoc.ref.update({
          estado: "rejected",
          flowStatus: status.status,
          motivo: "monto_o_orden_no_coincide",
          procesadoEn: new Date().toISOString(),
        });
        return new NextResponse("ok", { status: 200 });
      }

      const now = new Date();
      // Vencimiento: 1 mes calendario desde hoy.
      const venceEn = sumarUnMes(now);

      const batch = adminDb().batch();

      // Activar suscripción de la organización.
      batch.set(
        adminDb()
          .collection("subscriptions")
          .doc(order.orgId as string),
        {
          orgId: order.orgId,
          plan: order.plan,
          estado: "active",
          flowCommerceOrder: order.commerceOrder,
          flowToken: token,
          activadoEn: now.toISOString(),
          venceEn: venceEn.toISOString(),
          creadoEn: now.toISOString(),
          actualizadoEn: now.toISOString(),
        },
        { merge: true },
      );

      // Marcar la orden como completada.
      batch.update(orderDoc.ref, {
        estado: "paid",
        flowStatus: status.status,
        procesadoEn: now.toISOString(),
      });

      await batch.commit();
      console.log(
        `[billing/webhook] Suscripción activada: org=${order.orgId} plan=${order.plan}`,
      );
    } else if (status.status === 3 || status.status === 4) {
      // Pago rechazado (3) o anulado (4) — actualizar solo la orden.
      await orderDoc.ref.update({
        estado: status.status === 3 ? "rejected" : "cancelled",
        flowStatus: status.status,
        procesadoEn: new Date().toISOString(),
      });
    }
    // status 1 (pendiente: transferencia o pago diferido) u otro código: no se
    // toca la orden. Queda `pending` y NO se cierra la idempotencia, para que el
    // aviso posterior de "pagado" sí se procese. Se responde 200 (más abajo).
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
