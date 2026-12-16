/**
 * Límite de proyectos según el plan de la organización (server-only).
 *
 * Única fuente de esta regla: la usan `POST /api/projects` (pantalla "Nuevo
 * proyecto") y la creación de proyecto desde una licitación ganada o una
 * propuesta aceptada. Antes la regla vivía solo dentro de la ruta y el flujo
 * de licitaciones se la saltaba.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";

export type ResultadoLimiteProyectos = { ok: true } | { ok: false; error: string; upgrade: true };

export async function comprobarLimiteProyectos(organizationId: string): Promise<ResultadoLimiteProyectos> {
  const plan = await getActivePlan(organizationId);
  const maxProyectos = planLimits(plan).maxProyectos;
  if (!Number.isFinite(maxProyectos)) return { ok: true };
  const snap = await adminDb().collection("proyectos").where("organizationId", "==", organizationId).get();
  if (snap.docs.length >= maxProyectos) {
    return {
      ok: false,
      error: `Tu plan ${plan} permite ${maxProyectos} proyecto(s). Actualiza a Pro para crear proyectos ilimitados.`,
      upgrade: true,
    };
  }
  return { ok: true };
}
