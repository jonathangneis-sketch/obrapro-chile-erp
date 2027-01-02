import { describe, expect, it } from "vitest";
import { esEnviadaVigente } from "../pipelinePropuestas";

describe("esEnviadaVigente", () => {
  const hoy = "2027-01-15";
  it("enviada sin fecha o con validez futura o de hoy: cuenta en el pipeline", () => {
    expect(esEnviadaVigente({ estado: "ENVIADA" }, hoy)).toBe(true);
    expect(esEnviadaVigente({ estado: "ENVIADA", fechaValidez: "2027-01-15" }, hoy)).toBe(true);
  });
  it("enviada con validez pasada (vencida) u otro estado: no cuenta", () => {
    expect(esEnviadaVigente({ estado: "ENVIADA", fechaValidez: "2027-01-14" }, hoy)).toBe(false);
    expect(esEnviadaVigente({ estado: "APROBADA" }, hoy)).toBe(false);
  });
});
