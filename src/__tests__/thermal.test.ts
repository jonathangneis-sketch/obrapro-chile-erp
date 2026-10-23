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
import { auditThermalNetwork } from "../lib/domain/thermal/validators";

// ── Fixture: muro con U bajo el límite local de referencia ──────────────────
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
  it("la auditoría DDD deja las exigencias térmicas vigentes en estado verificar", () => {
    const result = auditThermalNetwork([], "D", false, "Santiago");
    expect(result.isValid).toBe(false);
    expect(result.estadoNormativo).toBe("verificar");
    expect(result.warnings.join(" ")).toContain("VERIFICAR_OGUC_4_1_10");
  });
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
  // TEST 2: cálculo térmico y comparación local no certifican la norma vigente
  // ────────────────────────────────────────────────────────────────────────────
  it("muro bajo el límite de referencia conserva resultado no verificado (OGUC 4.1.10)", () => {
    const result = ThermalEngine.auditProject([MURO_BIEN_AISLADO], "H");
    expect(result.complexResults[0].cumpleReferencia).toBe(true);
    expect(result.complexResults[0].isValid).toBe(false);
    expect(result.estadoNormativo).toBe("verificar");
    expect(result.isValid).toBe(false);
    expect(result.globalWarnings.join(" ")).toContain("VERIFICAR_OGUC_4_1_10");
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 3: Techo sin aislación falla en Zona H (U_max_techo = 0.25)
  // U techo sin aislación ≈ 1/(0.10 + 0.025/0.90 + 0.04) = 1/0.168 ≈ 5.95 W/m²K >> 0.25
  // ────────────────────────────────────────────────────────────────────────────
  it("techo sin aislación supera el límite local de referencia (OGUC 4.1.10)", () => {
    const result = ThermalEngine.auditProject([TECHO_MAL_AISLADO], "H");
    expect(result.complexResults[0].isValid).toBe(false);
    expect(result.complexResults[0].cumpleReferencia).toBe(false);
    expect(result.complexResults[0].uValue).toBeGreaterThan(
      ZONAS_CLIMATICAS_OGUC.H.techo,
    );
    expect(result.globalWarnings.length).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 4: Zona A más permisiva que Zona H (norte árido vs. austral)
  // U_techo_A = 0.84 > U_techo_H = 0.25
  // ────────────────────────────────────────────────────────────────────────────
  it("valores locales de referencia difieren entre zonas A y H (OGUC 4.1.10)", () => {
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
  it("conserva límites térmicos locales como referencias sin cotejo vigente", () => {
    expect(ZONAS_CLIMATICAS_OGUC.A.techo).toBe(0.84);
    expect(ZONAS_CLIMATICAS_OGUC.A.muro).toBe(2.1);
    expect(ZONAS_CLIMATICAS_OGUC.H.techo).toBe(0.25);
    expect(ZONAS_CLIMATICAS_OGUC.H.muro).toBe(0.3);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 7: Iquique (ZT1 -> A) vs Punta Arenas (ZT7 -> G)
  // ────────────────────────────────────────────────────────────────────────────
  it("las referencias térmicas locales difieren entre zonas cálidas y australes", () => {
    // En Chile, Iquique corresponde a Zona A (clima cálido) y Punta Arenas a Zona G (clima frío/austral)
    const uMaxIquique = ZONAS_CLIMATICAS_OGUC.A.techo;
    const uMaxPuntaArenas = ZONAS_CLIMATICAS_OGUC.G.techo;

    // Iquique (A) tiene exigencias térmicas menores, por ende un límite U máximo más alto
    expect(uMaxIquique).toBeGreaterThan(uMaxPuntaArenas);
    expect(uMaxIquique).toBe(0.84); // Referencia local; requiere cotejo oficial
    expect(uMaxPuntaArenas).toBe(0.28); // Referencia local; requiere cotejo oficial
  });
});
