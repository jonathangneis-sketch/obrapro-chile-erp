"use client";

import { useCallback, useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import {
  estadoSuelosInicial,
  normalizarEstadoSuelos,
  type EstadoFlujoSuelos,
} from "@/lib/suelos/flujo";

export function useFlujoSuelos(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoSuelos>(
      proyectoId,
      "flujo-suelos",
      estadoSuelosInicial(),
    );

  const flujo = useMemo(() => normalizarEstadoSuelos(estado), [estado]);

  const actualizar = useCallback(
    (
      cambios: Partial<EstadoFlujoSuelos>,
      razon = "Flujo suelos actualizado",
    ) => {
      setEstado(
        (prev) => ({ ...normalizarEstadoSuelos(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoSuelos(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo suelos");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoSuelos(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla suelos elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoSuelos(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía suelos cerrada"),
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
