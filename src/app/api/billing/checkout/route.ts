import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { createFlowPayment, flowConfigured } from "@/lib/services/flowService";
import { PLANES } from "@/types/billing";
import type { Plan } from "@/types/billing";

/**
 * POST /api/billing/checkout
 *
 * Inicia una sesión de pago en Flow para suscribir una organización al plan Pro.
 * Requiere autenticación (idToken en body). Retorna la URL de redirección a Flow.
 *
 * Body: { idToken: string, plan: "pro" }
 */
export async function POST(request: NextRequest) {
  if (!flowConfigured()) {
    return NextResponse.json(
      {
        error:
          "Pasarela de pago no configurada. Configura FLOW_API_KEY y FLOW_SECRET_KEY.",
      },
      { status: 503 },
    );
  }

  let body: { idToken?: string; plan?: string };
  try {
    body = (await request.json()) as { idToken?: string; plan?: string };
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const { idToken, plan = "pro" } = body;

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
