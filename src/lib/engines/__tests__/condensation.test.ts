/**
 * Tests del motor de condensación.
 *
 * Cubre la verificación SUPERFICIAL (fRsi, ISO 13788) incorporada el
 * 07-ago-2026 para la Reglamentación Térmica vigente desde el 28-nov-2025
 * (art. 4.1.10 OGUC), que exige verificar condensación superficial e
 * intersticial en muros perimetrales, techumbre y piso ventilado.
 *
 * Los valores esperados se derivan a mano de las fórmulas normativas, no de
 * la salida del propio código — si el motor cambia de criterio, estos tests
 * deben fallar.
 */

import { describe, it, expect } from "vitest";
import {
  pvSaturacion,
  temperaturaRocio,
  calcularCondensacionSuperficial,
  calcularCondensacion,
  HR_SUPERFICIAL_CRITICA,
  RSI_DEFAULT,
  type MaterialLayerC,
} from "../condensation";

describe("pvSaturacion / temperaturaRocio (Magnus)", () => {
  it("da ~2339 Pa a 20 °C (valor de referencia ASHRAE)", () => {
    expect(pvSaturacion(20)).toBeCloseTo(2339, -1);
  });

  it("da ~611 Pa a 0 °C", () => {
    expect(pvSaturacion(0)).toBeCloseTo(610.5, 0);
  });

  it("temperaturaRocio es la inversa exacta de pvSaturacion", () => {
    for (const t of [-5, 0, 7.5, 15, 20, 30]) {
      expect(temperaturaRocio(pvSaturacion(t))).toBeCloseTo(t, 4);
    }
  });

  it("el rocío de aire a 20 °C y 65 % HR es ~13.2 °C", () => {
    expect(temperaturaRocio(0.65 * pvSaturacion(20))).toBeCloseTo(13.2, 1);
  });
});

describe("calcularCondensacionSuperficial — fRsi (ISO 13788)", () => {
  it("fRsi del paño plano es 1 − U·Rsi", () => {
    const u = 1.5;
    const r = calcularCondensacionSuperficial(u, "muro", 20, 5, 0.65);
    expect(r.fRsi).toBeCloseTo(1 - u * RSI_DEFAULT.muro, 6);
  });

  it("un muro muy aislado (U=0.4) cumple con holgura", () => {
    const r = calcularCondensacionSuperficial(0.4, "muro", 20, 5, 0.65);
    expect(r.cumple).toBe(true);
    expect(r.margen).toBeGreaterThan(0);
    // Superficie claramente por encima del rocío interior.
    expect(r.tSuperficial).toBeGreaterThan(r.tRocio);
  });

  it("un muro sin aislación (U=3.0) NO cumple y su superficie baja del mínimo", () => {
    const r = calcularCondensacionSuperficial(3.0, "muro", 20, 5, 0.65);
    expect(r.cumple).toBe(false);
    expect(r.margen).toBeLessThan(0);
    expect(r.tSuperficial).toBeLessThan(r.tSuperficialMin);
  });

  it("más humedad interior exige un fRsi mayor (mismo elemento puede pasar a no cumplir)", () => {
    const seco = calcularCondensacionSuperficial(1.8, "muro", 20, 5, 0.5);
    const humedo = calcularCondensacionSuperficial(1.8, "muro", 20, 5, 0.8);
    expect(humedo.fRsiMin).toBeGreaterThan(seco.fRsiMin);
    // El fRsi del elemento no depende de la humedad, solo el exigido.
    expect(humedo.fRsi).toBeCloseTo(seco.fRsi, 6);
  });

  it("el criterio es 80 % de HR superficial, no 100 % (moho antes que goteo)", () => {
    expect(HR_SUPERFICIAL_CRITICA).toBe(0.8);
    const r = calcularCondensacionSuperficial(1.0, "muro", 20, 5, 0.65);
    // La temperatura superficial mínima exigida es mayor que el punto de
    // rocío: se corta antes de que llegue a condensar líquido.
    expect(r.tSuperficialMin).toBeGreaterThan(r.tRocio);
  });

  it("usa el Rsi correspondiente al tipo de elemento (NCh 853:2021)", () => {
    const u = 1.0;
    const muro = calcularCondensacionSuperficial(u, "muro", 20, 5, 0.65);
    const piso = calcularCondensacionSuperficial(u, "piso", 20, 5, 0.65);
    // Rsi piso (0.17) > Rsi muro (0.12) → mismo U da fRsi menor en piso.
    expect(piso.fRsi).toBeLessThan(muro.fRsi);
  });

  it("sin salto térmico (Ti = Te) no reporta incumplimiento", () => {
    const r = calcularCondensacionSuperficial(2.0, "muro", 20, 20, 0.65);
    expect(r.cumple).toBe(true);
  });
});

describe("calcularCondensacion — intersticial (Glaser)", () => {
  const muroAislado: MaterialLayerC[] = [
    { id: "1", nombre: "Volcanita", espesorM: 0.015, lambda: 0.24, mu: 8 },
    { id: "2", nombre: "Lana de Vidrio", espesorM: 0.1, lambda: 0.04, mu: 1 },
    { id: "3", nombre: "Ladrillo", espesorM: 0.14, lambda: 0.7, mu: 10 },
  ];

  it("calcula U coherente con las capas entregadas", () => {
    const r = calcularCondensacion(muroAislado, "muro", 20, 5);
    expect(r.uValue).toBeGreaterThan(0);
    expect(r.uValue).toBeLessThan(1);
    expect(r.rtTotal).toBeGreaterThan(0);
  });

  it("devuelve resultado vacío y sin riesgo si no hay capas", () => {
    const r = calcularCondensacion([], "muro", 20, 5);
    expect(r.layerResults).toHaveLength(0);
    expect(r.hasCondensationRisk).toBe(false);
  });

  it("produce un punto de gráfico por capa evaluada", () => {
    const r = calcularCondensacion(muroAislado, "muro", 20, 5);
    expect(r.chartData.length).toBeGreaterThan(0);
    expect(r.layerResults).toHaveLength(muroAislado.length);
  });
});
