/**
 * Límite de proyectos según el plan de la organización (server-only).
 *
 * Única fuente de esta regla: la usan `POST /api/projects` (pantalla "Nuevo
 * proyecto"), la creación de proyecto desde una licitación ganada o una
 * propuesta aceptada, y la reapertura de un proyecto archivado.
 *
 * Solo cuentan los proyectos que consumen cupo (ver `estadoConsumeCupo`): los
 * terminados y archivados no. Se lee por `organizationId` y se filtra en
 * memoria: un `not-in` sobre `estado` pediría un índice nuevo y además dejaría
 * fuera a los proyectos antiguos que no tienen el campo.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { getActivePlan } from "@/lib/services/planService";
import { limitesDeSuscripcion, planConfig } from "@/types/billing";
import { estadoConsumeCupo, mensajeLimiteProyectos } from "@/lib/domain/proyectos/cupoProyectos";

export { estadoConsumeCupo } from "@/lib/domain/proyectos/cupoProyectos";

export type ResultadoLimiteProyectos = { ok: true } | { ok: false; error: string; upgrade: true };

export async function comprobarLimiteProyectos(organizationId: string): Promise<ResultadoLimiteProyectos> {
  const plan = await getActivePlan(organizationId);
  // Constructora (`pro`): quien la contrató antes de la oferta vigente conserva
  // proyectos ilimitados, así que hay que mirar la suscripción.
  // Si esa lectura falla, se trata como contrato anterior (sin tope): un error
  // pasajero no debe bloquear a quien paga; el plan ya viene verificado.
  let ofertaPlanes: string | undefined;
  if (plan === "pro") {
    try {
      const sub = await adminDb().collection("subscriptions").doc(organizationId).get();
      ofertaPlanes = (sub.data() as { ofertaPlanes?: string } | undefined)?.ofertaPlanes;
    } catch {
      ofertaPlanes = undefined;
    }
  }
  const maxProyectos = limitesDeSuscripcion(plan, ofertaPlanes).maxProyectos;
  if (!Number.isFinite(maxProyectos)) return { ok: true };
  const snap = await adminDb().collection("proyectos").where("organizationId", "==", organizationId).get();
  const activos = snap.docs.filter((d) => {
    const data = d.data() as { estado?: unknown; fase?: unknown };
    return estadoConsumeCupo(data.estado, data.fase);
  }).length;
  if (activos >= maxProyectos) {
    return {
      ok: false,
      error: mensajeLimiteProyectos(plan, planConfig(plan).nombre, maxProyectos),
      upgrade: true,
    };
  }
  return { ok: true };
}
