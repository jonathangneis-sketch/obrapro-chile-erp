import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { Suscripcion } from "@/types/billing";
import { getActivePlan } from "@/lib/services/planService";

/**
 * Si el claim `plan` del token no coincide con el plan vigente, se vuelve a
 * estampar (conservando los demás claims) y se avisa al cliente para que
 * refresque su token.
 *
 * Sin esto, una empresa que pagaba seguía con `plan: "free"` en el token —el
 * claim solo se escribía al registrarse o al cambiar de organización— y las
 * reglas de Firestore le bloqueaban las escrituras de RR.HH., finanzas y
 * abastecimiento que acababa de contratar («PERMISSION_DENIED» al guardar).
 */
async function sincronizarClaimPlan(
  uid: string,
  planDelToken: unknown,
  organizationId: string,
): Promise<boolean> {
  try {
    const planVigente = await getActivePlan(organizationId);
    if (planDelToken === planVigente) return false;
    const usuario = await adminAuth().getUser(uid);
    const claims = (usuario.customClaims ?? {}) as Record<string, unknown>;
    // Solo si el token es de ESTA organización: nunca se toca el claim de otra.
    if (claims.organizationId !== organizationId) return false;
    if (claims.plan === planVigente) return true; // ya estaba: solo falta refrescar
    await adminAuth().setCustomUserClaims(uid, { ...claims, plan: planVigente });
    return true;
  } catch (err) {
    console.warn("[api/billing/status] No se pudo sincronizar el claim de plan:", err);
    return false;
  }
}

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
  let claimsActualizados = false;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.slice(7));
    organizationId =
      (decoded.organizationId as string | undefined) ?? `org_${decoded.uid}`;
    if (decoded.organizationId && decoded.portal !== true) {
      claimsActualizados = await sincronizarClaimPlan(
        decoded.uid,
        decoded.plan,
        organizationId,
      );
    }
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
      claimsActualizados,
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
    return NextResponse.json({ ...sub, estado: "past_due", claimsActualizados });
  }

  return NextResponse.json({ ...sub, claimsActualizados });
}
