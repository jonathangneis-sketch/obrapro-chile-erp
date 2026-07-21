import { describe, it, expect } from "vitest";
import {
  MotorAnalisisMatricial2D,
  type InputAnalisisMatricial,
} from "../analisisMatricial";

/**
 * Estos 4 casos fueron validados numéricamente contra soluciones de forma
 * cerrada ANTES de escribir el motor definitivo (prototipado en sandbox).
 * Son la garantía de que el Método de Rigidez Directa está correctamente
 * implementado — no tocar sin volver a verificar contra la teoría.
 */

// Acero genérico: E = 200 000 MPa, A = 100 cm², I = 8000 cm⁴ (perfil robusto de prueba)
const E_MPA = 200000;
const A_CM2 = 100;
const I_CM4 = 8000;

function EI_kNm2() {
  return E_MPA * 1000 * (I_CM4 / 1e8);
}

describe("analisisMatricial.ts — MotorAnalisisMatricial2D", () => {
  describe("Pórticos — voladizo con carga puntual en la punta", () => {
    it("case 1: δ = PL³/3EI, M_empotramiento = P·L (solución cerrada)", () => {
      const L = 3;
      const P = -10; // kN, hacia abajo
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: L, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [{ nodoId: 2, Fy: P }],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      const EI = EI_kNm2();
      const deflexionTeoricaMm = (P * L ** 3) / (3 * EI) * 1000;
      const momentoTeorico = Math.abs(P) * L;

      expect(r.nodos[1].dy_mm).toBeCloseTo(deflexionTeoricaMm, 2);
      expect(r.nodos[0].Mz_kNm).toBeCloseTo(momentoTeorico, 2);
      expect(r.nodos[0].Ry_kN).toBeCloseTo(Math.abs(P), 2);
      expect(r.advertencias).toEqual([]);
    });

    it("case 2: sin cargas nodales el desplazamiento es 0", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      expect(r.desplazamientoMaxMm).toBe(0);
    });
  });

  describe("Pórticos — voladizo con carga distribuida uniforme", () => {
    it("case 1: δ = wL⁴/8EI, M_empotramiento = wL²/2 (solución cerrada)", () => {
      const L = 4;
      const w = -5; // kN/m, hacia abajo
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: L, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [],
        cargasDistribuidas: [{ elementoId: 1, wy: w }],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      const EI = EI_kNm2();
      const deflexionTeoricaMm = (w * L ** 4) / (8 * EI) * 1000;
      const momentoTeorico = (Math.abs(w) * L * L) / 2;
      const reaccionTeorica = Math.abs(w) * L;

      expect(r.nodos[1].dy_mm).toBeCloseTo(deflexionTeoricaMm, 2);
      expect(r.nodos[0].Mz_kNm).toBeCloseTo(momentoTeorico, 2);
      expect(r.nodos[0].Ry_kN).toBeCloseTo(reaccionTeorica, 2);
    });

    it("case 2 (edge): carga distribuida en modelo reticulado se ignora con advertencia", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "reticulado", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: 0 },
        ],
        cargasNodales: [],
        cargasDistribuidas: [{ elementoId: 1, wy: -5 }],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      expect(r.advertencias.some((a) => a.includes("ignorada"))).toBe(true);
    });
  });

  describe("Pórticos — viga simplemente apoyada, carga puntual al centro", () => {
    it("case 1: δ_centro = PL³/48EI, M_centro = PL/4 (2 elementos, nodo medio)", () => {
      const Ltotal = 6;
      const P = -20;
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: false, restrMz: false },
          { id: 3, x: 6, y: 0, restrFx: false, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
          { id: 2, nodoI: 2, nodoJ: 3, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [{ nodoId: 2, Fy: P }],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      const EI = EI_kNm2();
      const deflexionTeoricaMm = (P * Ltotal ** 3) / (48 * EI) * 1000;
      const momentoTeorico = (Math.abs(P) * Ltotal) / 4;

      expect(r.nodos[1].dy_mm).toBeCloseTo(deflexionTeoricaMm, 2);
      expect(r.nodos[0].Ry_kN).toBeCloseTo(Math.abs(P) / 2, 2);
      expect(r.nodos[2].Ry_kN).toBeCloseTo(Math.abs(P) / 2, 2);
      expect(r.elementos[0].MmaxAbs).toBeCloseTo(momentoTeorico, 2);
    });
  });

  describe("Reticulados — cercha de 2 barras con carga en el ápice", () => {
    it("case 1: fuerzas axiales por método de rigidez = método de los nudos (estática)", () => {
      // Nodos base (0,0) y (4,0) fijos, ápice (2,3) con carga vertical.
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 2, x: 4, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 3, x: 2, y: 3, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 3, tipo: "reticulado", E_MPa: E_MPA, A_cm2: 50, I_cm4: 0 },
          { id: 2, nodoI: 2, nodoJ: 3, tipo: "reticulado", E_MPa: E_MPA, A_cm2: 50, I_cm4: 0 },
        ],
        cargasNodales: [{ nodoId: 3, Fy: -10 }],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);

      // Método de los nudos (estática pura, independiente del FEM):
      const L1 = Math.hypot(2, 3);
      const N1Teorico = (-10 * L1) / 6; // compresión (negativo), por simetría N1 = N2

      expect(r.elementos[0].N_i).toBeCloseTo(N1Teorico, 2);
      expect(r.elementos[1].N_i).toBeCloseTo(N1Teorico, 2);
      expect(r.elementos[0].N_i).toBeLessThan(0); // compresión, coherente con la geometría
    });

    it("case 2 (edge): momento nodal en reticulado se ignora con advertencia", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "reticulado", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: 0 },
        ],
        cargasNodales: [{ nodoId: 2, Mz: 5 }],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      expect(r.advertencias.some((a) => a.includes("GDL rotacional"))).toBe(true);
      expect(r.nodos[1].rz_mrad).toBeNull();
    });
  });

  describe("Validaciones y casos borde", () => {
    it("case 1: lanza error si se mezclan tipos de elemento", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: false, restrMz: false },
          { id: 3, x: 3, y: -3, restrFx: true, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
          { id: 2, nodoI: 3, nodoJ: 2, tipo: "reticulado", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: 0 },
        ],
        cargasNodales: [],
        cargasDistribuidas: [],
      };
      expect(() => MotorAnalisisMatricial2D.resolver(input)).toThrow(/mezclar/);
    });

    it("case 2: lanza error si la estructura es un mecanismo (apoyos insuficientes)", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: false, restrMz: false },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "reticulado", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: 0 },
        ],
        cargasNodales: [{ nodoId: 2, Fy: -10 }],
        cargasDistribuidas: [],
      };
      expect(() => MotorAnalisisMatricial2D.resolver(input)).toThrow();
    });

    it("case 3: lanza error si un elemento referencia un nodo inexistente", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: 3, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 99, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [],
        cargasDistribuidas: [],
      };
      expect(() => MotorAnalisisMatricial2D.resolver(input)).toThrow(/nodo inexistente/);
    });

    it("case 4: la verificación de equilibrio global no dispara advertencia en un modelo correcto", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
          { id: 2, x: 5, y: 0, restrFx: false, restrFy: false, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa: E_MPA, A_cm2: A_CM2, I_cm4: I_CM4 },
        ],
        cargasNodales: [{ nodoId: 2, Fx: 15, Fy: -8, Mz: 3 }],
        cargasDistribuidas: [],
      };
      const r = MotorAnalisisMatricial2D.resolver(input);
      expect(r.advertencias.some((a) => a.includes("equilibrio"))).toBe(false);
    });
  });
});
