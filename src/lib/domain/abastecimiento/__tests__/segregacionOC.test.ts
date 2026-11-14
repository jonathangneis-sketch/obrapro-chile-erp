import { describe, it, expect } from "vitest";
import { evaluarSegregacionAprobacionOC } from "../segregacionOC";

describe("evaluarSegregacionAprobacionOC", () => {
  it("otro usuario distinto del creador puede aprobar", () => {
    expect(evaluarSegregacionAprobacionOC("ana", "beto", { ana: "editor", beto: "owner" })).toEqual({
      permitido: true,
      autoaprobada: false,
    });
  });

  it("el creador no puede aprobar si hay otro owner o editor en la empresa", () => {
    for (const rol of ["owner", "editor"] as const) {
      const r = evaluarSegregacionAprobacionOC("ana", "ana", { ana: "owner", beto: rol });
      expect(r.permitido).toBe(false);
      if (!r.permitido) expect(r.motivo).toMatch(/Segregación de funciones/);
    }
  });

  it("si nadie más puede aprobar (solo lectores o empresa unipersonal) se permite, marcada como autoaprobada", () => {
    expect(evaluarSegregacionAprobacionOC("ana", "ana", { ana: "owner", carla: "lector" })).toEqual({
      permitido: true,
      autoaprobada: true,
    });
    expect(evaluarSegregacionAprobacionOC("ana", "ana", { ana: "owner" })).toEqual({ permitido: true, autoaprobada: true });
    expect(evaluarSegregacionAprobacionOC("ana", "ana", null)).toEqual({ permitido: true, autoaprobada: true });
  });

  it("una OC antigua sin creador registrado no se bloquea", () => {
    expect(evaluarSegregacionAprobacionOC("", "ana", { ana: "owner", beto: "owner" }).permitido).toBe(true);
    expect(evaluarSegregacionAprobacionOC(undefined, "ana", { ana: "owner", beto: "owner" }).permitido).toBe(true);
  });
});
