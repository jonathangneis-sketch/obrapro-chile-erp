/**
 * Tests — Aguinaldo proporcional (Fiestas Patrias / Navidad). El prorrateo
 * es puramente aritmético; no valida si corresponde pagar aguinaldo (eso lo
 * decide la política/convenio de la empresa, ver comentario del módulo).
 */
import { describe, it, expect } from "vitest";
import { calcularAguinaldoProporcional, itemHaberAguinaldo } from "../aguinaldoCalculos";

describe("calcularAguinaldoProporcional", () => {
  it("paga el monto completo cuando se trabajó todo el periodo de referencia", () => {
    const r = calcularAguinaldoProporcional({ montoBase: 120_000, diasTrabajados: 365 });
    expect(r.proporcion).toBe(1);
    expect(r.monto).toBe(120_000);
  });

  it("prorratea por días trabajados dentro del periodo de referencia", () => {
    const r = calcularAguinaldoProporcional({ montoBase: 120_000, diasTrabajados: 182, diasPeriodoReferencia: 365 });
    expect(r.proporcion).toBeCloseTo(182 / 365, 6);
    expect(r.monto).toBe(59_836);
  });

  it("acepta un periodo de referencia distinto al año completo (ej: semestre)", () => {
    const r = calcularAguinaldoProporcional({ montoBase: 60_000, diasTrabajados: 90, diasPeriodoReferencia: 180 });
    expect(r.monto).toBe(30_000);
  });

  it("nunca paga más del monto base, aunque los días trabajados excedan el periodo", () => {
    const r = calcularAguinaldoProporcional({ montoBase: 100_000, diasTrabajados: 400, diasPeriodoReferencia: 365 });
    expect(r.proporcion).toBe(1);
    expect(r.monto).toBe(100_000);
  });

  it("retorna 0 si el monto base es 0 o negativo, sin lanzar", () => {
    expect(calcularAguinaldoProporcional({ montoBase: 0, diasTrabajados: 100 }).monto).toBe(0);
    expect(calcularAguinaldoProporcional({ montoBase: -5000, diasTrabajados: 100 }).monto).toBe(0);
  });

  it("retorna 0 si no hay días trabajados", () => {
    expect(calcularAguinaldoProporcional({ montoBase: 100_000, diasTrabajados: 0 }).monto).toBe(0);
  });
});

describe("itemHaberAguinaldo", () => {
  it("distingue el concepto según el periodo", () => {
    const resultado = { montoBase: 100_000, proporcion: 1, monto: 100_000 };
    expect(itemHaberAguinaldo("fiestas_patrias", resultado).concepto).toBe("Aguinaldo Fiestas Patrias");
    expect(itemHaberAguinaldo("navidad", resultado).concepto).toBe("Aguinaldo de Navidad");
  });

  it("se marca como haber imponible", () => {
    const item = itemHaberAguinaldo("navidad", { montoBase: 50_000, proporcion: 1, monto: 50_000 });
    expect(item.tipo).toBe("haber_imponible");
    expect(item.monto).toBe(50_000);
  });
});
