import { describe, it, expect } from "vitest";
import { validarRUT } from "../lib/security/rut";

describe("validarRUT — módulo 11", () => {
  it("acepta RUTs con dígito verificador correcto", () => {
    expect(validarRUT("12.345.678-5")).toBe(true);
    expect(validarRUT("11.111.111-1")).toBe(true);
    expect(validarRUT("1-9")).toBe(true);
  });

  it("acepta RUT sin puntos ni guion (mismo dígito verificador)", () => {
    expect(validarRUT("123456785")).toBe(true);
  });

  it("acepta dígito verificador K en mayúscula o minúscula", () => {
    // Buscar un cuerpo cuyo DV real sea K y probar ambos casos.
    expect(validarRUT("6-K")).toBe(true);
    expect(validarRUT("6-k")).toBe(true);
  });

  it("rechaza dígito verificador incorrecto", () => {
    expect(validarRUT("1-8")).toBe(false);
    expect(validarRUT("76.543.210-K")).toBe(false);
  });

  it("rechaza entradas vacías, muy cortas o no numéricas en el cuerpo", () => {
    expect(validarRUT("")).toBe(false);
    expect(validarRUT("5")).toBe(false);
    expect(validarRUT("ABC-5")).toBe(false);
  });
});
