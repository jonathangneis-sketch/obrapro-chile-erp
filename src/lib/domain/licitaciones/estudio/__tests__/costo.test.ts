import { describe, it, expect } from "vitest";
import { costoDirectoDePartidas, costoPropioDesde } from "../costo";

const p = (id: string, subtotal: number) => ({ id, codigo: id, descripcion: id, unidad: "m2", cantidad: 1, precioUnitario: subtotal, subtotal });

describe("costo propio desde presupuesto", () => {
  it("suma las partidas y cuenta las inválidas", () => {
    const r = costoDirectoDePartidas([p("a", 1000), p("b", 2500.4), p("c", Number.NaN), p("d", -5)]);
    expect(r).toEqual({ costoDirecto: 3500, partidas: 2, invalidas: 2 });
  });

  it("cae a cantidad × precio si falta el subtotal", () => {
    const sin = { ...p("x", 0), subtotal: Number.NaN, cantidad: 4, precioUnitario: 250 };
    expect(costoDirectoDePartidas([sin]).costoDirecto).toBe(1000);
  });

  it("aplica GG e imprevistos sobre el costo directo, sin utilidad", () => {
    expect(costoPropioDesde(1_000_000, 12, 3).costoPropio).toBe(1_150_000);
    expect(costoPropioDesde(1_000_000, 0, 0).costoPropio).toBe(1_000_000);
  });

  it("rechaza sin costo directo o con porcentajes inválidos", () => {
    expect(costoPropioDesde(0, 10, 2).error).toBe("SIN_COSTO_DIRECTO");
    expect(costoPropioDesde(100, -1, 2).error).toBe("PORCENTAJE_INVALIDO");
    expect(costoPropioDesde(100, 10, Number.NaN).error).toBe("PORCENTAJE_INVALIDO");
    expect(costoPropioDesde(100, 101, 0).error).toBe("PORCENTAJE_INVALIDO");
  });
});
