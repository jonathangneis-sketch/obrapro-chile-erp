"use client";

/**
 * useFiscalizacionDT — datos para la exportación manual al Portal DT
 * (`/dashboard/rrhh/fiscalizacion-dt`).
 *
 * Compone `OrganizacionRepository` (RUT/razón social para el membrete del
 * XML) + `ProjectRepository` (obras, para filtrar y mostrar RUT de obra) +
 * `rrhhDocumentosApplicationService` (trabajadores, contratos, finiquitos)
 * — la página solo arma el payload de cada documento y llama a
 * `/api/integraciones/dt`.
 *
 * Se extrajo a un hook aparte (en vez de un `useEffect` con la carga inline
 * en la página) porque el analizador estático de `react-hooks/set-state-in-effect`
 * puede ver dentro de un `useCallback` declarado en el mismo archivo y marca
 * el `setState` que ocurre dentro de él como si fuera síncrono en el efecto.
 * Import external (este hook) rompe esa cadena de inferencia — mismo motivo
 * por el que `useCostosManoObraPorObra` existe como hook aparte.
 */

import { useCallback, useState } from "react";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { ProjectRepository, type ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import type { Trabajador, ContratoTrabajo, Finiquito } from "@/types/rrhh";

export interface DatosOrganizacionDT {
  nombre: string;
  rut: string;
}

export function useFiscalizacionDT() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [org, setOrg] = useState<DatosOrganizacionDT | null>(null);
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [finiquitos, setFiniquitos] = useState<Finiquito[]>([]);

  const cargar = useCallback(async (organizationId: string) => {
    setLoading(true);
    setError(null);
    try {
      const [perfil, proys, trabs, cons, finis] = await Promise.all([
        organizacionRepository.getPerfil(organizationId),
        new ProjectRepository().listByOrganization(organizationId),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
        rrhhDocumentosApplicationService.listContratos<ContratoTrabajo>(organizationId),
        rrhhDocumentosApplicationService.listFiniquitos<Finiquito>(organizationId),
      ]);
      setOrg({
        nombre: (perfil?.nombre as string) ?? "",
        rut: (perfil?.rut as string) ?? "",
      });
      setProyectos(proys);
      setTrabajadores(trabs);
      setContratos(cons);
      setFiniquitos(finis);
    } catch (err) {
      console.error("[useFiscalizacionDT] Error cargando datos:", err);
      setError("No se pudieron cargar los datos de contratos/finiquitos. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { org, proyectos, trabajadores, contratos, finiquitos, loading, error, cargar };
}
