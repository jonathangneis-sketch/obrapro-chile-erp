"use client";

/**
 * Lista de proyectos de la organización para selectores (OC, solicitudes,
 * traslados). Fuente única: `ProjectRepository.listByOrganization` — la vía
 * canónica por `organizationId`.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";

export interface ProyectoOpcion {
  id: string;
  nombre: string;
  /** Mandante de la obra, si la ficha lo tiene. */
  mandante?: string;
}

export function useProyectosOrg(): {
  proyectos: ProyectoOpcion[];
  loading: boolean;
  error: string | null;
  /** id → nombre, para mostrar el nombre en vez del id crudo de Firestore. */
  nombrePorId: Record<string, string>;
} {
  const { sesion } = useAuth();
  const orgId = sesion?.organizationId ?? "";
  const [proyectos, setProyectos] = useState<ProyectoOpcion[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loading = Boolean(orgId) && cargadoPara !== orgId;

  useEffect(() => {
    if (!orgId) return;
    let cancelado = false;
    new ProjectRepository()
      .listByOrganization(orgId)
      .then((lista) => {
        if (cancelado) return;
        setError(null);
        setProyectos(
          lista
            .map((p) => ({
              id: p.id,
              nombre: typeof p.nombre === "string" && p.nombre ? p.nombre : p.id,
              mandante: vistaProyecto(p as unknown as Record<string, unknown>).cliente || undefined,
            }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
        );
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeErrorUsuario(e, "No se pudieron cargar los proyectos"));
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(orgId);
      });
    return () => {
      cancelado = true;
    };
  }, [orgId]);

  const nombrePorId = Object.fromEntries(proyectos.map((p) => [p.id, p.nombre]));
  return { proyectos, loading, error, nombrePorId };
}
