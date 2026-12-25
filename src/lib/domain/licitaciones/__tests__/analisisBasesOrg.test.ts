import { describe, expect, it } from "vitest";
import { quitarAnalisisIAGlobal } from "../analisisBasesOrg";

describe("quitarAnalisisIAGlobal (SEC-04)", () => {
  it("descarta el análisis IA que antes se guardaba en el documento global", () => {
    const limpio = quitarAnalisisIAGlobal({
      id: "lic-1",
      nombre: "Obra",
      redFlags: ["de-la-sincronizacion"],
      resumenIA: "manipulado",
      habilitantes: [{ nombre: "x" }],
      criteriosEvaluacion: [],
      analisisIA: { generadoPorUid: "atacante" },
      textoBases: "texto",
      basesExtraidas: true,
    });
    expect(limpio).toEqual({ id: "lic-1", nombre: "Obra", redFlags: ["de-la-sincronizacion"] });
  });

  it("no muta el documento original", () => {
    const original = { id: "a", resumenIA: "x" };
    quitarAnalisisIAGlobal(original);
    expect(original.resumenIA).toBe("x");
  });
});
