import { describe, it, expect } from "vitest";
import {
  calcularItemOC,
  calcularTotalesOC,
  decimalesMoneda,
  redondearMoneda,
} from "../abastecimientoService";
import type { ItemOC } from "@/types/abastecimiento";

const item = (total: number) => ({ total }) as ItemOC;

describe("cálculo de OC por moneda", () => {
  it("CLP sin decimales, UF y USD con 2", () => {
    expect(decimalesMoneda("CLP")).toBe(0);
    expect(decimalesMoneda("UF")).toBe(2);
    expect(decimalesMoneda("USD")).toBe(2);
  });

  it("redondea sin errores binarios", () => {
    expect(redondearMoneda(1.005, "USD")).toBe(1.01);
    expect(redondearMoneda(1234.5, "CLP")).toBe(1235);
  });

  it("calcularItemOC aplica descuento y acota 0-100", () => {
    expect(calcularItemOC(3, 10_000, 10)).toBe(27_000);
    expect(calcularItemOC(1, 1_000, 150)).toBe(0);
    expect(calcularItemOC(1, 1_000, -20)).toBe(1_000);
    expect(calcularItemOC(1, 1_000, Number.NaN)).toBe(1_000);
  });

  it("una línea en UF conserva decimales", () => {
    expect(calcularItemOC(1, 0.45, 0, "UF")).toBe(0.45);
  });

  it("totales: neto, IVA 19% y total en CLP", () => {
    const t = calcularTotalesOC([item(100_000), item(50_001)]);
    expect(t.subtotal).toBe(150_001);
    expect(t.iva).toBe(28_500);
    expect(t.total).toBe(178_501);
  });

  it("totales en UF con 2 decimales", () => {
    const t = calcularTotalesOC([item(10.5)], "UF");
    expect(t.iva).toBe(2);
    expect(t.total).toBe(12.5);
  });
});
