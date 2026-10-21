/**
 * Normalización del identificador de acceso del portal.
 *
 * Fija la propiedad que hace posible el rate-limit por cuenta: todas las formas
 * de escribir el mismo RUT tienen que caer en la MISMA clave canónica. Si no,
 * un atacante evade el límite con solo cambiar los puntos.
 */
import { describe, expect, it } from "vitest";
import { resolverIdentificadorPortal } from "@/lib/portal/loginPortal";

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

  it("asegura que una forma de RUT con guion y su variante sin guion coinciden", () => {
    expect(resolverIdentificadorPortal("12345678-5")).toBe(
      resolverIdentificadorPortal("12.345.678-5"),
    );
  });

  it("normaliza también un RUT con dígito verificador K", () => {
    expect(resolverIdentificadorPortal("12.345.678-K")).toBe(
      "12345678K@portal.obrapro.cl",
    );
  });

  it("acepta un correo y lo pasa a minúsculas", () => {
    expect(resolverIdentificadorPortal("  Ana@Personal.CL ")).toBe(
      "ana@personal.cl",
    );
  });

  it("no confunde un correo con números con un RUT", () => {
    expect(resolverIdentificadorPortal("1234@empresa.cl")).toBe(
      "1234@empresa.cl",
    );
  });

  it("rechaza lo que no es ni RUT ni correo", () => {
    expect(resolverIdentificadorPortal("")).toBeNull();
    expect(resolverIdentificadorPortal("abc")).toBeNull();
    expect(resolverIdentificadorPortal("123")).toBeNull();
    expect(resolverIdentificadorPortal("sin arroba ni rut")).toBeNull();
    expect(resolverIdentificadorPortal("persona@sinpunto")).toBeNull();
    expect(resolverIdentificadorPortal(null)).toBeNull();
    expect(resolverIdentificadorPortal(42)).toBeNull();
    expect(resolverIdentificadorPortal(`${"a".repeat(200)}@x.cl`)).toBeNull();
  });
});
