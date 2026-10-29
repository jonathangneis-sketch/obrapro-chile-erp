"use client";

import { useCallback, useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import {
  estadoTermicoInicial,
  normalizarEstadoTermico,
  type EstadoFlujoTermico,
} from "@/lib/termico/flujo";

export function useFlujoTermico(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoTermico>(
      proyectoId,
      "flujo-termico",
      estadoTermicoInicial(),
    );

  const flujo = useMemo(() => normalizarEstadoTermico(estado), [estado]);

  const actualizar = useCallback(
    (
      cambios: Partial<EstadoFlujoTermico>,
      razon = "Flujo térmico actualizado",
    ) => {
      setEstado(
        (prev) => ({ ...normalizarEstadoTermico(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoTermico(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo térmico");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoTermico(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla térmica elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoTermico(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía térmica cerrada"),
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
