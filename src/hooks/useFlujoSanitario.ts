"use client";

import { useCallback, useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { marcarVisitado } from "@/lib/ingenieria/flujo/flujo";
import {
  estadoSanitarioInicial,
  normalizarEstadoSanitario,
  type EstadoFlujoSanitario,
} from "@/lib/sanitario/flujo";

export function useFlujoSanitario(proyectoId: string | null) {
  const { estado, setEstado, cargando, guardando } =
    useEstadoHerramienta<EstadoFlujoSanitario>(
      proyectoId,
      "flujo-sanitario",
      estadoSanitarioInicial(),
    );

  const flujo = useMemo(() => normalizarEstadoSanitario(estado), [estado]);

  const actualizar = useCallback(
    (
      cambios: Partial<EstadoFlujoSanitario>,
      razon = "Flujo sanitario actualizado",
    ) => {
      setEstado(
        (prev) => ({ ...normalizarEstadoSanitario(prev), ...cambios }),
        razon,
      );
    },
    [setEstado],
  );

  const irA = useCallback(
    (pasoId: string) => {
      setEstado((prev) => {
        const actual = normalizarEstadoSanitario(prev);
        const conVisita = marcarVisitado(actual.flujo, actual.flujo.pasoActual);
        return { ...actual, flujo: { ...conVisita, pasoActual: pasoId } };
      }, "Paso del flujo sanitario");
    },
    [setEstado],
  );

  const elegirPlantilla = useCallback(
    (plantilla: string) =>
      setEstado((prev) => {
        const actual = normalizarEstadoSanitario(prev);
        return { ...actual, flujo: { ...actual.flujo, plantilla } };
      }, "Plantilla sanitaria elegida"),
    [setEstado],
  );

  const cerrarIntro = useCallback(
    () =>
      setEstado((prev) => {
        const actual = normalizarEstadoSanitario(prev);
        return { ...actual, flujo: { ...actual.flujo, introCerrada: true } };
      }, "Guía sanitaria cerrada"),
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
