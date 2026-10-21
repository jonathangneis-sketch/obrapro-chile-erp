/**
 * Normalización del identificador de acceso del portal (solo RUT).
 *
 * Fija dos propiedades:
 *   1. Todas las formas de escribir el mismo RUT caen en la MISMA clave
 *      canónica: si no, un atacante evade el rate-limit con cambiar los puntos.
 *   2. El dígito verificador se EXIGE: `12.345.678-0` no llega a Firebase.
 */
import { describe, expect, it } from "vitest";
import {
  resolverIdentificadorPortal,
  rutCanonicoPortal,
} from "@/lib/portal/loginPortal";

describe("resolverIdentificadorPortal", () => {
  it("normaliza el RUT a la cuenta sintética, sin puntos ni guion", () => {
    expect(resolverIdentificadorPortal("12.345.678-5")).toBe(
      "123456785@portal.obrapro.cl",
    );
  });

  it("todas las formas del mismo RUT caen en la misma clave (no evaden el límite)", () => {
    const formas = [
      "12345678-5",
      "123456785",
      "12.345.678-5",
      "  12345678-5  ",
    ];
    const canonico = resolverIdentificadorPortal("12.345.678-5");
    for (const forma of formas) {
      expect(resolverIdentificadorPortal(forma)).toBe(canonico);
    }
  });

  it("acepta un RUT con dígito verificador K", () => {
    expect(resolverIdentificadorPortal("12.345.670-K")).toBe(
      "12345670K@portal.obrapro.cl",
    );
  });

  it("RECHAZA un RUT con el dígito verificador incorrecto", () => {
    // El bug que se corrige: `12.345.678-0` no es un RUT válido.
    expect(resolverIdentificadorPortal("12.345.678-0")).toBeNull();
    expect(resolverIdentificadorPortal("12.345.678-9")).toBeNull();
  });

  it("RECHAZA un correo: el portal se entra solo con RUT", () => {
    expect(resolverIdentificadorPortal("ana@personal.cl")).toBeNull();
    expect(resolverIdentificadorPortal("1234@empresa.cl")).toBeNull();
  });

  it("rechaza basura, vacíos y cuerpos imposibles", () => {
    expect(resolverIdentificadorPortal("")).toBeNull();
    expect(resolverIdentificadorPortal("abc")).toBeNull();
    expect(resolverIdentificadorPortal("123")).toBeNull();
    expect(resolverIdentificadorPortal("sin arroba ni rut")).toBeNull();
    expect(resolverIdentificadorPortal("11.111.111-1")).toBeNull();
    expect(resolverIdentificadorPortal(null)).toBeNull();
    expect(resolverIdentificadorPortal(undefined)).toBeNull();
    expect(resolverIdentificadorPortal(42)).toBeNull();
  });
});

describe("rutCanonicoPortal", () => {
  it("devuelve la forma con guion para mensajes y registros", () => {
    expect(rutCanonicoPortal("12.345.678-5")).toBe("12345678-5");
    expect(rutCanonicoPortal("123456785")).toBe("12345678-5");
  });

  it("devuelve null si el RUT no es válido", () => {
    expect(rutCanonicoPortal("12.345.678-0")).toBeNull();
    expect(rutCanonicoPortal("")).toBeNull();
  });
});
