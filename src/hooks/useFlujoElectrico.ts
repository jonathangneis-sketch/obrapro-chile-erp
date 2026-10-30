"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { normalizarEstado } from "@/lib/electrico/estadoVerificacionRIC";
import {
  estadoElectricoInicial,
  normalizarEstadoElectrico,
  type EstadoFlujoElectrico,
  type HallazgosResumen,
} from "@/lib/electrico/flujo";
import {
  exigeMemoriaExplicativa,
  verificarProyectoRIC,
} from "@/lib/electrico/pliegos/verificador";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";

/** Estado persistido del flujo eléctrico (paso actual, plantilla, licencia, empalme). */
export function useFlujoElectrico(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoElectrico>(
      proyectoId,
      "flujo-electrico",
      estadoElectricoInicial(),
    );
  const flujo = useMemo(() => normalizarEstadoElectrico(estado), [estado]);

  const actualizar = useCallback(
    (
      cambios: Partial<EstadoFlujoElectrico>,
      razon = "Flujo eléctrico actualizado",
    ) => {
      setEstado(
        (prev) => ({ ...normalizarEstadoElectrico(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoElectrico(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo eléctrico");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoElectrico(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla eléctrica elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoElectrico(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía cerrada"),
    [setEstado],
  );

  return {
    flujo,
    actualizar,
    irA,
    elegirPlantilla,
    cerrarIntro,
    cargando,
    guardando,
  };
}

/**
 * Conteo de exigencias de los pliegos RIC según lo declarado en «Revisión».
 * Se recarga cuando cambia `clave` (el paso actual): así el resumen refleja lo
 * que el usuario acaba de editar en la verificación.
 */
export function useHallazgosRIC(
  proyectoId: string | null,
  clave: string,
): HallazgosResumen | null {
  const [resumen, setResumen] = useState<HallazgosResumen | null>(null);
  useEffect(() => {
    if (!proyectoId) return;
    let vigente = true;
    (async () => {
      try {
        const { estado } = await estadoHerramientaService.cargar<unknown>(
          proyectoId,
          "verificacion-ric",
        );
        if (!vigente) return;
        if (!estado) {
          setResumen(null);
          return;
        }
        const proyecto = normalizarEstado(estado.data).proyecto;
        const hallazgos = verificarProyectoRIC(proyecto);
        setResumen({
          incumplen: hallazgos.filter((h) => h.estado === "incumple").length,
          verificar: hallazgos.filter((h) => h.estado === "verificar").length,
          memoria: exigeMemoriaExplicativa(proyecto),
        });
      } catch {
        if (vigente) setResumen(null);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [proyectoId, clave]);
  return resumen;
}
