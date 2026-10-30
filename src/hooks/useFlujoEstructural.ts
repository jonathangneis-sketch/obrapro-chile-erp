"use client";

import { useCallback, useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import {
  estadoEstructuralInicial,
  normalizarEstadoEstructural,
  type EstadoFlujoEstructural,
} from "@/lib/estructural/flujo";

export function useFlujoEstructural(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoEstructural>(
      proyectoId,
      "flujo-estructural",
      estadoEstructuralInicial(),
    );

  const flujo = useMemo(() => normalizarEstadoEstructural(estado), [estado]);

  const actualizar = useCallback(
    (
      cambios: Partial<EstadoFlujoEstructural>,
      razon = "Flujo estructural actualizado",
    ) => {
      setEstado(
        (prev) => ({ ...normalizarEstadoEstructural(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoEstructural(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo estructural");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoEstructural(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla estructural elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoEstructural(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía estructural cerrada"),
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
