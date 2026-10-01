import { describe, it, expect } from "vitest";
import { ajustesPorFactura, montoVigente } from "../notasAjuste";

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
});

describe("montoVigente", () => {
  it("aplica el ajuste y no baja de cero", () => {
    expect(montoVigente(1_000_000, -119_000)).toBe(881_000);
    expect(montoVigente(1_000_000, undefined)).toBe(1_000_000);
    expect(montoVigente(100, -500)).toBe(0);
  });
});
