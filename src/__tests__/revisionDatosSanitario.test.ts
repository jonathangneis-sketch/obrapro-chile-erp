import { describe, expect, it } from "vitest";
import { datosRevisionSanitario } from "@/lib/sanitario/revisionDatos";

describe("datos de la Revisión RIDAA desde el estado guardado", () => {
  it("sin estado: todo vacío, consumo 0 y sin red (no inventa 0,6 m³/día)", () => {
    for (const raw of [null, undefined, 5, "x", {}]) {
      const d = datosRevisionSanitario(raw);
      expect(d.hayRed).toBe(false);
      expect(d.consumoDiarioM3).toBe(0);
      expect(d.artefactos).toEqual([]);
    }
  });

  it("lee artefactos de agua fría, consumo y alcantarillado guardados", () => {
    const d = datosRevisionSanitario({
      networks: {
        AGUA_FRIA: [
          { id: "s1", artefactoId: "wc", cantidad: 2 },
          { id: "s2", artefactoId: "ducha", cantidad: 1 },
          { id: "s3", artefactoId: "tina", cantidad: 0 },
        ],
        AGUA_CALIENTE: [{ id: "s9", artefactoId: "ducha", cantidad: 5 }],
      },
      designParams: { personas: 4, dotacion: 150 },
      sewerTramos: [{ id: "t1", nudoOrigen: "CI-1", nudoDestino: "CI-2" }],
      sewerCamaras: [{ nombre: "CI-1", longitudM: 10 }],
    });
    expect(d.artefactos).toEqual([
      { id: "wc", cantidad: 2 },
      { id: "ducha", cantidad: 1 },
    ]);
    expect(d.consumoDiarioM3).toBeCloseTo(0.6, 10); // 4 × 150 / 1000
    expect(d.tramosAlcantarillado).toHaveLength(1);
    expect(d.camaras).toEqual([{ nombre: "CI-1", longitudM: 10, diametroMm: 110 }]);
    expect(d.hayRed).toBe(true);
  });

  it("descarta datos inválidos (NaN, negativos, tipos erróneos)", () => {
    const d = datosRevisionSanitario({
      networks: { AGUA_FRIA: [{ artefactoId: "wc", cantidad: NaN }, { artefactoId: 3, cantidad: 1 }] },
      designParams: { personas: -4, dotacion: 150 },
      sewerTramos: [null, 7],
    });
    expect(d.artefactos).toEqual([]);
    expect(d.consumoDiarioM3).toBe(0);
    expect(d.tramosAlcantarillado).toEqual([]);
    expect(d.hayRed).toBe(false);
  });
});
