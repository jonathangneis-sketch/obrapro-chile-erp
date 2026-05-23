import { tool } from "ai";
import { z } from "zod";
import { ElectricalEngine } from "@/lib/engines/electric";

// Schema de parámetros del cálculo eléctrico
const voltageDropSchema = z.object({
  watts: z.number().describe("Potencia en Watts"),
  distancia: z.number().describe("Distancia en metros"),
  seccion: z.number().describe("Sección del conductor en mm2"),
  fases: z.enum(["1", "3"]).default("1"),
});

type VoltageDropParams = z.infer<typeof voltageDropSchema>;

// Función de ejecución separada para compatibilidad con las sobrecargas del Vercel AI SDK
async function executeVoltageDrop(params: VoltageDropParams) {
  return ElectricalEngine.audit({
    id: "IA-CALC",
    name: "Cálculo IA",
    powerWatts: params.watts,
    lengthMeters: params.distancia,
    sectionMm2: params.seccion,
    phases: parseInt(params.fases) as 1 | 3,
    type: "GENERAL",
    location: "INTERIOR",
    installationMethod: "A1",
  });
}

export const engineeringTools = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  calculateVoltageDrop: tool({
    description: "Calcula la caída de tensión en un circuito eléctrico según RIC SEC.",
    parameters: voltageDropSchema,
    execute: executeVoltageDrop,
  } as any),
};
