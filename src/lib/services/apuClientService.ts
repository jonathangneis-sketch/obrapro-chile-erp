/**
 * Servicio de APU / recursos — se ejecuta en el NAVEGADOR.
 *
 * Antes vivía en `lib/actions/apu.ts` como Server Actions, pero `APURepository`
 * usa el SDK cliente de Firestore, que en el servidor no tiene sesión
 * (`auth.currentUser` no existe): todas las llamadas fallaban con "No
 * authenticated user" y el Maestro de APUs siempre aparecía vacío. Mismas firmas
 * y mismo formato de respuesta `{ success, data | error }`.
 */

import { APURepository } from "@/lib/repositories/APURepository";
import { getContextFromCurrentUser } from "@/lib/repositories/base";
import { Resource, APU } from "@/types/apu";

const repo = new APURepository();

// --- RECURSOS (Maestro de Materiales/Mano de Obra) ---

export async function getResourcesAction() {
  try {
    const context = await getContextFromCurrentUser();
    const resources = await repo.listResourcesByOrganization(context.organizationId);
    return { success: true, data: resources as Resource[] };
  } catch (error) {
    console.error("Error fetching resources:", error);
    return { success: false, error: "Error al obtener catálogo de recursos" };
  }
}

export async function createResourceAction(
  data: Omit<Resource, "id" | "organizationId" | "creadoEn" | "actualizadoEn">,
) {
  try {
    const context = await getContextFromCurrentUser();
    const id = await repo.createResource(data, context.organizationId);
    return { success: true, id };
  } catch (error) {
    console.error("Error creating resource:", error);
    return { success: false, error: "Error al crear recurso" };
  }
}

// --- APUs (Análisis de Precios Unitarios) ---

export async function getApusAction() {
  try {
    const context = await getContextFromCurrentUser();
    const apus = await repo.listByOrganization(context.organizationId);
    return { success: true, data: apus };
  } catch (error) {
    console.error("Error fetching APUs:", error);
    return { success: false, error: "Error al obtener maestro de APUs" };
  }
}

export async function createApuAction(
  data: Omit<APU, "organizationId" | "creadoEn" | "actualizadoEn">,
) {
  try {
    const context = await getContextFromCurrentUser();
    await repo.create({
      ...data,
      organizationId: context.organizationId,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    } as unknown as APU);
    return { success: true, id: data.id };
  } catch (error) {
    console.error("Error creating APU:", error);
    return { success: false, error: "Error al ensamblar el APU" };
  }
}
