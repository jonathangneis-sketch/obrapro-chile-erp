import { describe, expect, it } from "vitest";
import { tasaAdjudicacion } from "../tasaAdjudicacion";

describe("tasaAdjudicacion", () => {
  it("5 ganadas y 20 perdidas dan 20 %, no 100 %", () => {
    expect(tasaAdjudicacion(5, 20)).toBe(20);
  });

  it("sin ninguna postulación resuelta no hay tasa (la pantalla muestra —)", () => {
    expect(tasaAdjudicacion(0, 0)).toBeNull();
  });

  it("una organización que ganó todo ve 100 %", () => {
    expect(tasaAdjudicacion(3, 0)).toBe(100);
  });

  it("una que perdió todo ve 0 %, no un guion", () => {
    expect(tasaAdjudicacion(0, 4)).toBe(0);
  });

  it("redondea al entero más cercano", () => {
    expect(tasaAdjudicacion(1, 2)).toBe(33);
    expect(tasaAdjudicacion(2, 1)).toBe(67);
  });

  it("ignora valores negativos o no numéricos", () => {
    expect(tasaAdjudicacion(-3, 5)).toBe(0);
    expect(tasaAdjudicacion(Number.NaN, Number.NaN)).toBeNull();
  });
});
