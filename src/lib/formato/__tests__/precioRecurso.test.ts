import { describe, it, expect } from "vitest";
import { formatPrecioRecurso } from "../moneda";

const sinEspacios = (s: string) => s.replace(/\s|\u00a0/g, "");

describe("formatPrecioRecurso", () => {
  it("pesos con punto de miles, sin depender del idioma del navegador", () => {
    expect(sinEspacios(formatPrecioRecurso(1234567, "CLP"))).toBe("$1.234.567");
  });
  it("pesos con decimales solo si el precio los tiene", () => {
    expect(sinEspacios(formatPrecioRecurso(1250.5, "CLP"))).toBe("$1.250,50");
  });
  it("UF con dos decimales y coma", () => {
    expect(sinEspacios(formatPrecioRecurso(1.5, "UF"))).toBe("UF1,50");
  });
  it("sin dato: Sin registro", () => {
    expect(formatPrecioRecurso(undefined, "CLP")).toBe("Sin registro");
  });
});
