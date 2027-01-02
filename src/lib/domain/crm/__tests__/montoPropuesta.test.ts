import { describe, expect, it } from "vitest";
import { totalConIvaDesdeNetoOportunidad } from "../montoPropuesta";

describe("totalConIvaDesdeNetoOportunidad", () => {
  it("convierte el neto del embudo en total con IVA", () => {
    expect(totalConIvaDesdeNetoOportunidad("1000000")).toBe(1_190_000);
  });
  it("sin monto o inválido no precarga nada", () => {
    expect(totalConIvaDesdeNetoOportunidad(null)).toBeUndefined();
    expect(totalConIvaDesdeNetoOportunidad("0")).toBeUndefined();
    expect(totalConIvaDesdeNetoOportunidad("abc")).toBeUndefined();
  });
});
