"use server";

import { revalidatePath } from "next/cache";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { PropuestaComercial, EstadoPropuesta } from "@/lib/domain/crm/models";

export async function getPropuestasAction() {
  try {
    const propuestas = await CRMRepository.getAllPropuestas();
    return { success: true, data: propuestas };
  } catch (error) {
    console.error("Error fetching propuestas:", error);
    return { success: false, error: "Error al obtener las propuestas" };
  }
}

export async function createPropuestaAction(data: Omit<PropuestaComercial, "id" | "organizationId" | "creadoEn" | "actualizadoEn">) {
  try {
    const id = await CRMRepository.createPropuesta(data);
    revalidatePath("/dashboard/crm");
    return { success: true, id };
  } catch (error) {
    console.error("Error creating propuesta:", error);
    return { success: false, error: "Error al crear la propuesta comercial" };
  }
}

export async function updatePropuestaEstadoAction(id: string, nuevoEstado: EstadoPropuesta) {
  try {
    await CRMRepository.updatePropuesta(id, { estado: nuevoEstado });
    revalidatePath("/dashboard/crm");
    return { success: true };
  } catch (error) {
    console.error("Error updating propuesta:", error);
    return { success: false, error: "Error al actualizar estado" };
  }
}
