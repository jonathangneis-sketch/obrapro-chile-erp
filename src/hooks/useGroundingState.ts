"use client";

import { useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { GroundingEngine, GroundingInput } from "@/lib/engines/grounding";

const DEFAULT_GROUNDING_INPUT: GroundingInput = {
  resistividadOhmM: 100,
  largoMallaM: 5,
  anchoMallaM: 5,
  reticuladoM: 1,
  tipoPuestaTierra: "Proteccion_BT",
};

export function useGroundingState(externalProjectId?: string) {
  const projectId = externalProjectId || "demo";

  const { estado, setEstado } = useEstadoHerramienta<GroundingInput>(
    projectId,
    "puesta_tierra",
    DEFAULT_GROUNDING_INPUT
  );

  const input = estado || DEFAULT_GROUNDING_INPUT;

  const result = useMemo(() => {
    return GroundingEngine.calcularMallaLaurent(input);
  }, [input]);

  const handleUpdate = (field: keyof GroundingInput, value: number | string) => {
    setEstado((prev) => ({
      ...prev,
      [field]: value,
    }), `Actualización Malla: ${field}`);
  };

  return {
    input,
    result,
    handleUpdate,
  };
}
