/**
 * OBRAPRO CHILE — Servicio de Coherencia Constructiva
 * ============================================================================
 * Carga los estados de las herramientas del proyecto (Firestore verdad ·
 * caché local) y los evalúa con el motor puro de coherencia.
 *
 * Uso típico (página o panel):
 *   const reporte = await coherenciaService.evaluarProyecto(proyectoId);
 *   reporte.coherente → semáforo; reporte.hallazgos → lista accionable.
 */

import {
  evaluarCoherencia,
  type EntradaCoherencia,
  type EstadoAPUCoherencia,
  type EstadoCubicacionesCoherencia,
  type EstadoPresupuestoCoherencia,
  type ReporteCoherencia,
} from "@/lib/engines/coherenciaEngine";
import { estadoHerramientaService } from "./estadoHerramientaService";
import { configuracionEconomicaService } from "./configuracionEconomicaService";

export const coherenciaService = {
  /**
   * Evalúa la coherencia completa de un proyecto cruzando
   * cubicaciones, APU y presupuesto maestro.
   */
  async evaluarProyecto(proyectoId: string): Promise<ReporteCoherencia> {
    if (!proyectoId) {
      return evaluarCoherencia({}); // reporte vacío y coherente
    }

    const [cub, apu, pre, configEconomica] = await Promise.all([
      estadoHerramientaService.cargar<EstadoCubicacionesCoherencia>(
        proyectoId,
        "cubicaciones",
      ),
      estadoHerramientaService.cargar<EstadoAPUCoherencia>(proyectoId, "apu"),
      estadoHerramientaService.cargar<EstadoPresupuestoCoherencia>(
        proyectoId,
        "presupuesto",
      ),
      configuracionEconomicaService.getVigente(proyectoId),
    ]);

    const entrada: EntradaCoherencia = {
      cubicaciones: cub.estado?.data ?? null,
      apu: apu.estado?.data ?? null,
      presupuesto: pre.estado?.data ?? null,
      configEconomica,
    };

    return evaluarCoherencia(entrada);
  },
};
