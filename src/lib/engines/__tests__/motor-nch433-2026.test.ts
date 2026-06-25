import { describe, it, expect } from "vitest";
import { MotorNCh433_2026, type InputNCh433 } from "../motor-nch433-2026";

describe("motor-nch433-2026.ts", () => {
  describe("MotorNCh433_2026.calcular", () => {
    it("case 1: Z3, S1, hormigon_muros, 5 pisos, 1000kN, I=1", () => {
      const input: InputNCh433 = { vs30_ms: 800, zona: "Z3", sistema: "hormigon_muros", pisos: 5, peso_W_kN: 1000, importancia_I: 1.0 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.aceleracion_ag).toBe(0.50);
      expect(res.claseSuelo).toBe("S1");
      expect(res.factor_R).toBe(4.0);
      expect(res.cortante_base_V_kN).toBeGreaterThan(0);
    });

    it("case 2: Z1, S4, acero, 10 pisos, 2000kN, I=1.2", () => {
      const input: InputNCh433 = { vs30_ms: 150, zona: "Z1", sistema: "acero", pisos: 10, peso_W_kN: 2000, importancia_I: 1.2 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.aceleracion_ag).toBe(0.30);
      expect(res.claseSuelo).toBe("S4");
      expect(res.factor_R).toBe(6.0);
      expect(res.advertencias).toEqual(expect.arrayContaining([expect.stringContaining("Suelo S4")]));
    });

    it("case 3 (edge): vs30_ms = 0 falls back to S4", () => {
      const input: InputNCh433 = { vs30_ms: 0, zona: "Z2", sistema: "madera_ligero", pisos: 1, peso_W_kN: 100 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.claseSuelo).toBe("S4");
    });

    it("case 4 (edge): pisos = 0 yields T = 0", () => {
      const input: InputNCh433 = { vs30_ms: 500, zona: "Z2", sistema: "hormigon_porticos", pisos: 0, peso_W_kN: 100 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.periodo_T_s).toBe(0);
    });

    it("case 5 (edge): peso = 0 yields V = 0", () => {
      const input: InputNCh433 = { vs30_ms: 500, zona: "Z2", sistema: "hormigon_porticos", pisos: 5, peso_W_kN: 0 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.cortante_base_V_kN).toBe(0);
    });

    it("regression guard: correct minimal Cs application", () => {
      // Cs_calculado = ag * S * I / R -> 0.3 * 1.0 * 1.0 / 6.0 = 0.05
      // Minimal Cs is 0.075
      const input: InputNCh433 = { vs30_ms: 800, zona: "Z1", sistema: "acero", pisos: 5, peso_W_kN: 1000 };
      const res = MotorNCh433_2026.calcular(input);
      expect(res.Cs_usado).toBe(0.075);
      expect(res.cortante_base_V_kN).toBe(75);
      expect(res.cumple_Cs_minimo).toBe(false);
      expect(res.advertencias).toEqual(expect.arrayContaining([expect.stringContaining("Cs_mín = 0.075")]));
    });
  });
});
