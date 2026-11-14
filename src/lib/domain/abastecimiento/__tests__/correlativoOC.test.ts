import { describe, it, expect } from "vitest";
import { mayorCorrelativoOC, siguienteCorrelativoOC } from "../correlativoOC";

describe("mayorCorrelativoOC", () => {
  it("toma el mayor del año pedido e ignora otros años y formatos", () => {
    expect(
      mayorCorrelativoOC(["OC-2026-0007", "OC-2026-0012", "OC-2025-0099", "OC-12", null, 5, " OC-2026-0003 "], 2026),
    ).toBe(12);
  });
  it("sin OC del año → 0", () => {
    expect(mayorCorrelativoOC([], 2026)).toBe(0);
    expect(mayorCorrelativoOC(["OC-2025-0040"], 2026)).toBe(0);
  });
  it("soporta más de 4 dígitos", () => {
    expect(mayorCorrelativoOC(["OC-2026-9999", "OC-2026-10000"], 2026)).toBe(10000);
  });
});

describe("siguienteCorrelativoOC", () => {
  it("con contador del año sigue el contador", () => {
    expect(siguienteCorrelativoOC({ ultimo: 8, year: 2026 }, 2026, 0)).toBe(9);
  });
  it("sin contador (datos migrados) continúa después de la mayor OC existente", () => {
    expect(siguienteCorrelativoOC(null, 2026, 12)).toBe(13);
  });
  it("año nuevo reinicia en 1 salvo que ya existan OC de ese año", () => {
    expect(siguienteCorrelativoOC({ ultimo: 80, year: 2025 }, 2026, 0)).toBe(1);
    expect(siguienteCorrelativoOC({ ultimo: 80, year: 2025 }, 2026, 4)).toBe(5);
  });
  it("un contador atrasado respecto de las OC existentes no repite números", () => {
    expect(siguienteCorrelativoOC({ ultimo: 3, year: 2026 }, 2026, 10)).toBe(11);
  });
});
