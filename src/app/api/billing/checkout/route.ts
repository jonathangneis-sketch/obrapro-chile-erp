import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { createFlowPayment, flowConfigured } from "@/lib/services/flowService";
import { PLANES } from "@/types/billing";
import type { Plan } from "@/types/billing";
import { getClientIP, rateLimitedResponse } from "@/lib/security/apiAuth";
import { checkRateLimitAsync, EXPORT_RATE_LIMIT } from "@/lib/security/rateLimit";

/**
 * POST /api/billing/checkout
 *
 * Inicia una sesión de pago en Flow para suscribir una organización al plan Pro.
 * Requiere autenticación (idToken en body). Retorna la URL de redirección a Flow.
 *
 * Body: { idToken: string, plan: "pro" }  (se acepta también `token`)
 *
 * ⚠ 2026-10-07: el 2026-09-21 este archivo se cambió a Stripe, pero producción
 * nunca tuvo claves de Stripe (solo FLOW_API_KEY/FLOW_SECRET_KEY) y el webhook
 * que activa la suscripción (/api/billing/webhook) es el de Flow. Resultado:
 * todo cliente que elegía un plan pagado recibía "No se pudo crear la sesión de
 * pago con Stripe". billing.test.ts lo detectaba y se estaba saltando con
 * --no-verify. Se vuelve a Flow, conservando el límite de intentos.
 */
export async function POST(request: NextRequest) {
  const rl = await checkRateLimitAsync(`checkout:${getClientIP(request)}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  if (!flowConfigured()) {
    return NextResponse.json(
      {
        error:
          "Pasarela de pago no configurada. Configura FLOW_API_KEY y FLOW_SECRET_KEY.",
      },
      { status: 503 },
    );
  }

  let body: { idToken?: string; token?: string; plan?: string };
  try {
    body = (await request.json()) as { idToken?: string; token?: string; plan?: string };
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const { plan = "pro" } = body;
  const idToken = body.idToken ?? body.token;

  if (!idToken) {
    return NextResponse.json(
      { error: "Token de sesión requerido" },
      { status: 401 },
    );
  }

  const planConfig = PLANES.find((p) => p.id === plan);
  if (!planConfig || planConfig.precioCLP <= 0) {
    return NextResponse.json(
      { error: "Plan no válido para pago online" },
      { status: 400 },
    );
  }

  // Verificar token y obtener datos del usuario.
  let uid: string;
  let email: string;
  let organizationId: string;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    email = decoded.email ?? "";
    organizationId =
      (decoded.organizationId as string | undefined) ?? `org_${uid}`;
  } catch {
    return NextResponse.json(
      { error: "Token inválido o expirado" },
      { status: 401 },
    );
  }

  // Verificar que el usuario pertenece a la organización.
  const orgSnap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organización no encontrada" },
      { status: 404 },
    );
  }

  // Generar order ID único y reproducible para esta org + mes.
  const now = new Date();
  const periodo = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const commerceOrder = `OP-${organizationId.slice(-8)}-${periodo}-${Date.now()}`;

  const origin =
    request.headers.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "";

  try {
    const payment = await createFlowPayment({
      commerceOrder,
      subject: `ObraPro ${planConfig.nombre} — ${periodo}`,
      amount: planConfig.precioCLP,
      email,
      urlConfirmation: `${origin}/api/billing/webhook`,
      urlReturn: `${origin}/dashboard/billing?status=pendiente`,
    });

    // Guardar la orden pendiente para verificarla en el webhook.
    await adminDb()
      .collection("billing_orders")
      .doc(commerceOrder)
      .set({
        commerceOrder,
        orgId: organizationId,
        uid,
        plan: plan as Plan,
        amount: planConfig.precioCLP,
        flowToken: payment.token,
        estado: "pending",
        creadoEn: new Date().toISOString(),
      });

    return NextResponse.json({
      redirectUrl: payment.redirectUrl,
      token: payment.token,
    });
  } catch (error) {
    console.error("[billing/checkout] Error Flow:", error);
    return NextResponse.json(
      { error: "Error al iniciar el pago. Intenta nuevamente." },
      { status: 502 },
    );
  }
}
