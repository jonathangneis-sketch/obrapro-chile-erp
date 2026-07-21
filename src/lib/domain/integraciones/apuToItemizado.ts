import { Partida, UnidadMedida } from "@/types/core";

export interface APU {
  id: string;
  organizationId: string;
  proyectoId: string;
  codigo: string;
  descripcion: string;
  unidad: UnidadMedida;
  estado: "borrador" | "aprobado";
  costoDirectoTotal: number;
}

/**
 * Función pura que convierte un APU aprobado en una Partida del itemizado.
 * Si el APU no está aprobado, lanza un error o retorna null.
 */
export function apuToPartida(apu: APU, cantidadEstimada: number = 1): Partida {
  if (apu.estado !== "aprobado") {
    throw new Error(
      "Solo se pueden generar partidas a partir de APUs aprobados.",
    );
  }

  return {
    id: `partida_${apu.id}`, // Por defecto usar el ID del APU como base
    organizationId: apu.organizationId,
    proyectoId: apu.proyectoId,
    codigo: apu.codigo,
    descripcion: apu.descripcion,
    unidad: apu.unidad,
    cantidad: cantidadEstimada,
    precioUnitario: apu.costoDirectoTotal,
    avanceReal: 0,
    apuId: apu.id,
  };
}
