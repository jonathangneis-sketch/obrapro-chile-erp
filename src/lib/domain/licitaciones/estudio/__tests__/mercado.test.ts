import { describe, expect, it } from "vitest";
import { aDistribucionHistorica, cuantil, filtrarHistorico, perfilRival, resumirMercado, type LicitacionHistorica } from "../mercado";

const L = (codigo: string, base: number | undefined, ofs: [string, number, boolean][], extra: Partial<LicitacionHistorica> = {}): LicitacionHistorica => ({
  codigo, organismo: "SERVIU", presupuestoOficial: base,
  ofertas: ofs.map(([proveedor, precio, adjudicada]) => ({ proveedor, precio, adjudicada })), ...extra,
});

describe("cuantil", () => {
  it("interpola y maneja vacíos", () => {
    expect(cuantil([], 0.5)).toBeNull();
    expect(cuantil([5], 0.9)).toBe(5);
    expect(cuantil([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(cuantil([1, 2, 3, 4], 0)).toBe(1);
    expect(cuantil([1, 2, 3, 4], 1)).toBe(4);
  });
});

describe("filtrarHistorico", () => {
  it("filtra por organismo, rubro, región y fecha", () => {
    const xs = [
      L("a", 100, [], { organismo: "MOP", rubro: "vialidad", region: "RM", fechaAdjudicacion: "2025-01-01" }),
      L("b", 100, [], { organismo: "SERVIU", fechaAdjudicacion: "2026-01-01" }),
    ];
    expect(filtrarHistorico(xs, { organismo: "MOP" }).map((x) => x.codigo)).toEqual(["a"]);
    expect(filtrarHistorico(xs, { desde: "2025-06-01" }).map((x) => x.codigo)).toEqual(["b"]);
    expect(filtrarHistorico(xs, {})).toHaveLength(2);
  });
});

describe("resumirMercado", () => {
  const xs = [
    L("1", 1000, [["A", 900, true], ["B", 950, false], ["C", 1000, false]]),
    L("2", 2000, [["A", 1800, true], ["B", 1900, false]]),
    L("3", 1000, [["D", 800, true]]),
    L("4", undefined, [["A", 500, true]]),
  ];
  const r = resumirMercado(xs);
  it("cuenta licitaciones, razones y oferentes", () => {
    expect(r.licitaciones).toBe(4);
    expect(r.conRazonDePrecio).toBe(3);
    expect(r.razonOfertas.mediana).toBeCloseTo(0.925, 6);
    expect(r.razonAdjudicada.mediana).toBeCloseTo(0.9, 6);
    expect(r.oferentes.unico).toBe(2);
  });
  it("ordena ganadores y mide concentración", () => {
    expect(r.ganadoresFrecuentes[0]).toMatchObject({ proveedor: "A", adjudicaciones: 3 });
    expect(r.concentracionTop1).toBeCloseTo(0.75, 6);
  });
  it("advierte con pocos datos y presupuestos ausentes", () => {
    expect(r.advertencias.join(" ")).toContain("orientativas");
    expect(r.advertencias.join(" ")).toContain("no publican presupuesto");
  });
  it("sin datos no inventa", () => {
    const v = resumirMercado([]);
    expect(v.razonOfertas.mediana).toBeNull();
    expect(v.concentracionTop1).toBeNull();
  });
});

describe("aDistribucionHistorica y perfilRival", () => {
  const xs = [L("1", 1000, [["A", 900, true], ["B", 950, false]]), L("2", undefined, [["A", 1, true]])];
  it("arma la distribución para la simulación", () => {
    const d = aDistribucionHistorica(xs);
    expect(d.razonesPrecio).toEqual([0.9, 0.95]);
    expect(d.nOferentes).toEqual([2, 1]);
  });
  it("perfila a un rival", () => {
    const p = perfilRival(xs, "A");
    expect(p).toMatchObject({ participaciones: 2, adjudicaciones: 2, tasaExito: 1 });
    expect(p.razonMediana).toBeCloseTo(0.9, 6);
    expect(perfilRival(xs, "Z").participaciones).toBe(0);
  });
});
