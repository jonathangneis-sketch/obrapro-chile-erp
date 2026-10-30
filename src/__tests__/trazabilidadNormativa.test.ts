import { describe, expect, it } from "vitest";
import {
  estadoTrazabilidad,
  TRAZABILIDAD,
  type TrazabilidadNormativa,
} from "@/lib/ingenieria/trazabilidad";

describe("trazabilidad normativa", () => {
  it("con pendientes el estado es VERIFICAR, nunca CONTRASTADO", () => {
    for (const esp of ["electrico", "sanitario", "gas"] as const) {
      expect(TRAZABILIDAD[esp].pendientes.length).toBeGreaterThan(0);
      expect(estadoTrazabilidad(TRAZABILIDAD[esp])).toBe("VERIFICAR");
    }
  });

  it("sin pendientes y con artículos cotejados queda CONTRASTADO", () => {
    const t: TrazabilidadNormativa = {
      norma: "x",
      vigencia: TRAZABILIDAD.gas.vigencia,
      cotejados: [{ articulo: "a", tema: "t", fuente: "f" }],
      pendientes: [],
    };
    expect(estadoTrazabilidad(t)).toBe("CONTRASTADO");
  });

  it("sin artículos cotejados no se afirma nada", () => {
    expect(estadoTrazabilidad({ norma: "x", vigencia: TRAZABILIDAD.gas.vigencia, cotejados: [], pendientes: [] })).toBe("VERIFICAR");
  });

  it("Sanitario declara pendiente la presión desde la matriz (NCh 2485)", () => {
    const p = TRAZABILIDAD.sanitario.pendientes.map((x) => x.falta).join(" ");
    expect(p).toContain("NCh 2485");
  });

  it("cada especialidad declara vigencia con fecha ISO y lo que no se pudo confirmar", () => {
    for (const esp of ["electrico", "sanitario", "gas"] as const) {
      const v = TRAZABILIDAD[esp].vigencia;
      expect(v.verificadoEl).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(v.vigente.length).toBeGreaterThan(10);
      expect(v.sinConfirmar.length).toBeGreaterThan(0);
    }
  });

  it("RIDAA se distingue del DS 50/2019 de servicios sanitarios rurales", () => {
    expect(TRAZABILIDAD.sanitario.vigencia.vigente).toContain("25-01-2002");
    expect(TRAZABILIDAD.sanitario.vigencia.vigente).toContain("rurales");
  });
});
