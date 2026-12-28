import { describe, expect, it } from "vitest";
import { LEYES_SOCIALES_PCT } from "@/lib/engines/apuEngine";
import type { APU } from "@/types/apu";
import { aplicarLeyesSociales, leyesSocialesDeApu, manoDeObraSinLeyes } from "../leyesSocialesDeApu";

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

describe("cambiar el porcentaje recalcula lo que se ve", () => {
  const linea = (categoria: string, subtotal: number) => ({
    id: categoria,
    rendimiento: 2,
    factorAjuste: 1,
    subtotal,
    recurso: { recursoId: categoria, categoria, precioSnapshot: 50_000 },
  });
  const apu = {
    id: "a1",
    leyesSocialesPct: 0,
    costoDirecto: 200_000,
    detalles: [linea("MANO_OBRA", 100_000), linea("MATERIAL", 100_000)],
  } as unknown as APU;

  it("solo cambia la mano de obra y el total cuadra con las filas", () => {
    const r = aplicarLeyesSociales(apu, 0.65);
    expect(r.detalles.map((d) => d.subtotal)).toEqual([165_000, 100_000]);
    expect(r.costoDirecto).toBe(265_000);
    expect(apu.costoDirecto).toBe(200_000);
  });
  it("avisa cuando hay mano de obra en 0 %", () => {
    expect(manoDeObraSinLeyes(apu)).toBe(true);
    expect(manoDeObraSinLeyes(aplicarLeyesSociales(apu, 0.65))).toBe(false);
    expect(manoDeObraSinLeyes({ ...apu, detalles: [apu.detalles[1]] })).toBe(false);
  });
});
