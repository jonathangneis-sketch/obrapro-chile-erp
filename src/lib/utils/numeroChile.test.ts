import { describe, it, expect } from "vitest";
import { parseNumeroChile } from "./numeroChile";

describe("parseNumeroChile", () => {
  it("coma decimal: 7,5 horas son 7.5, no 75", () => {
    expect(parseNumeroChile("7,5")).toBe(7.5);
    expect(parseNumeroChile("1.234,5")).toBe(1234.5);
  });

  it("punto de miles en CLP", () => {
    expect(parseNumeroChile("1.500.000")).toBe(1500000);
    expect(parseNumeroChile("$ 450.000")).toBe(450000);
    expect(parseNumeroChile("1.500")).toBe(1500);
  });

  it("punto decimal con otra cantidad de decimales", () => {
    expect(parseNumeroChile("7.5")).toBe(7.5);
    expect(parseNumeroChile("0.25")).toBe(0.25);
  });

  it("parte entera cero: siempre decimal (rendimientos de APU)", () => {
    expect(parseNumeroChile("0.125")).toBe(0.125);
    expect(parseNumeroChile("0,125")).toBe(0.125);
    expect(parseNumeroChile("12.500")).toBe(12500);
  });

  it("enteros simples, negativos y numbers", () => {
    expect(parseNumeroChile("30")).toBe(30);
    expect(parseNumeroChile("-1.200")).toBe(-1200);
    expect(parseNumeroChile(12)).toBe(12);
  });

  it("vacío o sin dígitos devuelve null", () => {
    expect(parseNumeroChile("")).toBeNull();
    expect(parseNumeroChile("abc")).toBeNull();
    expect(parseNumeroChile(undefined)).toBeNull();
    expect(parseNumeroChile(Number.NaN)).toBeNull();
  });
});
