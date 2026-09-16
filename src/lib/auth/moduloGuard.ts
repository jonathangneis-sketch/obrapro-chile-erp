/**
 * Guardia de PLAN para rutas de API (server-only).
 *
 * Va SIEMPRE después de la guardia de sesión/rol, nunca en su lugar: primero
 * "¿quién eres y qué rol tienes?" (`verificarSesionStaff`) y después "¿tu
 * empresa contrató este módulo?" (esto). Un 403 por rol y un 402 por plan son
 * problemas distintos y se resuelven con personas distintas — el primero lo
 * arregla el administrador de la cuenta, el segundo no lo puede arreglar nadie
 * sin pasar por caja.
 *
 * Usa `getActivePlan()`, que ya degrada a `free` si la suscripción no existe,
 * no está activa o venció.
 */

import { getActivePlan } from "@/lib/services/planService";
import {
  mensajeModuloNoIncluido,
  planIncluyeModulo,
  type ModuloPlan,
} from "@/lib/domain/billing/moduloAcceso";

export type ResultadoModulo =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * ¿El plan de esta organización habilita el módulo?
 *
 * Devuelve 402 (Payment Required) y no 403: el 403 le dice al usuario "no
 * tienes permiso", que acá sería mentira — sí tiene permiso, lo que falta es
 * que la organización contrate el módulo.
 */
export async function verificarModuloDelPlan(
  organizationId: string,
  modulo: ModuloPlan,
): Promise<ResultadoModulo> {
  const plan = await getActivePlan(organizationId);
  if (planIncluyeModulo(plan, modulo)) return { ok: true };
  return { ok: false, status: 402, error: mensajeModuloNoIncluido(modulo) };
}
