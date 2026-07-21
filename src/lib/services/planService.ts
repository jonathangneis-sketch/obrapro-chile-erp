/**
 * ObraPro Chile — Resolución del plan activo (server-only).
 *
 * Fuente de verdad del plan de una organización para enforcement server-side.
 * Lee `subscriptions/{orgId}` con Admin SDK y degrada a `free` si:
 *   - no hay suscripción,
 *   - la suscripción no está activa, o
 *   - está vencida (venceEn en el pasado).
 *
 * NUNCA importar desde código de cliente (usa Admin SDK). En el cliente, usar el
 * hook useSubscription() que consulta /api/billing/status.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { planLimits, type Plan, type PlanLimits } from "@/types/billing";

export async function getActivePlan(organizationId: string): Promise<Plan> {
  try {
    const snap = await adminDb()
      .collection("subscriptions")
      .doc(organizationId)
      .get();
    if (!snap.exists) return "free";
    const sub = snap.data() as {
      plan?: Plan;
      estado?: string;
      venceEn?: string;
    };
    if (sub.estado !== "active") return "free";
    if (sub.venceEn && new Date(sub.venceEn).getTime() < Date.now())
      return "free";
    return sub.plan ?? "free";
  } catch {
    // Ante cualquier error, degradar a free (nunca conceder Pro por defecto).
    return "free";
  }
}

/** Plan + sus límites en una sola llamada (conveniencia para endpoints). */
export async function getPlanWithLimits(
  organizationId: string,
): Promise<{ plan: Plan; limits: PlanLimits }> {
  const plan = await getActivePlan(organizationId);
  return { plan, limits: planLimits(plan) };
}
