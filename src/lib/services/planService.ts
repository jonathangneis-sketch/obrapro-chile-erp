/**
 * ObraPro Chile — Resolución del plan activo (server-only).
 *
 * Fuente de verdad del plan de una organización para enforcement server-side.
 * Lee `subscriptions/{orgId}` con Admin SDK y degrada a `free` si:
 *   - no hay suscripción,
 *   - la suscripción no está activa (p. ej. cancelada), o
 *   - está vencida y ya pasó el período de gracia (`DIAS_GRACIA_SUSCRIPCION`,
 *     ver `lib/billing/vigencia.ts`), o venció una suscripción cancelada al
 *     vencer (esa no tiene gracia).
 * Una suscripción cancelada con `cancelaAlVencer` conserva el plan pagado hasta
 * `venceEn` (COB-08).
 *
 * NUNCA importar desde código de cliente (usa Admin SDK). En el cliente, usar el
 * hook useSubscription() que consulta /api/billing/status.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { planLimits, type Plan, type PlanLimits } from "@/types/billing";
import { resolverVigencia } from "@/lib/billing/vigencia";

export async function getActivePlan(organizationId: string): Promise<Plan> {
  try {
    const snap = await adminDb()
      .collection("subscriptions")
      .doc(organizationId)
      .get();
    if (!snap.exists) return "free";
    return resolverVigencia(
      snap.data() as Parameters<typeof resolverVigencia>[0],
    ).planEfectivo;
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
