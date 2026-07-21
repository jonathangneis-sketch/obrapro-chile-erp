import { describe, it, expect } from "vitest";
import { MotorNCh433_2026, type InputNCh433 } from "../motor-nch433-2026";

// Valores de referencia: NCh433.Of1996 Mod.2009 (DS61/2011, texto refundido).
// Tabla 4.2 (clasificación suelo A-F por Vs30), Tabla 6.2 (Ao por zona),
// Tabla 6.3 (S/T0/T'/n/p por suelo), Tabla 6.4 (Cmáx por R), Ec.(6-2), Art.6.2.3.1.1.
//
// NOTA: no fue posible ejecutar vitest en el sandbox (falta binario nativo
// @rollup/rollup-linux-x64-gnu). Las aserciones numéricas usan tolerancia
// (toBeCloseTo) y fueron verificadas a mano; deben re-confirmarse corriendo
// `npm run test` en la máquina del usuario antes de dar por buena la suite.

describe("motor-nch433-2026.ts", () => {
  describe("Clasificación de suelo — Tabla 4.2 (A-F por Vs30)", () => {
    it("Vs30=950 -> Suelo A (roca)", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 950,
        zona: "Z1",
        sistema: "hormigon_muros",
        pisos: 1,
        peso_W_kN: 100,
      });
      expect(res.claseSuelo).toBe("A");
      expect(res.factor_S).toBe(0.9);
    });

    it("Vs30=600 -> Suelo B (500-900)", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 600,
        zona: "Z1",
        sistema: "hormigon_muros",
        pisos: 1,
        peso_W_kN: 100,
      });
      expect(res.claseSuelo).toBe("B");
      expect(res.factor_S).toBe(1.0);
    });

    it("Vs30=400 -> Suelo C (350-500)", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 400,
        zona: "Z1",
        sistema: "hormigon_muros",
        pisos: 1,
        peso_W_kN: 100,
      });
      expect(res.claseSuelo).toBe("C");
      expect(res.factor_S).toBe(1.05);
    });

    it("Vs30=200 -> Suelo D (180-350)", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 200,
        zona: "Z1",
        sistema: "hormigon_muros",
        pisos: 1,
        peso_W_kN: 100,
      });
      expect(res.claseSuelo).toBe("D");
      expect(res.factor_S).toBe(1.2);
    });

    it("Vs30=100 -> Suelo E (<180)", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 100,
        zona: "Z1",
        sistema: "hormigon_muros",
        pisos: 1,
        peso_W_kN: 100,
      });
      expect(res.claseSuelo).toBe("E");
      expect(res.factor_S).toBe(1.3);
      expect(res.advertencias.some((w) => w.includes("Suelo Tipo F"))).toBe(
        true,
      );
    });
  });

  describe("Aceleración efectiva Ao — Tabla 6.2", () => {
    it("Z1=0.20g, Z2=0.30g, Z3=0.40g", () => {
      const base = {
        vs30_ms: 500,
        sistema: "hormigon_muros" as const,
        pisos: 1,
        peso_W_kN: 100,
      };
      expect(MotorNCh433_2026.calcular({ ...base, zona: "Z1" }).aceleracion_ag).toBe(0.2);
      expect(MotorNCh433_2026.calcular({ ...base, zona: "Z2" }).aceleracion_ag).toBe(0.3);
      expect(MotorNCh433_2026.calcular({ ...base, zona: "Z3" }).aceleracion_ag).toBe(0.4);
    });
  });

  describe("Ec. (6-2): C = 2,75·Ao·S/(g·R) · (T'/T*)^n, acotado [Cmín, Cmáx]", () => {
    it("caso límite superior: T*=T' (factor período=1) supera Cmáx -> gobierna Tabla 6.4", () => {
      // Suelo A, Z3 (Ao=0.4g), hormigon_muros (R=4), T*=T'(A)=0.20s => factor=(T'/T*)^n=1
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 950,
        zona: "Z3",
        sistema: "hormigon_muros",
        pisos: 2,
        peso_W_kN: 1000,
        periodo_T_s: 0.2,
      });
      // C fórmula = 2.75*0.4*0.9/4 = 0.2475 ; Cmáx = 0.55*0.9*0.4 = 0.198
      expect(res.Cs_formula).toBeCloseTo(0.2475, 3);
      expect(res.Cs_max).toBeCloseTo(0.198, 3);
      expect(res.gobernadoPor).toBe("maximo");
      expect(res.Cs_usado).toBeCloseTo(0.198, 3);
      expect(res.cortante_base_V_kN).toBeCloseTo(198, 1);
    });

    it("caso intermedio: T* > T' reduce C por debajo de Cmáx -> gobierna la fórmula", () => {
      // Suelo D, Z2 (Ao=0.3g), hormigon_muros (R=4), T'=0.85, n=1.8, T*=1.7 (2×T')
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 200,
        zona: "Z2",
        sistema: "hormigon_muros",
        pisos: 8,
        peso_W_kN: 1000,
        periodo_T_s: 1.7,
      });
      // Cmín = 0.3*1.2/6 = 0.06 ; Cmáx = 0.55*1.2*0.3 = 0.198
      expect(res.Cs_min).toBeCloseTo(0.06, 3);
      expect(res.Cs_max).toBeCloseTo(0.198, 3);
      expect(res.gobernadoPor).toBe("formula");
      expect(res.Cs_formula).toBeGreaterThan(res.Cs_min);
      expect(res.Cs_formula).toBeLessThan(res.Cs_max);
      expect(res.Cs_usado).toBe(res.Cs_formula);
      // Orden de magnitud esperado ~0.07 (2,75*0.3*1.2/4 * 0.5^1.8 ≈ 0.0711)
      expect(res.Cs_formula).toBeCloseTo(0.0711, 2);
    });

    it("caso inferior: T* muy grande hace que la fórmula caiga bajo Cmín -> gobierna el mínimo", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 950, // Suelo A
        zona: "Z1", // Ao=0.2g
        sistema: "acero", // R=6
        pisos: 30,
        peso_W_kN: 1000,
        periodo_T_s: 5.0, // muy flexible
      });
      // Cmín = 0.2*0.9/6 = 0.03
      expect(res.Cs_min).toBeCloseTo(0.03, 3);
      expect(res.gobernadoPor).toBe("minimo");
      expect(res.Cs_usado).toBe(res.Cs_min);
      expect(res.advertencias.some((w) => w.includes("Cmín"))).toBe(true);
    });

    it("consistencia interna: Cs_min <= Cs_usado <= Cs_max siempre", () => {
      const casos: InputNCh433[] = [
        { vs30_ms: 900, zona: "Z3", sistema: "acero", pisos: 3, peso_W_kN: 500 },
        { vs30_ms: 300, zona: "Z2", sistema: "albanileria", pisos: 2, peso_W_kN: 300 },
        { vs30_ms: 120, zona: "Z1", sistema: "madera_ligero", pisos: 1, peso_W_kN: 80 },
        { vs30_ms: 550, zona: "Z3", sistema: "hormigon_porticos", pisos: 12, peso_W_kN: 4000 },
      ];
      for (const input of casos) {
        const res = MotorNCh433_2026.calcular(input);
        expect(res.Cs_usado).toBeGreaterThanOrEqual(res.Cs_min - 1e-9);
        expect(res.Cs_usado).toBeLessThanOrEqual(res.Cs_max + 1e-9);
        expect(res.cortante_base_V_kN).toBeCloseTo(
          res.Cs_usado * res.factor_I * input.peso_W_kN,
          6,
        );
      }
    });
  });

  describe("Casos límite", () => {
    it("peso = 0 -> V = 0", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 500,
        zona: "Z2",
        sistema: "hormigon_porticos",
        pisos: 5,
        peso_W_kN: 0,
      });
      expect(res.cortante_base_V_kN).toBe(0);
    });

    it("sin periodo_T_s explícito, T se estima como 0,1×pisos y se advierte", () => {
      const res = MotorNCh433_2026.calcular({
        vs30_ms: 500,
        zona: "Z2",
        sistema: "hormigon_porticos",
        pisos: 5,
        peso_W_kN: 100,
      });
      expect(res.periodo_T_s).toBe(0.5);
      expect(
        res.advertencias.some((w) => w.includes("análisis modal")),
      ).toBe(true);
    });
  });
});
