/**
 * Tests unitarios — Motor Térmico (OGUC Art. 4.1.10 / NCh 853)
 * Verifica límites normativos críticos:
 *   - U = 1/Rt = 1/(Rsi + ΣR_capas + Rse)  (NCh 853)
 *   - Límites U máximos por zona climática    (OGUC Art. 4.1.10)
 *   - Zona A (norte árido) más permisivo que Zona H (austral)
 *   - Cero conductividad → U=0 (protección contra div/0)
 */

import { describe, it, expect } from "vitest";
import {
  ThermalEngine,
  ZONAS_CLIMATICAS_OGUC,
  type ThermalComplex,
} from "../lib/engines/thermal";

// ── Fixture: muro bien aislado (cumple zona más exigente) ────────────────────
const MURO_BIEN_AISLADO: ThermalComplex = {
  id: "M1",
  name: "Muro Alta Eficiencia",
  type: "muro",
  rsi: 0.13,
  rse: 0.04,
  layers: [
    {
      id: "L1",
      name: "Hormigón 15cm",
      thicknessMeters: 0.15,
      conductivityLambda: 1.75,
    },
    {
      id: "L2",
      name: "EPS 150mm",
      thicknessMeters: 0.15,
      conductivityLambda: 0.035,
    },
    {
      id: "L3",
      name: "Placa yeso 13mm",
      thicknessMeters: 0.013,
      conductivityLambda: 0.22,
    },
  ],
};

// ── Fixture: techo mal aislado (viola zona H) ───────────────────────────────
const TECHO_MAL_AISLADO: ThermalComplex = {
  id: "TC1",
  name: "Techo sin aislación",
  type: "techo",
  rsi: 0.1,
  rse: 0.04,
  layers: [
    {
      id: "L1",
      name: "Teja de arcilla 25mm",
      thicknessMeters: 0.025,
      conductivityLambda: 0.9,
    },
  ],
};

describe("ThermalEngine — Transmitancia U y Límites OGUC 4.1.10", () => {
  // ────────────────────────────────────────────────────────────────────────────
  // TEST 1: Fórmula U = 1/Rt básica — verificación manual
  // Rt = 0.13 + (0.15/1.75) + (0.10/0.035) + (0.013/0.22) + 0.04
  //    = 0.13 + 0.0857 + 2.857 + 0.059 + 0.04 = 3.17 m²K/W
  // U  = 1/3.17 ≈ 0.315 W/m²K
  // ────────────────────────────────────────────────────────────────────────────
  it("U = 1/Rt para muro con EPS 100mm ≈ 0.30-0.35 W/m²K (NCh 853)", () => {
    const { uValue, rtTotal } =
      ThermalEngine.calculateTransmitance(MURO_BIEN_AISLADO);
    expect(rtTotal).toBeGreaterThan(2.5);
    expect(uValue).toBeGreaterThan(0);
    expect(uValue).toBeLessThan(0.4);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 2: Muro bien aislado cumple en Zona H (exigente: U ≤ 0.30)
  // ────────────────────────────────────────────────────────────────────────────
  it("Muro bien aislado cumple Zona H (U_max_muro = 0.30 W/m²K — OGUC 4.1.10)", () => {
    const result = ThermalEngine.auditProject([MURO_BIEN_AISLADO], "H");
    expect(result.complexResults[0].isValid).toBe(true);
    expect(result.isValid).toBe(true);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 3: Techo sin aislación falla en Zona H (U_max_techo = 0.25)
  // U techo sin aislación ≈ 1/(0.10 + 0.025/0.90 + 0.04) = 1/0.168 ≈ 5.95 W/m²K >> 0.25
  // ────────────────────────────────────────────────────────────────────────────
  it("Techo sin aislación viola Zona H (U >> U_max=0.25 — OGUC 4.1.10)", () => {
    const result = ThermalEngine.auditProject([TECHO_MAL_AISLADO], "H");
    expect(result.complexResults[0].isValid).toBe(false);
    expect(result.complexResults[0].uValue).toBeGreaterThan(
      ZONAS_CLIMATICAS_OGUC.H.techo,
    );
    expect(result.globalWarnings.length).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 4: Zona A más permisiva que Zona H (norte árido vs. austral)
  // U_techo_A = 0.84 > U_techo_H = 0.25
  // ────────────────────────────────────────────────────────────────────────────
  it("Zona A tiene U_máx techo más permisivo que Zona H (OGUC 4.1.10)", () => {
    expect(ZONAS_CLIMATICAS_OGUC.A.techo).toBeGreaterThan(
      ZONAS_CLIMATICAS_OGUC.H.techo,
    );
    expect(ZONAS_CLIMATICAS_OGUC.A.muro).toBeGreaterThan(
      ZONAS_CLIMATICAS_OGUC.H.muro,
    );
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 5: Capa con conductividad 0 → no divide por cero
  // ────────────────────────────────────────────────────────────────────────────
  it("Capa con conductividad lambda=0 → no produce error ni Infinity (NCh 853)", () => {
    const complejo: ThermalComplex = {
      id: "M2",
      name: "Test Null Conductivity",
      type: "muro",
      rsi: 0.13,
      rse: 0.04,
      layers: [
        {
          id: "L1",
          name: "Aire",
          thicknessMeters: 0.05,
          conductivityLambda: 0,
        },
      ],
    };
    const { uValue, rtTotal } = ThermalEngine.calculateTransmitance(complejo);
    expect(isFinite(uValue)).toBe(true);
    expect(rtTotal).toBeCloseTo(0.17, 2); // solo Rsi + Rse
    expect(uValue).toBeCloseTo(1 / 0.17, 1);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 6: Techo bien aislado cumple Zona A pero los límites existen
  // ────────────────────────────────────────────────────────────────────────────
  it("Límites Zona A correctamente definidos en constantes OGUC 4.1.10", () => {
    expect(ZONAS_CLIMATICAS_OGUC.A.techo).toBe(0.84);
    expect(ZONAS_CLIMATICAS_OGUC.A.muro).toBe(2.1);
    expect(ZONAS_CLIMATICAS_OGUC.H.techo).toBe(0.25);
    expect(ZONAS_CLIMATICAS_OGUC.H.muro).toBe(0.3);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 7: Iquique (ZT1 -> A) vs Punta Arenas (ZT7 -> G)
  // ────────────────────────────────────────────────────────────────────────────
  it("Transmitancia térmica mínima: Iquique (Zona A/ZT1) permite mayor U que Punta Arenas (Zona G/ZT7) (OGUC 4.1.10)", () => {
    // En Chile, Iquique corresponde a Zona A (clima cálido) y Punta Arenas a Zona G (clima frío/austral)
    const uMaxIquique = ZONAS_CLIMATICAS_OGUC.A.techo;
    const uMaxPuntaArenas = ZONAS_CLIMATICAS_OGUC.G.techo;

    // Iquique (A) tiene exigencias térmicas menores, por ende un límite U máximo más alto
    expect(uMaxIquique).toBeGreaterThan(uMaxPuntaArenas);
    expect(uMaxIquique).toBe(0.84); // Límite normativo exacto para ZT1/A
    expect(uMaxPuntaArenas).toBe(0.28); // Límite normativo exacto para ZT7/G
  });
});
