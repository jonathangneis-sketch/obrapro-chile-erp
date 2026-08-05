import { tool } from "ai";
import { z } from "zod";
import { ElectricalEngine } from "@/lib/engines/electric";

// Schema de parámetros del cálculo eléctrico
const voltageDropSchema = z.object({
  watts: z.number().describe("Potencia en Watts"),
  distancia: z.number().describe("Distancia en metros"),
  fases: z.enum(["1", "3"]).default("1"),
});

type VoltageDropParams = z.infer<typeof voltageDropSchema>;

// Función de ejecución separada para compatibilidad con las sobrecargas del Vercel AI SDK
async function executeVoltageDrop(params: VoltageDropParams) {
  return ElectricalEngine.auditTablero({
    id: "IA-TABLERO",
    name: "Tablero IA",
    phases: parseInt(params.fases) as 1 | 3,
    circuits: [
      {
        id: "IA-CALC",
        name: "Cálculo IA",
        powerWatts: params.watts,
        lengthMeters: params.distancia,
        cantidadCentros: 1,
        type: "FUERZA",
        location: "INTERIOR",
        phases: parseInt(params.fases) as 1 | 3,
      },
    ],
  });
}

export const engineeringTools = {
  // AI SDK v6: tool() transforms `parameters` → `inputSchema` internally;
  // the public overload for `{ parameters, execute }` does not surface in .d.ts,
  // so TypeScript picks the wrong overload without this cast.
  calculateVoltageDrop: tool({
    description:
      "Calcula la caída de tensión en un circuito eléctrico según RIC SEC.",
    parameters: voltageDropSchema,
    execute: executeVoltageDrop,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any),
};
