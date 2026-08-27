"use server";

import { revalidatePath } from "next/cache";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { Proyecto } from "@/lib/domain/proyectos/models";

export async function getProyectosAction() {
  try {
    const proyectos = await ProyectoRepository.getAll();
    return { success: true, data: proyectos };
  } catch (error) {
    // Si es error de autenticación (usuarios no logueados directamente al dashboard),
    // retornar array vacío en vez de propagar el error
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage.includes("No authenticated user") || errorMessage.includes("No authenticated")) {
      console.warn("[getProyectosAction] User not authenticated - returning empty array");
      return { success: true, data: [] };
    }
    console.error("Error fetching proyectos:", error);
    return { success: false, error: "Error al obtener los proyectos" };
  }
}

export async function createProyectoAction(data: Omit<Proyecto, "id" | "organizationId" | "creadoEn" | "actualizadoEn">) {
  try {
    const id = await ProyectoRepository.create(data);
    revalidatePath("/dashboard/proyectos");
    return { success: true, id };
  } catch (error) {
    console.error("Error creating proyecto:", error);
    return { success: false, error: "Error al crear el proyecto" };
  }
}
