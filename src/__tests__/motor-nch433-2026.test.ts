/**
 * Tests unitarios — Motor NCh433 (Diseño Sísmico Chile)
 * Referencia: NCh433.Of1996 Mod.2009 (DS61/2011, texto refundido)
 *
 * Verifica:
 *   - Clasificación de suelo por Vs30 (Tabla 4.2) y sus parámetros S/T0/T'/n/p
 *     (Tabla 6.3)
 *   - Mapeo zona sísmica -> aceleración efectiva Ao (Tabla 6.2)
 *   - Coeficiente sísmico C acotado entre Cmín (Art. 6.2.3.1.1) y Cmáx
 *     (Tabla 6.4, Art. 6.2.3.1.2), incluida la interpolación lineal de
 *     Cmáx para valores de R fuera de los nodos tabulados
 *   - Cortante basal V = C·I·P y su consistencia interna con la fórmula
 *   - Límite de desplazamiento relativo (drift) — Art. 5.9
 *   - Casos límite de Vs30 en los bordes exactos entre clases de suelo
 *
 * IMPORTANTE: los valores esperados de C/V en los casos "realistas" fueron
 * derivados a mano replicando la Ec.(6-2) y Tabla 6.4 tal como están
 * implementadas en el motor (no se asume ningún valor de la norma que el
 * motor no calcule explícitamente).
 */

import { describe, it, expect } from "vitest";
import { MotorNCh433_2026, type InputNCh433 } from "../lib/engines/motor-nch433-2026";

// ── Fixture base: edificio de hormigón armado con muros, 5 pisos ────────────
const EDIFICIO_MUROS_5_PISOS: InputNCh433 = {
  vs30_ms: 400, // Suelo C (350 <= 400 < 500)
  zona: "Z2",
  sistema: "hormigon_muros",
  pisos: 5,
  peso_W_kN: 3500,
  importancia_I: 1.0,
};

describe("MotorNCh433_2026 — Clasificación de suelo (Tabla 4.2 / Tabla 6.3)", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // Los rangos de Vs30 son: A >=900, B [500,900), C [350,500), D [180,350),
  // E <180. El motor recorre la tabla ordenada de mayor a menor "min" y toma
  // la primera clase cuyo umbral el Vs30 satisface.
  // ──────────────────────────────────────────────────────────────────────────
  it("Vs30=900 m/s -> Clase A (Tabla 4.2, roca/suelo cementado)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 900,
    });
    expect(res.claseSuelo).toBe("A");
    expect(res.factor_S).toBe(0.9);
    expect(res.T0_s).toBe(0.15);
    expect(res.Tprima_s).toBe(0.2);
    expect(res.factor_n).toBe(1.0);
    expect(res.factor_p).toBe(2.0);
  });

  it("Vs30=899 m/s (justo bajo el umbral de A) -> Clase B", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 899,
    });
    expect(res.claseSuelo).toBe("B");
    expect(res.factor_S).toBe(1.0);
    expect(res.T0_s).toBe(0.3);
    expect(res.Tprima_s).toBe(0.35);
    expect(res.factor_n).toBeCloseTo(1.33, 5);
    expect(res.factor_p).toBe(1.5);
  });

  it("Vs30=500 m/s (umbral inferior de B) -> Clase B", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 500,
    });
    expect(res.claseSuelo).toBe("B");
  });

  it("Vs30=499 m/s (justo bajo el umbral de B) -> Clase C", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 499,
    });
    expect(res.claseSuelo).toBe("C");
    expect(res.factor_S).toBe(1.05);
    expect(res.T0_s).toBe(0.4);
    expect(res.Tprima_s).toBe(0.45);
    expect(res.factor_n).toBeCloseTo(1.4, 5);
    expect(res.factor_p).toBeCloseTo(1.6, 5);
  });

  it("Vs30=350 m/s (umbral inferior de C) -> Clase C", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 350,
    });
    expect(res.claseSuelo).toBe("C");
  });

  it("Vs30=349 m/s (justo bajo el umbral de C) -> Clase D", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 349,
    });
    expect(res.claseSuelo).toBe("D");
    expect(res.factor_S).toBe(1.2);
    expect(res.T0_s).toBe(0.75);
    expect(res.Tprima_s).toBe(0.85);
    expect(res.factor_n).toBeCloseTo(1.8, 5);
    expect(res.factor_p).toBe(1.0);
  });

  it("Vs30=180 m/s (umbral inferior de D) -> Clase D", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 180,
    });
    expect(res.claseSuelo).toBe("D");
  });

  it("Vs30=179 m/s (justo bajo el umbral de D) -> Clase E", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 179,
    });
    expect(res.claseSuelo).toBe("E");
    expect(res.factor_S).toBe(1.3);
    expect(res.T0_s).toBe(1.2);
    expect(res.Tprima_s).toBe(1.35);
    expect(res.factor_n).toBeCloseTo(1.8, 5);
    expect(res.factor_p).toBe(1.0);
    // Vs30 < 180: el motor emite advertencia de posible Suelo F (Art. 4.2.3.6)
    expect(
      res.advertencias.some((a) => a.includes("Suelo Tipo F")),
    ).toBe(true);
  });

  it("Vs30=0 m/s (piso de la tabla) -> Clase E, sin lanzar excepción", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 0,
    });
    expect(res.claseSuelo).toBe("E");
  });

  it("Vs30 negativo (dato inválido) -> no revienta, cae en Clase E (fallback de la tabla)", () => {
    // Ningún umbral de CLASIFICACION_SUELO es satisfecho por un Vs30 negativo
    // (el mínimo es 0), por lo que el motor usa el último elemento (E) como
    // fallback explícito. Se documenta este comportamiento, no se opina sobre
    // si es lo deseable para datos inválidos.
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: -50,
    });
    expect(res.claseSuelo).toBe("E");
  });
});

describe("MotorNCh433_2026 — Aceleración efectiva por zona (Tabla 6.2)", () => {
  it("Zona Z1 -> Ao = 0.20g", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      zona: "Z1",
    });
    expect(res.aceleracion_ag).toBe(0.2);
  });

  it("Zona Z2 -> Ao = 0.30g", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      zona: "Z2",
    });
    expect(res.aceleracion_ag).toBe(0.3);
  });

  it("Zona Z3 -> Ao = 0.40g", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      zona: "Z3",
    });
    expect(res.aceleracion_ag).toBe(0.4);
  });

  it("Z3 > Z2 > Z1 en aceleración efectiva (orden de severidad sísmica)", () => {
    const z1 = MotorNCh433_2026.calcular({ ...EDIFICIO_MUROS_5_PISOS, zona: "Z1" });
    const z2 = MotorNCh433_2026.calcular({ ...EDIFICIO_MUROS_5_PISOS, zona: "Z2" });
    const z3 = MotorNCh433_2026.calcular({ ...EDIFICIO_MUROS_5_PISOS, zona: "Z3" });
    expect(z3.aceleracion_ag).toBeGreaterThan(z2.aceleracion_ag);
    expect(z2.aceleracion_ag).toBeGreaterThan(z1.aceleracion_ag);
  });
});

describe("MotorNCh433_2026 — Coeficiente sísmico C acotado [Cmín, Cmáx] (Art. 6.2.3.1, Tabla 6.4)", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // Caso "formula": Z2 (Ao=0.30g), suelo C (S=1.05, T'=0.45, n=1.4),
  // hormigon_porticos (R=5.0), T*=0.1×8=0.8s.
  //   C = 2,75·Ao·S/R · (T'/T*)^n = 2,75·0,3·1,05/5 · (0,45/0,8)^1,4
  //     = 0,17325 · 0,4468 ≈ 0,077419
  //   Cmín = Ao·S/6 = 0,3·1,05/6 = 0,0525
  //   Cmáx = coef(R=5.0)·S·Ao — R=5.0 interpola entre nodos R=4 (0,55) y
  //     R=5.5 (0,4) de la Tabla 6.4: t=(5-4)/1,5=0,6667 -> coef=0,45
  //     Cmáx = 0,45·1,05·0,3 = 0,14175
  //   Cmín (0,0525) < C (0,077419) < Cmáx (0,14175) -> gobierna la fórmula
  // ──────────────────────────────────────────────────────────────────────────
  it("C queda gobernado por la fórmula Ec.(6-2) cuando Cmín < C < Cmáx", () => {
    const res = MotorNCh433_2026.calcular({
      vs30_ms: 400, // Clase C
      zona: "Z2",
      sistema: "hormigon_porticos",
      pisos: 8,
      peso_W_kN: 2000,
      importancia_I: 1.0,
    });
    expect(res.claseSuelo).toBe("C");
    expect(res.factor_R).toBe(5.0);
    expect(res.Cs_min).toBeCloseTo(0.0525, 6);
    expect(res.Cs_max).toBeCloseTo(0.14175, 5);
    expect(res.Cs_formula).toBeCloseTo(0.077419, 5);
    expect(res.gobernadoPor).toBe("formula");
    expect(res.Cs_usado).toBeCloseTo(res.Cs_formula, 8);
    // Debe quedar estrictamente dentro de las cotas
    expect(res.Cs_usado).toBeGreaterThan(res.Cs_min);
    expect(res.Cs_usado).toBeLessThan(res.Cs_max);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Caso "mínimo": edificio muy alto y flexible (50 pisos, T*=5s) sobre
  // suelo B en zona 1, sistema de acero (R=6.0) => la fórmula da un C
  // muy pequeño (estructura flexible castiga fuerte con (T'/T*)^n) y el
  // motor debe forzar Cmín = Ao·S/6g (Art. 6.2.3.1.1).
  //   Cmín = 0,2·1,0/6 = 0,033333
  //   Cmáx = coef(R=6)·S·Ao = 0,35·1,0·0,2 = 0,07
  //   C_formula ≈ 0,002668 << Cmín -> gobierna el mínimo
  // ──────────────────────────────────────────────────────────────────────────
  it("C queda gobernado por Cmín = Ao·S/6g cuando la fórmula da un valor menor (Art. 6.2.3.1.1)", () => {
    const res = MotorNCh433_2026.calcular({
      vs30_ms: 600, // Clase B
      zona: "Z1",
      sistema: "acero",
      pisos: 50,
      peso_W_kN: 5000,
      importancia_I: 1.0,
    });
    expect(res.claseSuelo).toBe("B");
    expect(res.Cs_formula).toBeLessThan(res.Cs_min);
    expect(res.gobernadoPor).toBe("minimo");
    expect(res.Cs_min).toBeCloseTo(0.033333, 5);
    expect(res.Cs_usado).toBeCloseTo(res.Cs_min, 8);
    expect(
      res.advertencias.some((a) => a.includes("Cmín")),
    ).toBe(true);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Caso "máximo": edificio corto y rígido en zona sísmica alta.
  // ──────────────────────────────────────────────────────────────────────────
  it("C queda gobernado por Cmáx (Tabla 6.4) cuando la fórmula excede el máximo", () => {
    const res = MotorNCh433_2026.calcular(EDIFICIO_MUROS_5_PISOS);
    expect(res.Cs_formula).toBeGreaterThan(res.Cs_max);
    expect(res.gobernadoPor).toBe("maximo");
    expect(res.Cs_usado).toBeCloseTo(res.Cs_max, 8);
    expect(res.Cs_usado).toBeCloseTo(0.17325, 5);
  });

  it("Cmín siempre es menor que Cmáx para cualquier sistema estructural (consistencia Tabla 6.4)", () => {
    const sistemas: InputNCh433["sistema"][] = [
      "albanileria",
      "hormigon_porticos",
      "hormigon_muros",
      "acero",
      "madera_ligero",
      "madera_clt",
    ];
    for (const sistema of sistemas) {
      const res = MotorNCh433_2026.calcular({
        ...EDIFICIO_MUROS_5_PISOS,
        sistema,
      });
      expect(res.Cs_min).toBeLessThan(res.Cs_max);
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Interpolación de Cmáx entre nodos de la Tabla 6.4 (2,3,4,5.5,6,7):
  //   albanileria: R=2.5 -> entre R=2 (0,9) y R=3 (0,6), t=0,5 -> coef=0,75
  //   madera_ligero: R=6.5 -> entre R=6 (0,35) y R=7 (0,35) -> coef=0,35
  // ──────────────────────────────────────────────────────────────────────────
  it("Cmáx interpola linealmente para R fuera de los nodos tabulados (albañilería R=2.5)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      sistema: "albanileria",
    });
    expect(res.factor_R).toBe(2.5);
    // coef(2.5) = 0.75 -> Cs_max = 0.75 * S * Ao
    const cmaxEsperado = 0.75 * res.factor_S * res.aceleracion_ag;
    expect(res.Cs_max).toBeCloseTo(cmaxEsperado, 8);
  });

  it("Cmáx interpola linealmente para R fuera de los nodos tabulados (madera_ligero R=6.5)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      sistema: "madera_ligero",
    });
    expect(res.factor_R).toBe(6.5);
    // coef(6.5) = 0.35 (ambos nodos vecinos valen 0.35)
    const cmaxEsperado = 0.35 * res.factor_S * res.aceleracion_ag;
    expect(res.Cs_max).toBeCloseTo(cmaxEsperado, 8);
  });
});

describe("MotorNCh433_2026 — Caso realista: edificio de 5 pisos, muros de hormigón armado", () => {
  it("cortante basal V es positivo, de magnitud razonable y consistente con V = C·I·P", () => {
    const res = MotorNCh433_2026.calcular(EDIFICIO_MUROS_5_PISOS);

    // Sanidad general
    expect(res.claseSuelo).toBe("C");
    expect(res.factor_R).toBe(4.0);
    expect(res.periodo_T_s).toBeCloseTo(0.5, 5); // T*=0,1×5 pisos

    // V debe ser positivo y de orden de magnitud plausible: entre 1% y 100%
    // del peso sísmico total (cualquier C fuera de ese rango sería absurdo
    // para un edificio real).
    expect(res.cortante_base_V_kN).toBeGreaterThan(0);
    expect(res.cortante_base_V_kN).toBeGreaterThan(
      0.01 * EDIFICIO_MUROS_5_PISOS.peso_W_kN,
    );
    expect(res.cortante_base_V_kN).toBeLessThan(EDIFICIO_MUROS_5_PISOS.peso_W_kN);

    // Consistencia interna exacta con la fórmula V = Cs_usado · I · Peso
    expect(res.cortante_base_V_kN).toBeCloseTo(
      res.Cs_usado * res.factor_I * EDIFICIO_MUROS_5_PISOS.peso_W_kN,
      8,
    );
    expect(res.cortante_base_V_kN).toBeCloseTo(606.375, 2);
  });

  it("el factor de importancia por defecto es I=1.0 (Categoría II, Tabla 6.1) cuando no se entrega", () => {
    const { importancia_I, ...sinImportancia } = EDIFICIO_MUROS_5_PISOS;
    const res = MotorNCh433_2026.calcular(sinImportancia);
    expect(res.factor_I).toBe(1.0);
  });

  it("advierte que el período T* fue estimado (0,1×N) cuando no se entrega período modal", () => {
    const res = MotorNCh433_2026.calcular(EDIFICIO_MUROS_5_PISOS);
    expect(
      res.advertencias.some((a) => a.includes("Período T* estimado")),
    ).toBe(true);
  });

  it("no advierte sobre el período estimado cuando se entrega un período modal explícito", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      periodo_T_s: 0.42,
    });
    expect(res.periodo_T_s).toBe(0.42);
    expect(
      res.advertencias.some((a) => a.includes("Período T* estimado")),
    ).toBe(false);
  });

  it("advierte sobre categoría de ocupación cuando Zona Z3 usa I=1.0 (Tabla 6.1)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      zona: "Z3",
      importancia_I: 1.0,
    });
    expect(
      res.advertencias.some((a) => a.includes("Categorías III/IV")),
    ).toBe(true);
  });
});

describe("MotorNCh433_2026 — Límite de desplazamiento relativo / drift (Art. 5.9)", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // El código fuente fija drift_limite = 0,002 para TODOS los sistemas
  // estructurales por igual (ver comentario en motor-nch433-2026.ts línea
  // ~257-260): la norma vigente no define un límite distinto de 0,0025 para
  // R>=6 como asumía una versión previa de este motor. Este test documenta
  // el comportamiento actual (constante), no una variación por sistema.
  // ──────────────────────────────────────────────────────────────────────────
  it("el límite de drift es 0.002 para todos los sistemas estructurales (valor único vigente)", () => {
    const sistemas: InputNCh433["sistema"][] = [
      "albanileria",
      "hormigon_porticos",
      "hormigon_muros",
      "acero",
      "madera_ligero",
      "madera_clt",
    ];
    for (const sistema of sistemas) {
      const res = MotorNCh433_2026.calcular({
        ...EDIFICIO_MUROS_5_PISOS,
        sistema,
      });
      expect(res.drift_limite).toBe(0.002);
    }
  });
});

describe("MotorNCh433_2026 — Advertencias adicionales de diagnóstico", () => {
  it("advierte sobre suelo Tipo E (posible amplificación/asentamientos)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      vs30_ms: 150, // Clase E
    });
    expect(res.claseSuelo).toBe("E");
    expect(
      res.advertencias.some((a) => a.includes("Suelo Tipo E")),
    ).toBe(true);
  });

  it("advierte sobre albañilería de más de 20 pisos (procedimientos especiales Art. 7)", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      sistema: "albanileria",
      pisos: 25,
    });
    expect(
      res.advertencias.some((a) => a.includes("Albañilería sobre 20 pisos")),
    ).toBe(true);
  });

  it("no advierte sobre albañilería en altura para un edificio de albañilería de pocos pisos", () => {
    const res = MotorNCh433_2026.calcular({
      ...EDIFICIO_MUROS_5_PISOS,
      sistema: "albanileria",
      pisos: 3,
    });
    expect(
      res.advertencias.some((a) => a.includes("Albañilería sobre 20 pisos")),
    ).toBe(false);
  });
});

describe("MotorNCh433_2026 — Factor R por sistema estructural (Tabla 5.1/5.2)", () => {
  it("cada sistema estructural mapea al R normativo esperado", () => {
    const casos: Array<[InputNCh433["sistema"], number]> = [
      ["albanileria", 2.5],
      ["hormigon_porticos", 5.0],
      ["hormigon_muros", 4.0],
      ["acero", 6.0],
      ["madera_ligero", 6.5],
      ["madera_clt", 6.0],
    ];
    for (const [sistema, rEsperado] of casos) {
      const res = MotorNCh433_2026.calcular({
        ...EDIFICIO_MUROS_5_PISOS,
        sistema,
      });
      expect(res.factor_R).toBe(rEsperado);
    }
  });
});
