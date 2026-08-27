import { describe, it, expect } from "vitest";
import { getCodigoMutual, CODIGOS_MUTUALIDAD_PREVIRED } from "@/lib/domain/hr/previredIndicadores";

/**
 * Pin de los códigos Previred de Mutualidad (columna 96 del archivo 105 —
 * "Formato Largo Variable por Separador", Tabla N°19).
 *
 * ── Por qué existe este test ────────────────────────────────────────────────
 * `PreviredService.mapMutual` tenía su propia tabla de códigos, nunca
 * verificada contra el instructivo oficial. Al verificarla (auditoría
 * 2026-08-21, ver la nota junto a `CODIGOS_MUTUALIDAD_PREVIRED` en
 * `previredIndicadores.ts`) resultó que 3 de los 4 valores estaban mal:
 * solo ACHS coincidía por casualidad. Este test fija los valores oficiales
 * para que un cambio futuro sea deliberado y visible en el diff.
 */
describe("Códigos Previred de Mutualidad", () => {
  it("coinciden con la Tabla N°19 de Previred", () => {
    expect(CODIGOS_MUTUALIDAD_PREVIRED).toEqual({
      achs: "01",
      museg: "02",
      ist: "03",
      isl: "00",
    });
  });

  it("getCodigoMutual resuelve las 4 mutualidades conocidas por Trabajador.mutual", () => {
    expect(getCodigoMutual("achs")).toBe("01");
    expect(getCodigoMutual("museg")).toBe("02");
    expect(getCodigoMutual("ist")).toBe("03");
    expect(getCodigoMutual("isl")).toBe("00");
  });

  it("tolera mayúsculas y espacios (datos digitados a mano)", () => {
    expect(getCodigoMutual("ACHS")).toBe("01");
    expect(getCodigoMutual("  achs  ")).toBe("01");
  });

  it("una mutualidad desconocida o ausente devuelve '00' en vez de romper la exportación", () => {
    expect(getCodigoMutual("mutual-inexistente")).toBe("00");
    expect(getCodigoMutual(undefined)).toBe("00");
    expect(getCodigoMutual(null)).toBe("00");
    expect(getCodigoMutual("")).toBe("00");
  });

  it("no hay dos mutualidades reales con el mismo código (colisión = planilla rechazada)", () => {
    const codigos = Object.entries(CODIGOS_MUTUALIDAD_PREVIRED)
      .filter(([clave]) => clave !== "isl") // isl comparte "00" con "sin mutual" por definición de la Tabla N°19, no es una colisión real
      .map(([, codigo]) => codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
  });
});
