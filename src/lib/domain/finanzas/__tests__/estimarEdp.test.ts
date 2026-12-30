import { describe, expect, it } from "vitest";
import { estimarEdp } from "../estimarEdp";
import { calcularMontosEdp } from "../calcularMontosEdp";

describe("estimarEdp (calculadora de la portada)", () => {
  it("contrato de $120.000.000, 8 % de avance y 5 % de retención", () => {
    const r = estimarEdp({ montoContrato: "120.000.000", avancePeriodo: "8", retencion: "5" });
    expect(r).toEqual({
      ok: true,
      montos: { neto: 9_600_000, iva: 1_824_000, total: 11_424_000, retencion: 480_000, liquido: 10_944_000 },
    });
  });

  it("da exactamente lo mismo que el cálculo del EDP real", () => {
    const r = estimarEdp({ montoContrato: 87_350_000, avancePeriodo: "7,5", retencion: 10 });
    expect(r.ok && r.montos).toEqual(calcularMontosEdp((87_350_000 * 7.5) / 100, 10));
  });

  it("sin retención el líquido es el total con IVA", () => {
    const r = estimarEdp({ montoContrato: "1.000.000", avancePeriodo: "100", retencion: "0" });
    expect(r.ok && r.montos.liquido).toBe(1_190_000);
  });

  it.each([
    [{ montoContrato: "", avancePeriodo: "8", retencion: "5" }, "montoContrato"],
    [{ montoContrato: "-5", avancePeriodo: "8", retencion: "5" }, "montoContrato"],
    [{ montoContrato: "100", avancePeriodo: "0", retencion: "5" }, "avancePeriodo"],
    [{ montoContrato: "100", avancePeriodo: "101", retencion: "5" }, "avancePeriodo"],
    [{ montoContrato: "100", avancePeriodo: "abc", retencion: "5" }, "avancePeriodo"],
    [{ montoContrato: "100", avancePeriodo: "8", retencion: "31" }, "retencion"],
    [{ montoContrato: "100", avancePeriodo: "8", retencion: "-1" }, "retencion"],
  ])("rechaza datos inválidos sin inventar cifras (%o)", (entrada, campo) => {
    const r = estimarEdp(entrada);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.campo).toBe(campo);
  });
});
