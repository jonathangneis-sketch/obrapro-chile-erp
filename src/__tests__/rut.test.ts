import { describe, it, expect } from "vitest";
import { validarRUT } from "../lib/security/rut";

/**
 * `validarRUT` ahora delega en el validador único `@/lib/rut` (Parte A de la
 * auditoría 2026-10). La regla es la misma en todo el ERP: cuerpo de 7 u 8
 * dígitos y rechazo de los cuerpos con todos los dígitos iguales.
 *
 * Cambio de comportamiento deliberado: antes este validador aceptaba `1-9`,
 * `6-K` y `11.111.111-1`. Los tres pasan el módulo 11 pero no son RUT de
 * personas: un cuerpo de un solo dígito no existe como RUT, y un cuerpo con
 * todos los dígitos iguales tampoco. Aceptarlos era permitir identidades
 * falsas en la ficha, la facturación y los proveedores.
 */
describe("validarRUT — módulo 11 (delegado al validador único)", () => {
  it("acepta RUTs con dígito verificador correcto", () => {
    expect(validarRUT("12.345.678-5")).toBe(true);
    expect(validarRUT("20.544.034-8")).toBe(true);
  });

  it("acepta RUT sin puntos ni guion (mismo dígito verificador)", () => {
    expect(validarRUT("123456785")).toBe(true);
  });

  it("acepta dígito verificador K en mayúscula o minúscula", () => {
    // 12.345.670-K: cuerpo cuyo DV real es K (verificado con el algoritmo).
    expect(validarRUT("12.345.670-K")).toBe(true);
    expect(validarRUT("12.345.670-k")).toBe(true);
  });

  it("acepta un RUT con DV 0", () => {
    expect(validarRUT("10.000.004-0")).toBe(true);
  });

  it("RECHAZA los cuerpos con todos los dígitos iguales (cambio deliberado)", () => {
    // Antes se aceptaban; pasan el módulo 11 pero no son RUT reales.
    expect(validarRUT("11.111.111-1")).toBe(false);
    expect(validarRUT("22.222.222-2")).toBe(false);
  });

  it("RECHAZA cuerpos de un solo dígito (cambio deliberado)", () => {
    // Antes `1-9` y `6-K` se aceptaban; un RUT no puede tener un dígito.
    expect(validarRUT("1-9")).toBe(false);
    expect(validarRUT("6-K")).toBe(false);
  });

  it("rechaza dígito verificador incorrecto", () => {
    expect(validarRUT("1-8")).toBe(false);
    expect(validarRUT("76.543.210-K")).toBe(false);
    expect(validarRUT("12.345.678-0")).toBe(false);
  });

  it("rechaza entradas vacías, muy cortas o no numéricas en el cuerpo", () => {
    expect(validarRUT("")).toBe(false);
    expect(validarRUT("5")).toBe(false);
    expect(validarRUT("ABC-5")).toBe(false);
  });
});
