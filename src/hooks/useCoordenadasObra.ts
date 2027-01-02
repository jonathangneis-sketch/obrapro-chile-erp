"use client";

import { useEffect, useState } from "react";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { coordenadasValidas, type CoordenadasObra } from "@/lib/domain/proyectos/coordenadasObra";

/**
 * Coordenadas de la obra leídas de `proyectos/{id}`.
 * `undefined` = todavía cargando · `null` = la obra no tiene ubicación válida.
 */
export function useCoordenadasObra(proyectoId: string | undefined): CoordenadasObra | null | undefined {
  // Se guarda junto al id leído: al cambiar de obra vuelve a «cargando» sin
  // reiniciar el estado dentro del efecto.
  const [leido, setLeido] = useState<{ id: string; coords: CoordenadasObra | null } | null>(null);

  useEffect(() => {
    if (!proyectoId) return;
    let vigente = true;
    new ProjectRepository()
      .getById(proyectoId)
      .then((record) => {
        if (!vigente) return;
        if (!record) {
          setLeido({ id: proyectoId, coords: null });
          return;
        }
        const v = vistaProyecto({ ...(record as unknown as Record<string, unknown>), id: proyectoId });
        setLeido({ id: proyectoId, coords: coordenadasValidas(v.lat, v.lng) });
      })
      .catch(() => {
        if (vigente) setLeido({ id: proyectoId, coords: null });
      });
    return () => {
      vigente = false;
    };
  }, [proyectoId]);

  if (!proyectoId) return null;
  return leido && leido.id === proyectoId ? leido.coords : undefined;
}
