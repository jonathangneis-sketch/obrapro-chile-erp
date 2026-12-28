import { describe, expect, it } from "vitest";
import { LEYES_SOCIALES_PCT } from "@/lib/engines/apuEngine";
import { leyesSocialesDeApu } from "../leyesSocialesDeApu";

describe("leyesSocialesDeApu", () => {
  it("APU antiguo sin el dato: usa el mismo valor que el motor y lo marca", () => {
    for (const v of [undefined, null, NaN, -0.1, "0.45"]) {
      expect(leyesSocialesDeApu(v)).toEqual({ pct: LEYES_SOCIALES_PCT, supuesto: true });
    }
    expect(LEYES_SOCIALES_PCT).toBeGreaterThan(0);
  });
  it("respeta lo guardado, incluido un 0 a propósito", () => {
    expect(leyesSocialesDeApu(0.45)).toEqual({ pct: 0.45, supuesto: false });
    expect(leyesSocialesDeApu(0)).toEqual({ pct: 0, supuesto: false });
  });
});
