/**
 * Importación del desglose de gastos generales que guardaba la pantalla
 * anterior (`config/pie_presupuesto`) a la estructura itemizada actual.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));
vi.mock("@/lib/engines/CalculationEngine", () => ({
  CalculationEngine: { generateAuditLog: vi.fn() },
}));

import { convertirLineaAnterior } from "../configuracionEconomicaService";

describe("convertirLineaAnterior", () => {
  it("monto fijo → línea global; categoría seguros → GG garantías y seguros", () => {
    expect(
      convertirLineaAnterior({ id: "a", categoria: "seguros", descripcion: "Póliza TRC", montoFijo: 900_000 }, 0),
    ).toEqual({ id: "a", grupo: "gg_garantias_seguros", descripcion: "Póliza TRC", modo: "global", monto: 900_000, cantidad: 1 });
  });

  it("% sobre CD → línea pct_cd; administración → GG oficina central", () => {
    expect(convertirLineaAnterior({ categoria: "administracion", descripcion: "Oficina", pctSobreCD: 2 }, 3)).toEqual({
      id: "gg-anterior-3",
      grupo: "gg_oficina_central",
      descripcion: "Oficina",
      modo: "pct_cd",
      pct: 2,
    });
  });

  it("categoría desconocida cae en costos indirectos de obra y sin descripción se nombra", () => {
    const l = convertirLineaAnterior({ categoria: "xyz" }, 1);
    expect(l.grupo).toBe("indirectos_obra");
    expect(l.descripcion).toBe("Línea importada");
    expect(l.modo).toBe("pct_cd");
    expect(l.pct).toBeUndefined();
  });
});
