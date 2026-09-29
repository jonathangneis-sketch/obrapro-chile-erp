"use client";

import { useMemo } from "react";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { ElectricalEngine, AlimentadorInput } from "@/lib/engines/electric";

const DEFAULT_ALIMENTADOR_INPUT: AlimentadorInput = {
  tipoEdificio: "VIVIENDA",
  potenciaTotalW: 5000,
  longitudM: 20,
  fases: 1,
  temperaturaAmbC: 25,
  numCondDucto: 3,
};

export function useAlimentadorState(externalProjectId?: string) {
  const projectId = externalProjectId || "demo";

  const { estado, setEstado } = useEstadoHerramienta<AlimentadorInput>(
    projectId,
    "alimentador" as any, // Will add to type later if needed
    DEFAULT_ALIMENTADOR_INPUT
  );

  const input = estado || DEFAULT_ALIMENTADOR_INPUT;

  const result = useMemo(() => {
    return ElectricalEngine.auditAlimentador(input);
  }, [input]);

  const handleUpdate = (field: keyof AlimentadorInput, value: number | string) => {
    setEstado((prev) => ({
      ...prev,
      [field]: value,
    }), `Actualización Alimentador: ${field}`);
  };

  return {
    input,
    result,
    handleUpdate,
  };
}
