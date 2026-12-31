import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { MENSAJE_SIN_PERMISO_PLAN, puedeGestionarPlan } from "@/lib/auth/gestionPlan";
import { resolverVigencia } from "@/lib/billing/vigencia";

const MAX_MOTIVO = 100;
const MAX_COMENTARIO = 2000;

/**
 * POST /api/billing/cancel
 *
 * Cancela la suscripción de la organización del usuario autenticado.
 *
 * COB-08: si ya pagó y sigue al día, NO corta el acceso al instante: marca
 * `cancelaAlVencer` y el plan pagado se mantiene hasta `venceEn`; después
 * `getActivePlan` baja a gratuito solo (no hay cobro automático que cancelar,
 * así que no se renovará). Volver a pagar antes de esa fecha anula la
 * cancelación. Si la suscripción ya venció (o está en gracia), no hay nada
 * pagado que conservar: baja a "free" y queda "cancelled" de inmediato.
 *
 * Body JSON: { idToken: string, reason: string, comment?: string }
 *
 * Responde:
 *   200 { ok: true, cancelaAlVencer: boolean, venceEn?: string }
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

  const { idToken, reason, comment } = body ?? {};
  if (!idToken || typeof idToken !== "string") {
    return NextResponse.json({ error: "Token de autenticación requerido" }, { status: 401 });
  }

  // Motivo y comentario quedan en la bitácora: solo texto y con tope.
  const textoValido = (v: unknown, max: number) =>
    v === undefined || v === null || (typeof v === "string" && v.length <= max);
  if (!textoValido(reason, MAX_MOTIVO) || !textoValido(comment, MAX_COMENTARIO)) {
    return NextResponse.json(
      { error: "El motivo o el comentario no son válidos: el comentario admite hasta 2.000 caracteres." },
      { status: 400 },
    );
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

  const subData = subSnap.data() as {
    plan?: string;
    estado?: string;
    venceEn?: string;
    cancelaAlVencer?: boolean;
  };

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

  if (subData.cancelaAlVencer) {
    return NextResponse.json(
      {
        error: "La suscripción ya está cancelada: tu plan sigue activo hasta la fecha de vencimiento.",
      },
      { status: 400 },
    );
  }

  // Sin gracia: "al día" significa pagada y sin vencer.
  const vigencia = resolverVigencia(subData, new Date(), 0);
  const alDia = vigencia.fase === "vigente";

  // ── 3. Registrar cancelación (transacción atómica) ─────────────────────────
  try {
    await db.runTransaction(async (tx) => {
      // a) Actualizar la suscripción principal
      if (alDia) {
        // Conserva lo ya pagado: plan y estado no cambian hasta `venceEn`.
        tx.update(subRef, {
          cancelaAlVencer: true,
          cancelledAt: FieldValue.serverTimestamp(),
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      } else {
        tx.update(subRef, {
          plan: "free",
          estado: "cancelled",
          cancelledAt: FieldValue.serverTimestamp(),
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      }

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
        modo: alDia ? "al_vencer" : "inmediata",
        cancelledAt: FieldValue.serverTimestamp(),
      });
    });

    return NextResponse.json({
      ok: true,
      cancelaAlVencer: alDia,
      ...(alDia && subData.venceEn ? { venceEn: subData.venceEn } : {}),
    });
  } catch (err) {
    console.error("[billing/cancel] Error al cancelar suscripción:", err);
    return NextResponse.json(
      { error: "Error interno al procesar la cancelación. Intente nuevamente." },
      { status: 500 },
    );
  }
}
