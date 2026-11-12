import { describe, expect, it } from "vitest";
import { esFeriadoNacional } from "../vacaciones";
import { calcularFeriadoProporcional } from "@/lib/domain/hr/finiquitoCalculos";

describe("esFeriadoNacional", () => {
  it("reconoce un feriado cargado y descarta un día común", () => {
    expect(esFeriadoNacional(new Date(2026, 11, 8))).toBe(true);
    expect(esFeriadoNacional(new Date(2026, 11, 9))).toBe(false);
  });

  it("alarga el feriado proporcional del finiquito cuando un festivo cae dentro", () => {
    // 273 días desde el ingreso → 9,1 meses × 1,25 = 11,375 días hábiles.
    // Desde el 01-12-2026: sin festivos se completan el 15-12 (15 corridos);
    // el 08-12 (Inmaculada Concepción) corre el término al 16-12.
    const ingreso = new Date(2026, 2, 2);
    const termino = new Date(2026, 10, 30);
    expect(calcularFeriadoProporcional(900_000, ingreso, termino)).toBe(461_250);
    expect(calcularFeriadoProporcional(900_000, ingreso, termino, esFeriadoNacional)).toBe(491_250);
  });
});
