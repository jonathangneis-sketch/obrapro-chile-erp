import { describe, it, expect } from "vitest";
import { calcularMontosEdp } from "./calcularMontosEdp";

describe("calcularMontosEdp", () => {
  const casos: [string, number, number | null | undefined, boolean, number[]][] = [
    // neto, pctRet, afecta -> [neto, iva, total, retencion, liquido]
    ["retención 0", 1_000_000, 0, true, [1_000_000, 190_000, 1_190_000, 0, 1_190_000]],
    ["retención null/undefined = 0", 1_000_000, null, true, [1_000_000, 190_000, 1_190_000, 0, 1_190_000]],
    ["retención pactada 5%", 1_000_000, 5, true, [1_000_000, 190_000, 1_190_000, 50_000, 1_140_000]],
    ["retención 10%", 2_500_000, 10, true, [2_500_000, 475_000, 2_975_000, 250_000, 2_725_000]],
    ["redondeo IVA", 1_001, 0, true, [1_001, 190, 1_191, 0, 1_191]],
    ["redondeo retención", 333, 5, true, [333, 63, 396, 17, 379]],
    ["neto decimal", 100.6, 0, true, [101, 19, 120, 0, 120]],
    ["no afecta IVA", 1_000_000, 5, false, [1_000_000, 0, 1_000_000, 50_000, 950_000]],
    ["neto 0", 0, 5, true, [0, 0, 0, 0, 0]],
    ["NaN", NaN, 5, true, [0, 0, 0, 0, 0]],
  ];
  it.each(casos)("%s", (_n, neto, pct, afecta, [n, iva, total, ret, liq]) => {
    expect(calcularMontosEdp(neto, pct, afecta)).toEqual({
      neto: n, iva, total, retencion: ret, liquido: liq,
    });
  });
});
