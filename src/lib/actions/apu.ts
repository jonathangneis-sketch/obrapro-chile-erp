"use server";

import { revalidatePath } from "next/cache";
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
    revalidatePath("/dashboard/apu");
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
    revalidatePath("/dashboard/apu");
    return { success: true, id: data.id };
  } catch (error) {
    console.error("Error creating APU:", error);
    return { success: false, error: "Error al ensamblar el APU" };
  }
}

// --- UTILIDADES DEV (SEEDER) ---

export async function seedRecursosBaseAction() {
  try {
    const context = await getContextFromCurrentUser();
    const recursosBase = [
      { codigo: "MAT-001", descripcion: "Cemento Melón Especial 25kg", categoria: "MATERIAL", unidad: "un", precioBase: 4800, moneda: "CLP", activo: true, proveedor: "Sodimac" },
      { codigo: "MAT-002", descripcion: "Hormigón Preparado H30", categoria: "MATERIAL", unidad: "m3", precioBase: 85000, moneda: "CLP", activo: true, proveedor: "ReadyMix" },
      { codigo: "MAT-003", descripcion: "Madera Pino Bruto 2x4", categoria: "MATERIAL", unidad: "un", precioBase: 2500, moneda: "CLP", activo: true, proveedor: "Imperial" },
      { codigo: "MAT-004", descripcion: "Cerámica Piso 45x45", categoria: "MATERIAL", unidad: "m2", precioBase: 6500, moneda: "CLP", activo: true, proveedor: "Easy" },
      { codigo: "MAT-005", descripcion: "Pintura Esmalte al Agua", categoria: "MATERIAL", unidad: "gl", precioBase: 24000, moneda: "CLP", activo: true, proveedor: "Ceresita" },
      { codigo: "MAT-006", descripcion: "Acero Estructural A36", categoria: "MATERIAL", unidad: "kg", precioBase: 1200, moneda: "CLP", activo: true, proveedor: "Aceros AZA" },
      { codigo: "MO-001", descripcion: "Jornal / Ayudante", categoria: "MANO_OBRA", unidad: "día", precioBase: 35000, moneda: "CLP", activo: true },
      { codigo: "MO-002", descripcion: "Maestro Primera Albañil", categoria: "MANO_OBRA", unidad: "día", precioBase: 55000, moneda: "CLP", activo: true },
      { codigo: "MO-003", descripcion: "Maestro Gásfiter Certificado", categoria: "MANO_OBRA", unidad: "día", precioBase: 65000, moneda: "CLP", activo: true },
      { codigo: "EQ-001", descripcion: "Retroexcavadora", categoria: "EQUIPO", unidad: "hora", precioBase: 28000, moneda: "CLP", activo: true },
    ];

    for (const r of recursosBase) {
      await repo.createResource(r, context.organizationId);
    }

    revalidatePath("/dashboard/apu");
    return { success: true, message: "10 Recursos creados exitosamente" };
  } catch (error) {
    console.error("Error seeding resources:", error);
    return { success: false, error: "Error al inyectar recursos base" };
  }
}
