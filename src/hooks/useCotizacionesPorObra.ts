"use client";

/**
 * useCotizacionesPorObra — comprobante de cotizaciones previsionales pagadas,
 * agregado por obra y periodo (gap 3 de la fase "cotizaciones pagadas").
 *
 * `resumenCotizacionesPorObra` (`cotizacionesPagadas.ts`) existe desde que se
 * construyó el motor de cotizaciones pero no tenía NINGÚN consumidor en la
 * UI. Este hook es ese consumidor: compone `ProjectRepository` (nombres y RUT
 * de obra) + `HRRepository.listLiquidaciones` (liquidaciones reales de la
 * organización) para poder mostrar cuánto se enteró en leyes sociales por
 * obra y periodo.
 *
 * Patrón: repository (`ProjectRepository`, `HRRepository`) → función pura de
 * dominio (`resumenCotizacionesPorObra`) → hook (este) → página.
 *
 * Nota de cobertura: `HRRepository.listLiquidaciones` trae hasta 500
 * liquidaciones de la organización (tope actual del repositorio) — para una
 * organización con más de 500 liquidaciones históricas el resumen puede no
 * cubrir el archivo completo. El hook no lo oculta: expone `totalLiquidaciones`
 * para que la página pueda avisar si se alcanzó el tope.
 */

import { useCallback, useState } from "react";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { ProjectRepository, type ProjectRecord } from "@/lib/repositories/ProjectRepository";
import {
  resumenCotizacionesPorObra,
  type FilaCotizacionObra,
} from "@/lib/domain/hr/cotizacionesPagadas";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const hrRepo = new HRRepository();
const LIMITE_LISTADO = 500; // mismo tope que HRRepository.listLiquidaciones

export interface FilaCotizacionObraConNombre extends FilaCotizacionObra {
  obraNombre: string;
  rutObra?: string;
}

export function useCotizacionesPorObra() {
  const [filas, setFilas] = useState<FilaCotizacionObraConNombre[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalLiquidaciones, setTotalLiquidaciones] = useState(0);

  const cargar = useCallback(
    async (organizationId: string, periodoDesde: string, periodoHasta: string) => {
      setLoading(true);
      setError(null);
      try {
        const [liquidaciones, proyectos]: [LiquidacionSueldo[], ProjectRecord[]] = await Promise.all([
          hrRepo.listLiquidaciones(organizationId),
          new ProjectRepository().listByOrganization(organizationId),
        ]);

        setTotalLiquidaciones(liquidaciones.length);

        const enRango = liquidaciones.filter(
          (l) => l.periodo >= periodoDesde && l.periodo <= periodoHasta,
        );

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
        setError("No se pudieron cargar las cotizaciones por obra. Inténtalo de nuevo.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { filas, loading, error, totalLiquidaciones, limiteListado: LIMITE_LISTADO, cargar };
}
