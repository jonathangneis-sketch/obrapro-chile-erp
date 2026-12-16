"use client";

/**
 * useCostosManoObraPorObra — reporte de costo de mano de obra por obra (gap
 * "reporte de costo RRHH", auditoría 2026-08-21).
 *
 * `CostLedgerApplicationService.getObraCostSummary` existe desde la fase del
 * Cost Ledger pero no tenía NINGÚN consumidor en la UI. Este hook es ese
 * consumidor: compone `ProjectRepository` (lista de obras) +
 * `CostLedgerApplicationService` (resumen agregado, categoría MANO_OBRA) para
 * poder comparar el costo de mano de obra entre Obra A y Obra B.
 *
 * Patrón: repository (`ProjectRepository`, `FirestoreCostLedgerRepository`) →
 * application service (`CostLedgerApplicationService`) → hook (este) →
 * componente/página.
 *
 * Honestidad de cobertura: el costo de mano de obra en el Ledger depende de
 * que `rrhh.remuneracion.liquidada.v1` se haya publicado al guardar la
 * liquidación — evento conectado recién el 2026-08-21
 * (`ComplianceGate.registrarEventoLiquidacion`, ver la nota de decisión en
 * ese archivo). Liquidaciones guardadas ANTES de esa fecha no generaron
 * entrada en el Ledger. Por eso este hook no solo suma montos: también
 * reporta cuántas entradas de mano de obra tiene cada obra y el rango de
 * fechas que cubren, para que la página pueda avisar honestamente en vez de
 * mostrar un total que parece completo y no lo es.
 */

import { useCallback, useState } from "react";
import { ProjectRepository, type ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { CostLedgerApplicationService } from "@/lib/finance/application/CostLedgerApplicationService";
import { FirestoreCostLedgerRepository } from "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository";
import { CostEntryCategory } from "@/lib/finance/domain/enums/CostLedgerTypes";
import { ETIQUETA_SIN_PROYECTO, SIN_PROYECTO_ID } from "@/lib/domain/hr/costoLaboralLiquidacion";

export interface FilaCostoManoObra {
  obraId: string;
  obraNombre: string;
  obraEstado?: string;
  /** Costo de mano de obra incurrido (categoría MANO_OBRA del Ledger). */
  manoObra: number;
  comprometido: number;
  incurrido: number;
  pagado: number;
  totalUsado: number;
  /** Cuántas liquidaciones generaron entrada de mano de obra en esta obra. */
  cantidadLiquidacionesConLedger: number;
  /** Rango de fechas cubierto — `null` si esta obra no tiene ninguna entrada de mano de obra todavía. */
  fechaMasAntigua: string | null;
  fechaMasReciente: string | null;
}

export function useCostosManoObraPorObra() {
  const [filas, setFilas] = useState<FilaCostoManoObra[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (organizationId: string) => {
    setLoading(true);
    setError(null);
    try {
      const proyectos: ProjectRecord[] = await new ProjectRepository().listByOrganization(organizationId);
      const repo = new FirestoreCostLedgerRepository();
      const service = new CostLedgerApplicationService(repo);

      const resultados = await Promise.all(
        proyectos.map(async (p): Promise<FilaCostoManoObra> => {
          const [summary, entradasManoObra] = await Promise.all([
            service.getObraCostSummary(p.id, organizationId),
            repo.list({ obraId: p.id, orgId: organizationId, categoria: CostEntryCategory.MANO_OBRA }),
          ]);
          const fechas = entradasManoObra.map((e) => e.fecha).sort();
          return {
            obraId: p.id,
            obraNombre: p.nombre,
            obraEstado: typeof p.estado === "string" ? p.estado : undefined,
            manoObra: summary.porCategoria[CostEntryCategory.MANO_OBRA] ?? 0,
            comprometido: summary.comprometido,
            incurrido: summary.incurrido,
            pagado: summary.pagado,
            totalUsado: summary.totalUsado,
            cantidadLiquidacionesConLedger: entradasManoObra.length,
            fechaMasAntigua: fechas[0] ?? null,
            fechaMasReciente: fechas[fechas.length - 1] ?? null,
          };
        }),
      );

      // Costo de trabajadores sin proyecto asignado: se muestra aparte y a la vista
      // (antes caía en una partida inexistente o se perdía).
      const entradasSinProyecto = await repo.list({
        obraId: SIN_PROYECTO_ID,
        orgId: organizationId,
        categoria: CostEntryCategory.MANO_OBRA,
      });
      if (entradasSinProyecto.length > 0) {
        const summary = await service.getObraCostSummary(SIN_PROYECTO_ID, organizationId);
        const fechas = entradasSinProyecto.map((e) => e.fecha).sort();
        resultados.push({
          obraId: SIN_PROYECTO_ID,
          obraNombre: ETIQUETA_SIN_PROYECTO,
          manoObra: summary.porCategoria[CostEntryCategory.MANO_OBRA] ?? 0,
          comprometido: summary.comprometido,
          incurrido: summary.incurrido,
          pagado: summary.pagado,
          totalUsado: summary.totalUsado,
          cantidadLiquidacionesConLedger: entradasSinProyecto.length,
          fechaMasAntigua: fechas[0] ?? null,
          fechaMasReciente: fechas[fechas.length - 1] ?? null,
        });
      }

      setFilas(resultados.sort((a, b) => b.manoObra - a.manoObra));
    } catch (err) {
      console.error("[useCostosManoObraPorObra] Error cargando costos por obra:", err);
      setError(
        "No se pudo cargar el costo de mano de obra por obra. Puede que tu rol no tenga acceso al Cost Ledger (requiere SUPER_ADMIN, ADMIN, CONTADOR o GERENTE_PROYECTO).",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  return { filas, loading, error, cargar };
}
