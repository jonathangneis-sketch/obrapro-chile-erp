import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { MENSAJE_SIN_PERMISO_PLAN, puedeGestionarPlan } from "@/lib/auth/gestionPlan";

/**
 * POST /api/billing/cancel
 *
 * Cancela la suscripción activa de la organización del usuario autenticado.
 * Baja el plan a "free" y marca el estado como "cancelled".
 *
 * Body JSON: { idToken: string, reason: string, comment?: string }
 *
 * Responde:
 *   200 { ok: true }
 *   400 { error: "..." }  — plan ya es free o no hay suscripción activa
 *   401 { error: "..." }  — token inválido, revocado o ausente
 *   403 { error: "..." }  — cuenta de portal, correo sin verificar o sin rol de
 *                           dueño/administrador
 *   500 { error: "..." }  — error interno
 */
export async function POST(request: NextRequest) {
  // ── 1. Autenticación ───────────────────────────────────────────────────────
  let body: { idToken?: string; reason?: string; comment?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  const { idToken, reason, comment } = body;
  if (!idToken) {
    return NextResponse.json({ error: "Token de autenticación requerido" }, { status: 401 });
  }

  // Sesión de staff con revocación comprobada (antes: `verifyIdToken` a secas,
  // sin rol: cualquier miembro podía cancelar el plan de la empresa).
  const ses = await verificarSesionStaffPorIdToken(idToken);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  if (!puedeGestionarPlan(ses.sesion)) {
    return NextResponse.json({ error: MENSAJE_SIN_PERMISO_PLAN }, { status: 403 });
  }
  const { uid, organizationId } = ses.sesion;

  // ── 2. Verificar suscripción activa ────────────────────────────────────────
  const db = adminDb();
  const subRef = db.collection("subscriptions").doc(organizationId);
  const subSnap = await subRef.get();

  if (!subSnap.exists) {
    return NextResponse.json(
      { error: "No se encontró una suscripción activa para esta organización." },
      { status: 400 },
    );
  }

  const subData = subSnap.data() as { plan?: string; estado?: string };

  if (subData.plan === "free") {
    return NextResponse.json(
      { error: "Esta cuenta ya está en el plan Gratuito." },
      { status: 400 },
    );
  }

  if (subData.estado === "cancelled") {
    return NextResponse.json(
      { error: "La suscripción ya fue cancelada anteriormente." },
      { status: 400 },
    );
  }

  // ── 3. Registrar cancelación y bajar a free (transacción atómica) ──────────
  try {
    await db.runTransaction(async (tx) => {
      // a) Actualizar la suscripción principal
      tx.update(subRef, {
        plan: "free",
        estado: "cancelled",
        cancelledAt: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      });

      // b) Registrar en audit log de cancelaciones
      const auditRef = db
        .collection("subscriptions")
        .doc(organizationId)
        .collection("cancellations")
        .doc();

      tx.set(auditRef, {
        uid,
        planAnterior: subData.plan,
        reason: reason ?? "not_specified",
        comment: comment ?? "",
        cancelledAt: FieldValue.serverTimestamp(),
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[billing/cancel] Error al cancelar suscripción:", err);
    return NextResponse.json(
      { error: "Error interno al procesar la cancelación. Intente nuevamente." },
      { status: 500 },
    );
  }
}
