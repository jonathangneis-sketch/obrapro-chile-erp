import { acumuladoDeOtrosPartes } from "@/lib/domain/obra/avanceParteDiario";
import type { ParteDiarioData } from "@/lib/services/parteDiarioService";
import type { Partida } from "@/lib/services/presupuestoMaestroService";
import type { PartidaAvance } from "./store";

/**
 * Partidas del presupuesto con lo avanzado en este parte.
 *
 * El dato físico es `cantidadEjecutada` (metros, kilos), nunca los campos de
 * costo: hasta oct-2026 se mostraban pesos como si fueran cantidades.
 */
export function partidasDelParte(
  partidas: Partida[],
  avance: ParteDiarioData["avance"] = [],
): PartidaAvance[] {
  return partidas.map((p) => {
    const cantidadHoy = avance
      .filter((a) => a.partidaId === p.id)
      .reduce((suma, a) => suma + a.cantidadHoy, 0);
    return {
      id: p.id,
      nombre: p.descripcion,
      unidad: p.unidad,
      cantidadTotal: p.cantidad,
      cantidadAcumulada: acumuladoDeOtrosPartes(p, cantidadHoy),
      cantidadHoy,
      especialidad: p.especialidad || "General",
    };
  });
}
