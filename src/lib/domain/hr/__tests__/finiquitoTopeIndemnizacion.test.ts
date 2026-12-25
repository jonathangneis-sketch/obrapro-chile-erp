/**
 * El tope de 90 UF de las indemnizaciones (Art. 172 CT) es de la ley laboral y no se mueve
 * cuando el tope imponible previsional se reajusta (1 de enero). Se simula un imponible distinto.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("../previredIndicadores", async (importOriginal) => {
  const real = await importOriginal<typeof import("../previredIndicadores")>();
  return { ...real, TOPE_IMPONIBLE_UF: 87.8 };
});

import { calcularBaseIndemnizatoria, TOPE_INDEMNIZACION_UF } from "../finiquitoCalculos";

describe("tope de indemnización: 90 UF fijo", () => {
  it("la constante legal es 90 UF", () => {
    expect(TOPE_INDEMNIZACION_UF).toBe(90);
  });

  it("aunque el imponible previsional baje a 87,8 UF, la base indemnizatoria topa en 90 UF", () => {
    const valorUF = 40_000;
    // Sueldo de 5.000.000: sobre ambos topes; manda el tope legal de 90 UF = 3.600.000.
    expect(calcularBaseIndemnizatoria(5_000_000, valorUF)).toBe(90 * valorUF);
  });

  it("bajo el tope no se recorta", () => {
    expect(calcularBaseIndemnizatoria(1_000_000, 40_000)).toBe(1_000_000);
  });
});
