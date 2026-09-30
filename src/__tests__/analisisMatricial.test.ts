import { describe, it, expect } from "vitest";
import {
  MotorAnalisisMatricial2D,
  type InputAnalisisMatricial,
} from "@/lib/engines/analisisMatricial";

/**
 * Verificación numérica del motor de Análisis Matricial 2D contra las 4
 * soluciones de forma cerrada mencionadas en la cabecera del propio archivo
 * `analisisMatricial.ts`. Este archivo NO existía antes (la cabecera lo
 * referenciaba pero el motor tenía cero cobertura de tests).
 *
 * Unidades: E en MPa, A en cm², I en cm⁴ (entrada); internamente el motor
 * trabaja en kN, m, kPa. EI/EA se recalculan aquí de forma independiente
 * (mismo criterio de conversión que usa el motor) para comparar contra las
 * fórmulas de viga de Euler-Bernoulli / método de los nudos.
 */

// Sección de acero genérica, común a los 3 casos de viga/pórtico.
const E_MPa = 200000; // Acero A992 ≈ 200 GPa
const I_cm4 = 8000; // cm⁴
const A_cm2 = 50; // cm²

// EI en kN·m² — misma conversión que usa el motor internamente:
// E_MPa * 1000 = kPa ; I_cm4 / 1e8 = m⁴
const EI = E_MPa * 1000 * (I_cm4 / 1e8);

describe("MotorAnalisisMatricial2D — verificación contra 4 soluciones de forma cerrada", () => {
  it("caso 1: voladizo con carga puntual en la punta — δ=PL³/3EI, M_empotramiento=PL", () => {
    const L = 4; // m
    const P = 10; // kN, hacia abajo en la punta

    const input: InputAnalisisMatricial = {
      nodos: [
        { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true }, // empotramiento
        { id: 2, x: L, y: 0, restrFx: false, restrFy: false, restrMz: false }, // punta libre
      ],
      elementos: [{ id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa, A_cm2, I_cm4 }],
      cargasNodales: [{ nodoId: 2, Fy: -P }],
      cargasDistribuidas: [],
    };

    const res = MotorAnalisisMatricial2D.resolver(input);

    const deflEsperadaMm = ((P * L ** 3) / (3 * EI)) * 1000;
    const momEmpotramientoEsperado = P * L;

    const nodoPunta = res.nodos.find((n) => n.nodoId === 2)!;
    const nodoEmpotr = res.nodos.find((n) => n.nodoId === 1)!;

    expect(res.advertencias).toEqual([]);
    expect(Math.abs(nodoPunta.dy_mm)).toBeCloseTo(deflEsperadaMm, 1);
    expect(Math.abs(nodoEmpotr.Mz_kNm!)).toBeCloseTo(momEmpotramientoEsperado, 2);
    expect(Math.abs(nodoEmpotr.Ry_kN!)).toBeCloseTo(P, 2);
  });

  it("caso 2: voladizo con carga distribuida uniforme — δ=wL⁴/8EI, M_empotramiento=wL²/2", () => {
    const L = 4; // m
    const w = 5; // kN/m, hacia abajo

    const input: InputAnalisisMatricial = {
      nodos: [
        { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: true },
        { id: 2, x: L, y: 0, restrFx: false, restrFy: false, restrMz: false },
      ],
      elementos: [{ id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa, A_cm2, I_cm4 }],
      cargasNodales: [],
      cargasDistribuidas: [{ elementoId: 1, wy: -w }],
    };

    const res = MotorAnalisisMatricial2D.resolver(input);

    const deflEsperadaMm = ((w * L ** 4) / (8 * EI)) * 1000;
    const momEmpotramientoEsperado = (w * L ** 2) / 2;

    const nodoPunta = res.nodos.find((n) => n.nodoId === 2)!;
    const nodoEmpotr = res.nodos.find((n) => n.nodoId === 1)!;

    expect(res.advertencias).toEqual([]);
    expect(Math.abs(nodoPunta.dy_mm)).toBeCloseTo(deflEsperadaMm, 1);
    expect(Math.abs(nodoEmpotr.Mz_kNm!)).toBeCloseTo(momEmpotramientoEsperado, 2);
    expect(Math.abs(nodoEmpotr.Ry_kN!)).toBeCloseTo(w * L, 2);
  });

  it("caso 3: viga simplemente apoyada con carga puntual al centro — δ=PL³/48EI, M_centro=PL/4", () => {
    const L = 4; // m, vano total
    const P = 20; // kN, hacia abajo al centro

    // Se modela con 2 elementos (nodo intermedio en el centro del vano, donde
    // se aplica la carga puntual) — un único elemento no podría recibir una
    // carga puntual a mitad de tramo, solo cargas nodales.
    const input: InputAnalisisMatricial = {
      nodos: [
        { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false }, // apoyo fijo (pin)
        { id: 2, x: L / 2, y: 0, restrFx: false, restrFy: false, restrMz: false }, // centro, carga
        { id: 3, x: L, y: 0, restrFx: false, restrFy: true, restrMz: false }, // apoyo móvil
      ],
      elementos: [
        { id: 1, nodoI: 1, nodoJ: 2, tipo: "portico", E_MPa, A_cm2, I_cm4 },
        { id: 2, nodoI: 2, nodoJ: 3, tipo: "portico", E_MPa, A_cm2, I_cm4 },
      ],
      cargasNodales: [{ nodoId: 2, Fy: -P }],
      cargasDistribuidas: [],
    };

    const res = MotorAnalisisMatricial2D.resolver(input);

    const deflEsperadaMm = ((P * L ** 3) / (48 * EI)) * 1000;
    const momCentroEsperado = (P * L) / 4;

    const nodoCentro = res.nodos.find((n) => n.nodoId === 2)!;
    const nodo1 = res.nodos.find((n) => n.nodoId === 1)!;
    const nodo3 = res.nodos.find((n) => n.nodoId === 3)!;
    const el1 = res.elementos.find((e) => e.elementoId === 1)!;

    expect(res.advertencias).toEqual([]);
    expect(Math.abs(nodoCentro.dy_mm)).toBeCloseTo(deflEsperadaMm, 1);
    // El momento máximo del tramo 1 ocurre en su extremo J (nodo central).
    expect(el1.MmaxAbs).toBeCloseTo(momCentroEsperado, 1);
    // Por simetría, cada apoyo toma la mitad de la carga.
    expect(Math.abs(nodo1.Ry_kN!)).toBeCloseTo(P / 2, 2);
    expect(Math.abs(nodo3.Ry_kN!)).toBeCloseTo(P / 2, 2);
  });

  it("caso 4: cercha de 2 barras con carga en el ápice — verificado por método de los nudos", () => {
    const P = 10; // kN, hacia abajo en el ápice

    // Triángulo isósceles: apoyos en (0,0) y (4,0), ápice en (2,2) => barras a 45°.
    const input: InputAnalisisMatricial = {
      nodos: [
        { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
        { id: 2, x: 4, y: 0, restrFx: true, restrFy: true, restrMz: false },
        { id: 3, x: 2, y: 2, restrFx: false, restrFy: false, restrMz: false },
      ],
      elementos: [
        { id: 1, nodoI: 1, nodoJ: 3, tipo: "reticulado", E_MPa, A_cm2, I_cm4: 1 },
        { id: 2, nodoI: 2, nodoJ: 3, tipo: "reticulado", E_MPa, A_cm2, I_cm4: 1 },
      ],
      cargasNodales: [{ nodoId: 3, Fy: -P }],
      cargasDistribuidas: [],
    };

    const res = MotorAnalisisMatricial2D.resolver(input);

    // Método de los nudos en el ápice (θ=45° respecto a la horizontal):
    // ΣFy=0 en el nudo 3 => N = -P / (2·sinθ)  (compresión, por simetría en ambas barras).
    const sinTheta = Math.SQRT1_2; // sin(45°)
    const NEsperado = -P / (2 * sinTheta);

    const el1 = res.elementos.find((e) => e.elementoId === 1)!;
    const el2 = res.elementos.find((e) => e.elementoId === 2)!;
    const nodo1 = res.nodos.find((n) => n.nodoId === 1)!;
    const nodo2 = res.nodos.find((n) => n.nodoId === 2)!;

    expect(res.advertencias).toEqual([]);
    expect(el1.N_i).toBeCloseTo(NEsperado, 2);
    expect(el2.N_i).toBeCloseTo(NEsperado, 2);

    // Reacciones verticales: P/2 en cada apoyo por simetría.
    expect(nodo1.Ry_kN!).toBeCloseTo(P / 2, 2);
    expect(nodo2.Ry_kN!).toBeCloseTo(P / 2, 2);
    // Reacciones horizontales: empuje de arco, iguales y opuestas, = P/(2·tanθ) = P/2 (θ=45°).
    expect(nodo1.Rx_kN! + nodo2.Rx_kN!).toBeCloseTo(0, 2);
    expect(Math.abs(nodo1.Rx_kN!)).toBeCloseTo(P / 2, 2);
  });

  describe("caso borde: elemento degenerado / nodos coincidentes", () => {
    it("lanza un error explícito de longitud nula en vez de producir NaN silencioso", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          // Nodo 2 coincide exactamente con el nodo 1 (ids distintos, misma posición).
          { id: 2, x: 0, y: 0, restrFx: false, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "reticulado", E_MPa, A_cm2, I_cm4: 1 },
        ],
        cargasNodales: [{ nodoId: 2, Fx: 10 }],
        cargasDistribuidas: [],
      };

      expect(() => MotorAnalisisMatricial2D.resolver(input)).toThrow(/longitud nula/);
    });

    it("nodos casi coincidentes (L < 1e-6 m) también disparan el mismo error de longitud nula", () => {
      const input: InputAnalisisMatricial = {
        nodos: [
          { id: 1, x: 0, y: 0, restrFx: true, restrFy: true, restrMz: false },
          { id: 2, x: 1e-9, y: 0, restrFx: false, restrFy: true, restrMz: false },
        ],
        elementos: [
          { id: 1, nodoI: 1, nodoJ: 2, tipo: "reticulado", E_MPa, A_cm2, I_cm4: 1 },
        ],
        cargasNodales: [{ nodoId: 2, Fx: 10 }],
        cargasDistribuidas: [],
      };

      expect(() => MotorAnalisisMatricial2D.resolver(input)).toThrow(/longitud nula/);
    });
  });
});
