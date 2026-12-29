/**
 * ObraPro Chile — Cupo de usuarios del plan (server-only).
 *
 * Límite de miembros que el plan de la organización permite, contando también las
 * invitaciones PENDIENTES (si no, se pueden emitir N invitaciones antes de que se
 * acepten y terminar con más miembros de los que el plan admite).
 *
 * Existe porque hasta sep-2026 solo `/api/org/invite` aplicaba el límite, y la
 * pantalla de Equipo usa `/api/org/invitations`: el plan gratuito (1 usuario)
 * podía invitar sin tope por esa vía. Las dos rutas comparten ahora esta función.
 *
 * Usa el Admin SDK: nunca importar desde código de cliente.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { getActivePlan } from "@/lib/services/planService";
import { planConfig, planLimits } from "@/types/billing";

export type ResultadoCupo =
  | { ok: true }
  | { ok: false; plan: string; maxUsuarios: number; mensaje: string };

export async function verificarCupoUsuarios(
  organizationId: string,
  members: Record<string, string>,
): Promise<ResultadoCupo> {
  // `getActivePlan` degrada a free si la suscripción no existe, no está activa o
  // venció — leer el campo `plan` crudo dejaba invitar con límites de Pro.
  const plan = await getActivePlan(organizationId);
  const { maxUsuarios } = planLimits(plan);
  if (maxUsuarios === Infinity) return { ok: true };

  const pendientes = await adminDb()
    .collection("invitaciones")
    .where("organizationId", "==", organizationId)
    .where("estado", "==", "pendiente")
    .get();
  const ocupados = Object.keys(members).length + pendientes.size;
  if (ocupados < maxUsuarios) return { ok: true };

  return {
    ok: false,
    plan,
    maxUsuarios,
    mensaje:
      `Tu plan ${planConfig(plan).nombre} permite un máximo de ${maxUsuarios} usuario${
        maxUsuarios === 1 ? "" : "s"
      } (miembros + invitaciones pendientes). Actualiza tu plan para agregar más miembros.`,
  };
}
