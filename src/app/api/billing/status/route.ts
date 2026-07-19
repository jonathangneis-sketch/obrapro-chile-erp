import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { Suscripcion } from "@/types/billing";

/**
 * GET /api/billing/status
 *
 * Retorna la suscripción activa de la organización del usuario autenticado.
 * Si no hay suscripción, retorna plan="free".
 *
 * Header: Authorization: Bearer <idToken>
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let organizationId: string;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.slice(7));
    organizationId =
      (decoded.organizationId as string | undefined) ?? `org_${decoded.uid}`;
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  const snap = await adminDb()
    .collection("subscriptions")
    .doc(organizationId)
    .get();

  if (!snap.exists) {
    return NextResponse.json({
      plan: "free",
      estado: "active",
      orgId: organizationId,
    });
  }

  const sub = snap.data() as Suscripcion;

  // Verificar si la suscripción está vencida.
  if (
    sub.estado === "active" &&
    sub.venceEn &&
    new Date(sub.venceEn) < new Date()
  ) {
    await snap.ref.update({
      estado: "past_due",
      actualizadoEn: new Date().toISOString(),
    });
    return NextResponse.json({ ...sub, estado: "past_due" });
  }

  return NextResponse.json(sub);
}
