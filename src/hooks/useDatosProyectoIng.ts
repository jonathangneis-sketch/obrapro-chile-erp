"use client";

/**
 * Datos comunes de la ingeniería del proyecto (propietario, predio,
 * profesionales). Parte de la ficha de la obra y guarda lo que el usuario
 * completa, una sola vez para todas las especialidades.
 */

import { useCallback, useMemo } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  datosDesdeFicha,
  DATOS_PROYECTO_VACIOS,
  normalizarDatosProyecto,
  type DatosProyectoIng,
} from "@/lib/ingenieria/datosProyecto";

export function useDatosProyectoIng(proyectoId: string | null) {
  const { activeProject } = useProject();
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<DatosProyectoIng>(
      proyectoId,
      "datos-proyecto-ing",
      DATOS_PROYECTO_VACIOS,
    );

  const datos = useMemo(
    () =>
      datosDesdeFicha(
        activeProject?.id === proyectoId ? activeProject : null,
        estado,
      ),
    [activeProject, proyectoId, estado],
  );

  const actualizar = useCallback(
    (cambios: Partial<DatosProyectoIng>) => {
      setEstado(
        (prev) => ({ ...normalizarDatosProyecto(prev), ...datos, ...cambios }),
        "Datos comunes del proyecto actualizados",
      );
    },
    [datos, setEstado],
  );

  return { datos, actualizar, cargando, guardando };
}
