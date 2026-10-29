"use client";

import { useCallback, useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import {
  estadoGasInicial,
  normalizarEstadoGas,
  type EstadoFlujoGas,
} from "@/lib/gas/flujo";

export function useFlujoGas(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoGas>(
      proyectoId,
      "flujo-gas",
      estadoGasInicial(),
    );

  const flujo = useMemo(() => normalizarEstadoGas(estado), [estado]);

  const actualizar = useCallback(
    (cambios: Partial<EstadoFlujoGas>, razon = "Flujo gas actualizado") => {
      setEstado(
        (prev) => ({ ...normalizarEstadoGas(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoGas(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo de gas");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoGas(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla de gas elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoGas(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía de gas cerrada"),
    [setEstado],
  );

  return { flujo, actualizar, irA, elegirPlantilla, cerrarIntro, cargando, guardando };
}
