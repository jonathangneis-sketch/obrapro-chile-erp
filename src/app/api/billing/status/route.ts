import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import type { Suscripcion } from "@/types/billing";
import { getActivePlan } from "@/lib/services/planService";
import { DIAS_GRACIA_SUSCRIPCION, resolverVigencia } from "@/lib/billing/vigencia";
import { leerOrdenesPendientes } from "@/lib/billing/ordenesPendientes";
import { marcarVencidaSiCorresponde } from "@/lib/billing/marcarVencida";

/** Debe coincidir con la ventana de `checkout` (órdenes pendientes = pago en curso). */
const VENTANA_PAGO_EN_CURSO_MIN = 30;

/** ¿Hay una orden de pago pendiente reciente? La pantalla no ofrece pagar de nuevo mientras tanto. */
async function hayPagoEnCurso(organizationId: string): Promise<boolean> {
  try {
    const ordenes = await leerOrdenesPendientes(adminDb(), organizationId);
    const limite = Date.now() - VENTANA_PAGO_EN_CURSO_MIN * 60_000;
    return ordenes.some((o) => Date.parse(o.creadoEn ?? "") >= limite);
  } catch {
    return false;
  }
}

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
 * Retorna la suscripción de la organización del usuario autenticado.
 * Si no hay suscripción, retorna plan="free". `planEfectivo` es el plan que rige
 * hoy en servidor (vigencia + gracia + cancelación al vencer); la interfaz debe
 * usar ese campo para los candados.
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
    const decoded = await verificarIdToken(authHeader.slice(7));
    const invitado = denyIfAnonimo(decoded);
    if (invitado) return invitado;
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

  const pagoEnCurso = await hayPagoEnCurso(organizationId);

  if (!snap.exists) {
    return NextResponse.json({
      plan: "free",
      planEfectivo: "free",
      estado: "active",
      fase: "gratuito",
      pagoEnCurso,
      orgId: organizationId,
      claimsActualizados,
    });
  }

  let sub = snap.data() as Suscripcion;

  // COB-11: una sola verdad. `planEfectivo` es lo que el servidor aplica hoy
  // (incluye gracia y cancelación al vencer); `plan` es el contratado. Si la
  // fecha de vencimiento ya pasó, el estado se deja en `past_due` (o
  // `cancelled` si había cancelado al vencer) dentro de una transacción que
  // relee el documento: si el pago se confirmó entretanto, no se pisa (C-1).
  if (sub.estado === "active" && sub.venceEn && new Date(sub.venceEn) < new Date()) {
    const r = await marcarVencidaSiCorresponde(snap.ref);
    if (r.sub) sub = r.sub as unknown as Suscripcion;
  }
  const estado = sub.estado;
  const vigencia = resolverVigencia(sub);

  return NextResponse.json({
    ...sub,
    estado,
    planEfectivo: vigencia.planEfectivo,
    fase: vigencia.fase,
    enGracia: vigencia.fase === "en_gracia",
    graciaHasta: vigencia.graciaHasta,
    diasGracia: DIAS_GRACIA_SUSCRIPCION,
    diasParaVencer: vigencia.diasParaVencer,
    cancelaAlVencer: Boolean(sub.cancelaAlVencer),
    pagoEnCurso,
    claimsActualizados,
  });
}
