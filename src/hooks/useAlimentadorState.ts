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

/** Valores que el flujo guiado ya conoce y que mandan sobre el guardado. */
export type AlimentadorDeclarado = Partial<
  Pick<AlimentadorInput, "longitudM" | "potenciaTotalW" | "fases">
>;

/**
 * @param declarado Largo (paso «Datos»), potencia instalada y fases (cuadro de
 *   cargas) del flujo eléctrico. Si vienen, el alimentador se calcula con ellos
 *   y no con los valores de partida (20 m, 5.000 W) de la herramienta suelta.
 */
export function useAlimentadorState(
  externalProjectId?: string,
  declarado?: AlimentadorDeclarado,
) {
  const projectId = externalProjectId || "demo";

  const { estado, setEstado } = useEstadoHerramienta<AlimentadorInput>(
    projectId,
    "alimentador" as any, // Will add to type later if needed
    DEFAULT_ALIMENTADOR_INPUT
  );

  const guardado = estado || DEFAULT_ALIMENTADOR_INPUT;
  const dLargo = declarado?.longitudM;
  const dPotencia = declarado?.potenciaTotalW;
  const dFases = declarado?.fases;
  const input = useMemo(
    () => ({
      ...guardado,
      ...(dLargo && dLargo > 0 ? { longitudM: dLargo } : {}),
      ...(dPotencia && dPotencia > 0 ? { potenciaTotalW: dPotencia } : {}),
      ...(dFases ? { fases: dFases } : {}),
    }),
    [guardado, dLargo, dPotencia, dFases],
  );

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
