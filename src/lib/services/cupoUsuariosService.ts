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
 * Invitaciones vencidas (30-dic-2026): no ocupan cupo aunque sigan «pendiente».
 *
 * Invitados de solo lectura (30-dic-2026): quien entra con tenancy `lector`
 * (ITO, mandante, subcontratista; ver `ROLES_SOLO_LECTURA`) NO ocupa cupo, ni
 * como miembro ni como invitación pendiente. Cobrar por cada invitado empuja a
 * compartir claves y se pierde quién hizo qué. Un lector nunca escribe (lo
 * aseguran `rolesOrg.ts` y las reglas), así que no abre capacidad pagada.
 *
 * Usa el Admin SDK: nunca importar desde código de cliente.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { getActivePlan } from "@/lib/services/planService";
import { planConfig, planLimits } from "@/types/billing";
import { contarCupoOcupado } from "@/lib/auth/cupoEquipo";

export type ResultadoCupo =
  | { ok: true }
  | { ok: false; plan: string; maxUsuarios: number; mensaje: string };

/** Tenancy que no ocupa cupo del plan: invitado de solo lectura. */
const TENANCY_INVITADO = "lector";

export async function verificarCupoUsuarios(
  organizationId: string,
  members: Record<string, string>,
  /** Tenancy de la persona que se quiere sumar (`owner`/`editor`/`lector`). */
  tenancyNueva?: string,
): Promise<ResultadoCupo> {
  if (tenancyNueva === TENANCY_INVITADO) return { ok: true };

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
  // Invitaciones vencidas y de solo lectura no ocupan cupo (`contarCupoOcupado`,
  // la misma cuenta que hace la pantalla de Equipo).
  const ocupados = pendientes.docs
    ? contarCupoOcupado(
        Object.values(members),
        pendientes.docs.map((d) => d.data() as Record<string, unknown>),
      )
    : contarCupoOcupado(Object.values(members), []) + pendientes.size;
  if (ocupados < maxUsuarios) return { ok: true };

  return {
    ok: false,
    plan,
    maxUsuarios,
    mensaje:
      `Tu plan ${planConfig(plan).nombre} permite un máximo de ${maxUsuarios} usuario${
        maxUsuarios === 1 ? "" : "s"
      } interno${maxUsuarios === 1 ? "" : "s"} (miembros + invitaciones pendientes). Los invitados de solo lectura no ocupan cupo. Actualiza tu plan para agregar más miembros.`,
  };
}
