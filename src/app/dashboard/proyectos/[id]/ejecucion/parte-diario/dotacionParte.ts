import { rutDeFicha } from "@/lib/rut";
import { estadoAsistenciaRegistrada } from "@/lib/domain/obra/estadoAsistenciaParteDiario";
import { listarDotacion } from "@/lib/services/dotacionClient";
import type { ParteDiarioData } from "@/lib/services/parteDiarioService";
import { esErrorPorPlan } from "@/lib/utils/errorConsultaApi";
import type { TrabajadorParteDiario } from "./store";

export interface DotacionParte {
  /** false: el plan de la empresa no incluye la dotación (402). */
  incluida: boolean;
  trabajadores: TrabajadorParteDiario[];
}

/**
 * Dotación de la obra para el parte. El parte es una función de obra y abre con
 * cualquier plan: solo el 402 deja la asistencia fuera. Todo otro error se
 * propaga y la página no abre, porque a ciegas podría pisar lo guardado.
 *
 * Va por el servidor: el jefe de terreno no lee la ficha completa (sueldo,
 * banco) desde Firestore; recibe solo nombre, cargo y RUT.
 */
export async function leerDotacionParte(proyectoId: string): Promise<DotacionParte> {
  try {
    const lista = await listarDotacion(proyectoId);
    return {
      incluida: true,
      trabajadores: lista.map((t) => ({
        id: t.id,
        nombre: `${t.nombres} ${t.apellidos}`,
        cargo: t.cargoId || "Sin Cargo",
        rut: rutDeFicha(t.rut, t.id),
        estado: "sin_registro",
      })),
    };
  } catch (error) {
    if (!esErrorPorPlan(error)) throw error;
    return { incluida: false, trabajadores: [] };
  }
}

/**
 * Filas de asistencia al abrir un parte ya guardado. Sin dotación en el plan se
 * muestran las que quedaron guardadas (solo lectura: el guardado no las envía).
 * Con dotación, se suma a quienes estaban guardados y ya no están en la obra.
 */
export function asistenciaDelParte(
  dotacion: DotacionParte,
  guardada: ParteDiarioData["asistencia"],
): TrabajadorParteDiario[] {
  const guardadas = (guardada ?? []).map((a) => ({
    id: a.trabajadorId,
    nombre: a.nombre,
    cargo: a.cargo,
    rut: a.rut,
    estado: estadoAsistenciaRegistrada(a.estado),
  }));
  if (!dotacion.incluida) return guardadas;
  const porId = new Map(guardadas.map((g) => [g.id, g]));
  const enDotacion = new Set(dotacion.trabajadores.map((t) => t.id));
  return [
    ...dotacion.trabajadores.map((t) => ({
      ...t,
      estado: porId.get(t.id)?.estado ?? t.estado,
    })),
    // Quien ya no está en la obra sí trabajó ese día: su fila no se pierde.
    ...guardadas.filter((g) => !enDotacion.has(g.id)),
  ];
}
