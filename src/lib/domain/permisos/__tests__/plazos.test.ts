import { describe, it, expect } from "vitest";
import { esFechaISOValida } from "../plazos";

describe("esFechaISOValida", () => {
  it("acepta fechas reales en YYYY-MM-DD y en ISO completo", () => {
    expect(esFechaISOValida("2026-11-02")).toBe(true);
    expect(esFechaISOValida("2026-11-02T15:30:00.000Z")).toBe(true);
    expect(esFechaISOValida("2028-02-29")).toBe(true); // año bisiesto
  });

  it("rechaza vacío, nulo, texto libre y formatos distintos", () => {
    for (const v of ["", null, undefined, "mañana", "02-11-2026", "2026/11/02", "2026-1-2"]) {
      expect(esFechaISOValida(v as string)).toBe(false);
    }
  });

  it("rechaza fechas imposibles que Date corregiría en silencio", () => {
    expect(esFechaISOValida("2026-02-30")).toBe(false);
    expect(esFechaISOValida("2027-02-29")).toBe(false);
    expect(esFechaISOValida("2026-13-01")).toBe(false);
    expect(esFechaISOValida("2026-00-10")).toBe(false);
    expect(esFechaISOValida("2026-04-31")).toBe(false);
  });
});
