import { UnidadMedida } from "@/types/core";

export interface CalculoBase {
  id: string;
  estado: "borrador" | "aprobado" | "rechazado";
  materiales: Array<{
    id: string;
    descripcion: string;
    cantidad: number;
    unidad: UnidadMedida;
  }>;
}

export interface CalculoEstructural extends CalculoBase {
  tipo: "estructural";
}
export interface CalculoTermico extends CalculoBase {
  tipo: "termico";
}
export interface CalculoSanitario extends CalculoBase {
  tipo: "sanitario";
}

export interface MaterialRequerido {
  materialId: string;
  descripcion: string;
  cantidad: number;
  unidad: UnidadMedida;
  origen: "estructural" | "termico" | "sanitario" | "electrico";
  partidaSugerida?: string;
}

/**
 * Función pura que extrae materiales de un cálculo técnico aprobado
 * para sugerirlos en el módulo de APU.
 */
export function extraerMaterialesDeCalculo(
  calculo: CalculoEstructural | CalculoTermico | CalculoSanitario,
): MaterialRequerido[] {
  if (calculo.estado !== "aprobado") {
    return [];
  }

  return calculo.materiales.map((mat) => ({
    materialId: mat.id,
    descripcion: mat.descripcion,
    cantidad: mat.cantidad,
    unidad: mat.unidad,
    origen: calculo.tipo as MaterialRequerido["origen"],
  }));
}
