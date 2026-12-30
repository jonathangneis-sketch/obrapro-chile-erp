import { describe, expect, it } from "vitest";
import {
  formatCLP,
  formatCLPConDecimales,
  formatFechaCL,
  formatFechaHoraChile,
  formatNumeroDecimal,
  formatPorcentaje,
  formatRUT,
  formatTelefonoChile,
  formatUF,
  formatUSD,
  formatUnidad,
} from "..";

describe("formato canónico chileno", () => {
  it("presenta moneda, UF y porcentajes con convenciones locales y datos faltantes explícitos", () => {
    expect(formatCLP(1234)).toContain("1.234");
    expect(formatCLP(null)).toBe("Sin registro");
    expect(formatCLPConDecimales(1234.5)).toContain("1.234,50");
    expect(formatUSD(1234.5)).toContain("1.234,50");
    expect(formatUSD(null)).toBe("Sin registro");
    expect(formatUF(12.5)).toBe("UF 12,50");
    expect(formatUF(undefined)).toBe("Sin registro");
    expect(formatPorcentaje(12.5)).toBe("12,5%");
    expect(formatPorcentaje(undefined)).toBe("Sin registro");
    expect(formatNumeroDecimal(10, 1)).toBe("10,0");
    expect(formatNumeroDecimal(0.5, 2)).toBe("0,50");
    expect(formatNumeroDecimal(null)).toBe("Sin registro");
  });

  it("muestra unidades sin sustituir valores ausentes por cero", () => {
    expect(formatUnidad(1234.5, "m²")).toBe("1.234,5 m²");
    expect(formatUnidad(null, "kg")).toBe("Sin registro");
  });

  it("formatea RUT y teléfonos chilenos sin inventar prefijos o dígitos", () => {
    expect(formatRUT("123456785")).toBe("12.345.678-5");
    expect(formatRUT(undefined)).toBe("Sin registro");
    expect(formatTelefonoChile("+56912345678")).toBe("+56 9 1234 5678");
    expect(formatTelefonoChile("912345678")).toBe("9 1234 5678");
    expect(formatTelefonoChile(undefined)).toBe("Sin registro");
  });

  it("formatea fechas calendario y horas en zona America/Santiago", () => {
    expect(formatFechaCL("2026-10-23")).toBe("23-10-2026");
    expect(formatFechaCL(undefined)).toBe("Sin registro");
    // Período mensual (liquidación 2026-12): antes salía «30-11-2026».
    expect(formatFechaCL("2026-12")).toBe("12-2026");
    expect(formatFechaHoraChile(undefined)).toBe("Sin registro");
    expect(formatFechaHoraChile("fecha inválida")).toBe("Sin registro");
  });
});
