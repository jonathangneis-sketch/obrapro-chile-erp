"use client";

/**
 * useCotizacionesPorObra — comprobante de cotizaciones previsionales pagadas,
 * agregado por obra y periodo (gap 3 de la fase "cotizaciones pagadas").
 *
 * Compone `ProjectRepository` (nombres y RUT de obra) + `HRRepository`
 * (liquidaciones reales de la organización) + la función pura de dominio
 * `resumenCotizacionesPorObra`.
 *
 * Cobertura: antes leía `listLiquidaciones` (un único `limit(500)` sobre TODA la
 * organización, sin orden): con más de 500 liquidaciones históricas el rango
 * pedido podía quedar fuera sin que nada lo indicara. Ahora consulta mes a mes
 * con igualdad por período (`listLiquidacionesPorPeriodo`, sin índice
 * compuesto) y expone `topeAlcanzado` solo si UN mes llega al tope por consulta.
 */

import { useCallback, useState } from "react";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { ProjectRepository, type ProjectRecord } from "@/lib/repositories/ProjectRepository";
import {
  periodosEnRango,
  resumenCotizacionesPorObra,
  type FilaCotizacionObra,
} from "@/lib/domain/hr/cotizacionesPagadas";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const hrRepo = new HRRepository();
/** Tope por consulta de `HRRepository.listLiquidacionesPorPeriodo`. */
const LIMITE_POR_PERIODO = 500;
/** Máximo de meses por consulta (5 años). */
const MAX_PERIODOS = 60;

export interface FilaCotizacionObraConNombre extends FilaCotizacionObra {
  obraNombre: string;
  rutObra?: string;
}

export function useCotizacionesPorObra() {
  const [filas, setFilas] = useState<FilaCotizacionObraConNombre[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalLiquidaciones, setTotalLiquidaciones] = useState(0);
  const [topeAlcanzado, setTopeAlcanzado] = useState(false);

  const cargar = useCallback(
    async (organizationId: string, periodoDesde: string, periodoHasta: string) => {
      setLoading(true);
      setError(null);
      try {
        const periodos = periodosEnRango(periodoDesde, periodoHasta, MAX_PERIODOS);
        if (periodos.length === 0) {
          setFilas([]);
          setTotalLiquidaciones(0);
          setTopeAlcanzado(false);
          setError("El rango de periodos no es válido: revisa que «Desde» no sea posterior a «Hasta».");
          return;
        }

        const [porPeriodo, proyectos]: [LiquidacionSueldo[][], ProjectRecord[]] = await Promise.all([
          Promise.all(periodos.map((p) => hrRepo.listLiquidacionesPorPeriodo(organizationId, p))),
          new ProjectRepository().listByOrganization(organizationId),
        ]);

        const enRango = porPeriodo.flat();
        setTotalLiquidaciones(enRango.length);
        setTopeAlcanzado(porPeriodo.some((l) => l.length >= LIMITE_POR_PERIODO));

        const proyectoPorId = new Map(proyectos.map((p) => [p.id, p]));

        const resumen = resumenCotizacionesPorObra(enRango).map((f): FilaCotizacionObraConNombre => {
          const proy = f.proyectoId ? proyectoPorId.get(f.proyectoId) : undefined;
          const rutObra = typeof proy?.rutObra === "string" ? proy.rutObra : undefined;
          return {
            ...f,
            obraNombre: f.proyectoId ? (proy?.nombre ?? "Obra sin nombre") : "Sin obra asignada",
            rutObra,
          };
        });

        setFilas(resumen);
      } catch (err) {
        console.error("[useCotizacionesPorObra] Error cargando cotizaciones por obra:", err);
        setFilas([]);
        setError("No se pudieron cargar las cotizaciones por obra. Inténtalo de nuevo.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { filas, loading, error, totalLiquidaciones, topeAlcanzado, limiteListado: LIMITE_POR_PERIODO, cargar };
}
