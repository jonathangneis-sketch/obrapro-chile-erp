/**
 * Tests unitarios — Motor de Condensación Intersticial (NCh 1973 / NCh 853:2021)
 * Método de Glaser simplificado con Fórmula de Magnus.
 * Verifica:
 *   - Fórmula de Magnus: Psat(T) = 610.5 · exp(17.27·T / (237.3 + T))  [Pa]
 *   - Inversión de Magnus (punto de rocío) es consistente ida y vuelta
 *   - Muro bien aislado + barrera de vapor → sin riesgo de condensación
 *   - Muro con aislación mal ubicada y sin barrera de vapor → SÍ detecta condensación
 *   - U = 1/Rt = 1/(Rsi + ΣR_capas + Rse) (NCh 853) es consistente con calcularCondensacion
 */

import { describe, it, expect } from "vitest";
import {
  calcularCondensacion,
  pvSaturacion,
  temperaturaRocio,
  RSI_DEFAULT,
  RSE_DEFAULT,
  type MaterialLayerC,
} from "../lib/engines/condensation";

// ── Fixture: muro bien aislado CON barrera de vapor en el lado cálido ────────
// De interior a exterior: barrera de vapor (Sd = mu·e = 50000·0.001 = 50 m,
// >> los 20 m exigidos por el propio motor) + yeso + lana de vidrio + OSB +
// estuco exterior. La barrera, puesta del lado caliente, corta el paso de
// vapor antes de que el aire llegue a la zona fría de la aislación.
const MURO_BIEN_AISLADO_CON_BARRERA: MaterialLayerC[] = [
  {
    id: "L0",
    nombre: "Barrera de Vapor PE",
    espesorM: 0.001,
    lambda: 0.5,
    mu: 50000,
  },
  {
    id: "L1",
    nombre: "Volcanita / Yeso",
    espesorM: 0.013,
    lambda: 0.24,
    mu: 8,
  },
  { id: "L2", nombre: "Lana de Vidrio", espesorM: 0.1, lambda: 0.04, mu: 1 },
  {
    id: "L3",
    nombre: "OSB / Madera Tablero",
    espesorM: 0.011,
    lambda: 0.13,
    mu: 200,
  },
  { id: "L4", nombre: "Estuco Exterior", espesorM: 0.02, lambda: 1.0, mu: 25 },
];

// ── Fixture: muro con aislación mal ubicada y SIN barrera de vapor ───────────
// De interior a exterior: yeso (abierto al vapor) + lana de vidrio (toda la
// caída térmica ocurre aquí, mu=1 casi no frena el vapor) + hormigón armado
// exterior (mu=80, concentra casi toda la resistencia al vapor). El vapor
// interior llega casi sin atenuar hasta la interfaz lana/hormigón, que ya
// está fría — es el caso de manual de "aislación mal puesta" que el Glaser
// simplificado existe para detectar (NCh 1973:2014 Art. 6.2).
const MURO_MAL_AISLADO_SIN_BARRERA: MaterialLayerC[] = [
  {
    id: "L1",
    nombre: "Volcanita / Yeso",
    espesorM: 0.013,
    lambda: 0.24,
    mu: 8,
  },
  { id: "L2", nombre: "Lana de Vidrio", espesorM: 0.1, lambda: 0.04, mu: 1 },
  { id: "L3", nombre: "Hormigón Armado", espesorM: 0.15, lambda: 1.63, mu: 80 },
];

// ── Fixture: set de capas simple para el cross-check de U = 1/Rt ────────────
const MURO_CROSSCHECK_U: MaterialLayerC[] = [
  { id: "L1", nombre: "Hormigón Armado", espesorM: 0.15, lambda: 1.63, mu: 80 },
  {
    id: "L2",
    nombre: "EPS (Poliestireno exp.)",
    espesorM: 0.08,
    lambda: 0.04,
    mu: 60,
  },
  {
    id: "L3",
    nombre: "Volcanita / Yeso",
    espesorM: 0.013,
    lambda: 0.24,
    mu: 8,
  },
];

describe("Motor de Condensación — Fórmula de Magnus (NCh 1973 Art. 4.1.10)", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // Psat(20°C) = 610.5 · exp(17.27·20 / (237.3+20)) = 610.5 · exp(1.34240...)
  //            ≈ 2337.13 Pa
  // Valor físico tabulado de referencia a 20°C ≈ 2338–2339 Pa: la fórmula de
  // Magnus con los coeficientes usados por el motor reproduce el valor
  // estándar con error < 0.1 %.
  // ──────────────────────────────────────────────────────────────────────────
  it("pvSaturacion(20°C) reproduce el valor físico estándar de saturación (~2338 Pa)", () => {
    const pv = pvSaturacion(20);
    expect(pv).toBeCloseTo(2337.13, 1);
    expect(pv).toBeGreaterThan(2300);
    expect(pv).toBeLessThan(2350);
  });

  it("pvSaturacion(0°C) = 610.5 Pa (punto base de la fórmula de Magnus, exp(0)=1)", () => {
    expect(pvSaturacion(0)).toBeCloseTo(610.5, 6);
  });

  it("pvSaturacion es estrictamente creciente con la temperatura (física básica)", () => {
    const valores = [-20, -10, 0, 10, 20, 30, 40].map(pvSaturacion);
    for (let i = 1; i < valores.length; i++) {
      expect(valores[i]).toBeGreaterThan(valores[i - 1]);
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // temperaturaRocio es la inversa analítica exacta de pvSaturacion, así que
  // temperaturaRocio(pvSaturacion(T)) debe reproducir T con error de punto
  // flotante únicamente.
  // ──────────────────────────────────────────────────────────────────────────
  it.each([-20, -10, -5, 0, 10, 20, 30, 40])(
    "temperaturaRocio(pvSaturacion(T)) ≈ T para T=%d°C (round-trip, inversión de Magnus)",
    (t) => {
      const pv = pvSaturacion(t);
      const back = temperaturaRocio(pv);
      expect(back).toBeCloseTo(t, 6);
    },
  );

  it("temperaturaRocio(0) devuelve -60°C como protección contra log(0) / valores no físicos", () => {
    expect(temperaturaRocio(0)).toBe(-60);
    expect(temperaturaRocio(-100)).toBe(-60);
  });
});

describe("Motor de Condensación — calcularCondensacion() (Glaser simplificado, NCh 1973)", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // Muro bien aislado con barrera de vapor (Sd=50m) del lado caliente:
  // el vapor queda cortado antes de llegar a la zona fría de la lana de
  // vidrio → no debe marcarse riesgo de condensación en ninguna interfaz.
  // ──────────────────────────────────────────────────────────────────────────
  it("Muro bien aislado CON barrera de vapor → sin riesgo de condensación intersticial", () => {
    const result = calcularCondensacion(
      MURO_BIEN_AISLADO_CON_BARRERA,
      "muro",
      20,
      -5,
      0.65,
      0.8,
    );

    expect(result.hasCondensationRisk).toBe(false);
    expect(result.requiresVaporBarrier).toBe(false);
    expect(result.criticalLayerName).toBeNull();
    expect(result.warnings.length).toBe(0);
    for (const layer of result.layerResults) {
      expect(layer.hasCondensation).toBe(false);
      expect(layer.pvActual).toBeLessThanOrEqual(layer.pvSat);
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Muro con aislación puesta del lado interior y hormigón (alta resistencia
  // al vapor) sin barrera del lado exterior/frío: el vapor interior llega
  // casi intacto a la interfaz lana/hormigón, que ya está muy fría → debe
  // detectarse condensación ahí y exigirse barrera de vapor.
  // ──────────────────────────────────────────────────────────────────────────
  it("Muro con aislación mal ubicada y SIN barrera de vapor → condensación intersticial detectada", () => {
    const result = calcularCondensacion(
      MURO_MAL_AISLADO_SIN_BARRERA,
      "muro",
      20,
      -5,
      0.75,
      0.9,
    );

    expect(result.hasCondensationRisk).toBe(true);
    expect(result.requiresVaporBarrier).toBe(true);
    expect(result.criticalLayerName).toBe("Lana de Vidrio");

    const laLanaResult = result.layerResults.find(
      (l) => l.layerName === "Lana de Vidrio",
    );
    expect(laLanaResult).toBeDefined();
    expect(laLanaResult!.hasCondensation).toBe(true);
    expect(laLanaResult!.pvActual).toBeGreaterThan(laLanaResult!.pvSat);

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.includes("BARRERA DE VAPOR"))).toBe(
      true,
    );
    expect(
      result.warnings.some((w) =>
        w.includes('CONDENSACIÓN EN "Lana de Vidrio"'),
      ),
    ).toBe(true);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // U = 1/Rt = 1/(Rsi + ΣR_capas + Rse)  (NCh 853:2021)
  // Rt = 0.13 + (0.15/1.63) + (0.08/0.04) + (0.013/0.24) + 0.04
  //    = 0.13 + 0.09202... + 2.0 + 0.05417... + 0.04 ≈ 2.31619 m²K/W
  // U  = 1/2.31619 ≈ 0.43174 W/m²K
  // ──────────────────────────────────────────────────────────────────────────
  it("uValue devuelto por calcularCondensacion es consistente con U = 1/Rt (NCh 853)", () => {
    const result = calcularCondensacion(
      MURO_CROSSCHECK_U,
      "muro",
      20,
      -5,
      0.65,
      0.8,
    );

    const rtEsperado =
      RSI_DEFAULT.muro +
      MURO_CROSSCHECK_U.reduce((s, l) => s + l.espesorM / l.lambda, 0) +
      RSE_DEFAULT;

    expect(result.rtTotal).toBeCloseTo(rtEsperado, 6);
    expect(result.uValue).toBeCloseTo(1 / rtEsperado, 6);
    // Verificación cruzada explícita del enunciado: U == 1/ΣR para el mismo set de capas
    expect(result.uValue).toBeCloseTo(1 / result.rtTotal, 10);
    expect(result.rtTotal).toBeCloseTo(2.316191, 5);
    expect(result.uValue).toBeCloseTo(0.431743, 5);
  });

  it("rsi/rse por tipo de elemento son los de NCh 853:2021 Tabla 7", () => {
    expect(RSI_DEFAULT.muro).toBe(0.13);
    expect(RSI_DEFAULT.techo).toBe(0.1);
    expect(RSI_DEFAULT.piso).toBe(0.17);
    expect(RSE_DEFAULT).toBe(0.04);
  });

  it("Sin capas definidas → resultado neutro sin riesgo y con advertencia explícita", () => {
    const result = calcularCondensacion([], "muro");
    expect(result.hasCondensationRisk).toBe(false);
    expect(result.requiresVaporBarrier).toBe(false);
    expect(result.uValue).toBe(0);
    expect(result.rtTotal).toBe(0);
    expect(result.warnings).toContain("Sin capas definidas");
  });
});
