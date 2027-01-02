import { describe, it, expect } from "vitest";
import { ajustesPorFactura, montoVigente, montosNota, netoAnulacionTotal } from "../notasAjuste";

const nota = (
  facturaReferenciaId: string,
  tipo: "nota_credito" | "nota_debito",
  montoTotal: number,
  estado: "emitida" | "anulada" = "emitida",
) => ({ facturaReferenciaId, tipo, montoTotal, estado });

describe("ajustesPorFactura", () => {
  it("resta NC y suma ND por factura", () => {
    const m = ajustesPorFactura([
      nota("f1", "nota_credito", 119_000),
      nota("f1", "nota_debito", 11_900),
      nota("f2", "nota_credito", 5_000),
    ]);
    expect(m.get("f1")).toBe(-107_100);
    expect(m.get("f2")).toBe(-5_000);
  });

  it("ignora notas anuladas", () => {
    const m = ajustesPorFactura([nota("f1", "nota_credito", 50_000, "anulada")]);
    expect(m.get("f1")).toBeUndefined();
  });

  it("ignora notas con DTE no emitido o rechazado por el SII", () => {
    const m = ajustesPorFactura([
      { ...nota("f1", "nota_credito", 50_000), estadoDTE: "rechazado" as const },
      { ...nota("f1", "nota_credito", 20_000), estadoDTE: "error" as const },
      { ...nota("f1", "nota_credito", 10_000), estadoDTE: "emitiendo" as const },
      { ...nota("f1", "nota_credito", 1_000), estadoDTE: "aceptado" as const },
    ]);
    expect(m.get("f1")).toBe(-1_000);
  });
});

describe("montoVigente", () => {
  it("aplica el ajuste y no baja de cero", () => {
    expect(montoVigente(1_000_000, -119_000)).toBe(881_000);
    expect(montoVigente(1_000_000, undefined)).toBe(1_000_000);
    expect(montoVigente(100, -500)).toBe(0);
  });
});

describe("montosNota / netoAnulacionTotal (factura exenta DTE 34)", () => {
  it("nota sobre factura afecta lleva 19% de IVA", () => {
    expect(montosNota(100_000, false)).toEqual({ iva: 19_000, total: 119_000 });
    expect(netoAnulacionTotal(119_000, false)).toBe(100_000);
  });

  it("nota sobre factura exenta no lleva IVA y la anulación total acredita el vigente completo", () => {
    expect(montosNota(100_000, true)).toEqual({ iva: 0, total: 100_000 });
    expect(netoAnulacionTotal(100_000, true)).toBe(100_000);
  });
});
