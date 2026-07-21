import { describe, it, expect } from "vitest";
import { StructuralEngine } from "../structural";

describe("structural.ts", () => {
  describe("calcLosa", () => {
    it("case 1: standard load and length", () => {
      const res = StructuralEngine.calcLosa(5, 2);
      expect(res.espesorMinMm).toBe(Math.ceil((5 / 30) * 1000));
      expect(res.momentoKNm).toBeCloseTo((2 * 5 * 5) / 8);
    });

    it("case 2: heavy load and larger length", () => {
      const res = StructuralEngine.calcLosa(10, 15);
      expect(res.cortanteKN).toBeCloseTo((15 * 10) / 2);
      expect(res.observaciones).toEqual(
        expect.arrayContaining([expect.stringContaining("Sobrecarga alta")]),
      );
    });

    it("case 3 (edge): 0 length and load", () => {
      const res = StructuralEngine.calcLosa(0, 0);
      expect(res.momentoKNm).toBe(0);
      expect(res.cortanteKN).toBe(0);
      expect(res.espesorMinMm).toBe(0);
    });

    it("case 4 (edge): negative load", () => {
      const res = StructuralEngine.calcLosa(5, -2);
      expect(res.momentoKNm).toBeLessThan(0);
    });

    it("regression guard: calculation matching", () => {
      const res = StructuralEngine.calcLosa(5, 2);
      expect(res.momentoKNm).toBe(6.25);
    });
  });

  describe("calcViga", () => {
    it("case 1: standard beam", () => {
      const res = StructuralEngine.calcViga(5, 10);
      expect(res.momentoKNm).toBeCloseTo(31.25);
    });

    it("case 2: large beam", () => {
      const res = StructuralEngine.calcViga(10, 20);
      expect(res.momentoKNm).toBeCloseTo(250);
      expect(res.cortanteKN).toBeCloseTo(100);
    });

    it("case 3 (edge): 0 span", () => {
      const res = StructuralEngine.calcViga(0, 0);
      expect(res.momentoKNm).toBe(0);
    });

    it("case 4 (edge): negative load", () => {
      const res = StructuralEngine.calcViga(5, -10);
      expect(res.momentoKNm).toBeLessThan(0);
    });

    it("regression guard: minimal height logic", () => {
      const res = StructuralEngine.calcViga(6, 10);
      expect(res.momentoKNm).toBe(45);
      expect(res.alturaMinMm).toBe(Math.ceil((6 / 12) * 1000));
    });
  });

  describe("calcPilar", () => {
    it("case 1: standard pillar", () => {
      const res = StructuralEngine.calcPilar(40, 40, 3, 500);
      expect(res.cargaKN).toBe(500);
      expect(res.cumpleEsbeltez).toBe(true);
    });

    it("case 2: tall pillar fails esbeltez", () => {
      const res = StructuralEngine.calcPilar(20, 20, 6, 1000);
      expect(res.cumpleEsbeltez).toBe(false);
      expect(res.observaciones).toEqual(
        expect.arrayContaining([expect.stringContaining("Esbeltez")]),
      );
    });

    it("case 3 (edge): 0 dimensions", () => {
      const res = StructuralEngine.calcPilar(0, 0, 0, 0);
      expect(res.pAreaMinCm2).toBe(0);
    });

    it("case 4 (edge): negative load", () => {
      const res = StructuralEngine.calcPilar(30, 30, 3, -100);
      expect(res.cargaKN).toBe(-100);
    });

    it("regression guard: Euler load calculation presence", () => {
      const res = StructuralEngine.calcPilar(30, 30, 3, 500);
      expect(res.cargaCriticaEulerKN).toBeGreaterThan(0);
    });
  });

  describe("calcZapata", () => {
    it("case 1: standard zapata", () => {
      const res = StructuralEngine.calcZapata(1000, 200);
      expect(res.areaMinM2).toBeCloseTo(5.0);
    });

    it("case 2: low bearing capacity", () => {
      const res = StructuralEngine.calcZapata(1000, 40);
      expect(res.observaciones).toEqual(
        expect.arrayContaining([
          expect.stringContaining("Capacidad portante muy baja"),
        ]),
      );
    });

    it("case 3 (edge): 0 load", () => {
      const res = StructuralEngine.calcZapata(0, 200);
      expect(res.areaMinM2).toBe(0);
    });

    it("case 4 (edge): infinite area on 0 sigma", () => {
      const res = StructuralEngine.calcZapata(1000, 0);
      expect(res.areaMinM2).toBe(Infinity);
    });

    it("regression guard: exact area calculation", () => {
      const res = StructuralEngine.calcZapata(1000, 200);
      expect(res.areaMinM2).toBe(5);
      expect(res.ladoMm).toBe(Math.ceil(Math.sqrt(5) * 1000));
    });
  });

  describe("calcSismo", () => {
    it("case 1: standard sismo", () => {
      const res = StructuralEngine.calcSismo(
        "Metropolitana",
        "Uso Normal (I=1.0)",
        1000,
      );
      expect(res.Z).toBe(0.3);
      expect(res.I).toBe(1.0);
      expect(res.C).toBe(0.25);
    });

    it("case 2: Arica and Uso Especial", () => {
      const res = StructuralEngine.calcSismo(
        "Arica y Parinacota",
        "Uso Especial (I=1.2)",
        1000,
      );
      expect(res.Z).toBe(0.4);
      expect(res.I).toBe(1.2);
    });

    it("case 3 (edge): unknown region uses defaults", () => {
      const res = StructuralEngine.calcSismo(
        "UnknownRegion",
        "Uso Normal (I=1.0)",
        1000,
      );
      expect(res.Z).toBe(0.3);
    });

    it("case 4 (edge): unknown use uses defaults", () => {
      const res = StructuralEngine.calcSismo(
        "Metropolitana",
        "UnknownUse",
        1000,
      );
      expect(res.I).toBe(1.0);
    });

    it("regression guard: basal force matches simplified formula", () => {
      const res = StructuralEngine.calcSismo(
        "Metropolitana",
        "Uso Normal (I=1.0)",
        1000,
      );
      expect(res.fuerzaBasalKN).toBe(1000 * 0.3 * 1.0 * 0.25);
    });
  });

  describe("verificarArmadura", () => {
    it("case 1: valid rho", () => {
      const res = StructuralEngine.verificarArmadura(5, 20, 40);
      expect(res.cumpleMin).toBe(true);
      expect(res.cumpleMax).toBe(true);
    });

    it("case 2: rho < min", () => {
      const res = StructuralEngine.verificarArmadura(0.1, 20, 40);
      expect(res.cumpleMin).toBe(false);
    });

    it("case 3: rho > max", () => {
      const res = StructuralEngine.verificarArmadura(50, 20, 40);
      expect(res.cumpleMax).toBe(false);
    });

    it("case 4 (edge): 0 area", () => {
      const res = StructuralEngine.verificarArmadura(0, 20, 40);
      expect(res.rho).toBe(0);
      expect(res.cumpleMin).toBe(false);
    });

    it("regression guard: exact rho logic", () => {
      const res = StructuralEngine.verificarArmadura(5, 20, 40); // rho = 5 / 800 = 0.00625
      expect(res.rho).toBe(0.00625);
    });
  });

  describe("getters", () => {
    it("getZonasSismicas returns array", () => {
      expect(StructuralEngine.getZonasSismicas().length).toBeGreaterThan(0);
    });

    it("getUsoEdificios returns array", () => {
      expect(StructuralEngine.getUsoEdificios().length).toBeGreaterThan(0);
    });
  });
});
