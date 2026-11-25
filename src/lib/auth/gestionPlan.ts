/**
 * OBRAPRO CHILE — Quién puede gestionar el plan de pago de la organización.
 *
 * Contratar, pagar o cancelar el plan cambia lo que TODA la organización puede
 * hacer (el candado de plan corta las escrituras de RRHH y finanzas), así que no
 * puede quedar abierto a cualquier miembro. Hasta nov-2026 `/api/billing/cancel`
 * y `/api/billing/checkout` solo verificaban que el token fuera válido: un
 * lector o un bodeguero podía cancelar el plan de la empresa.
 *
 * Pueden gestionarlo el dueño de la organización (tenancy `owner`) y los roles
 * de administración. El dueño se acepta aunque su `rolAplicacion` falte: las
 * cuentas antiguas creadas antes del RBAC granular no tienen ese claim y no
 * deben quedar fuera de su propia suscripción.
 */
import type { SesionStaff } from "@/lib/auth/apiSession";

export const ROLES_GESTION_PLAN: readonly string[] = ["SUPER_ADMIN", "ADMIN"];

export function puedeGestionarPlan(
  sesion: Pick<SesionStaff, "role" | "rolAplicacion">,
): boolean {
  return sesion.role === "owner" || ROLES_GESTION_PLAN.includes(sesion.rolAplicacion);
}

export const MENSAJE_SIN_PERMISO_PLAN =
  "Solo el dueño o un administrador de la organización puede gestionar el plan.";
