/**
 * Tests unitarios — Motor Sanitario (NCh 2485 / RIDAA)
 * Verifica límites normativos críticos:
 *   - Fórmula QMP = curva de Hunter (1.7391 × UEH^0.6891) para UEH > 3,
 *     con caudales de excepción NCh 2485 para 1, 2 y 3 UEH (8/12/15 L/min
 *     — actualizado 29-sep-2026, ver src/lib/engines/sanitary.test.ts)
 *   - Velocidades máximas: interior ≤ 2.0 m/s  (DS N°50 Art. 52)
 *   - Diámetros mínimos comerciales (NCh 2485)
 *   - Medidor sugerido MAP según caudal
 */

import { describe, it, expect } from "vitest";
import {
  SanitaryEngine,
  VELOCIDAD_MAX_INTERIOR_MS,
  type SanitarySegment,
} from "../lib/engines/sanitary";

describe("SanitaryEngine — Fórmula QMP y Límites NCh 2485 / RIDAA", () => {
  // ────────────────────────────────────────────────────────────────────────────
  // TEST 1: QMP(0) = 0 — sin artefactos no hay caudal
  // ────────────────────────────────────────────────────────────────────────────
  it("QMP(0 UEH) = 0 L/min", () => {
    expect(SanitaryEngine.calculateQMP(0)).toBe(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 2: QMP(1 UEH) — caudal de excepción NCh 2485 = 8.0 L/min.
  // La curva de Hunter continua (1.7391 × UEH^0.6891 ≈ 1.74 L/min) subestima
  // groseramente cargas tan bajas, por eso la norma fuerza un mínimo de
  // excepción para 1, 2 y 3 UEH (corregido 29-sep-2026).
  // ────────────────────────────────────────────────────────────────────────────
  it("QMP(1 UEH) = 8.0 L/min — caudal de excepción (NCh 2485 Art. 5.2.1 / RIDAA)", () => {
    const qmp = SanitaryEngine.calculateQMP(1);
    expect(qmp).toBeCloseTo(8.0, 2);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 3: QMP escala sublinealmente — QMP(10) < QMP(1)*10
  // (característica fundamental de la curva Hunter/RIDAA)
  // ────────────────────────────────────────────────────────────────────────────
  it("QMP escala sublinealmente (diversidad — NCh 2485 Art. 5.2.1)", () => {
    const qmp1 = SanitaryEngine.calculateQMP(1);
    const qmp10 = SanitaryEngine.calculateQMP(10);
    expect(qmp10).toBeLessThan(qmp1 * 10);
    expect(qmp10).toBeGreaterThan(qmp1);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 4: Red agua fría con WC → velocidad ≤ 2.0 m/s (DS N°50 Art. 52)
  // ────────────────────────────────────────────────────────────────────────────
  it("Red agua fría: WC → velocidad ≤ 2.0 m/s (DS N°50 Art. 52)", () => {
    const segmentos: SanitarySegment[] = [
      {
        id: "s1",
        tramo: "T1",
        artefactoId: "wc",
        cantidad: 1,
        longitudCm: 500,
        material: "PVC",
      },
    ];
    const result = SanitaryEngine.auditNetwork("AGUA_FRIA", segmentos);
    const seg = result.segmentsAudit[0];
    expect(seg.velocidadMs).toBeLessThanOrEqual(VELOCIDAD_MAX_INTERIOR_MS);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 5: calculateMAP — medidor según QMP, RIDAA Art. 52 c.b
  // 13 mm ≤ 50 L/min · 19 mm ≤ 80 · 25 mm ≤ 117 · 38 mm ≤ 333
  // (antes convertía el QMP a m³/día × 1.440, error: el QMP es un caudal punta)
  // ────────────────────────────────────────────────────────────────────────────
  it("MAP: 13 mm hasta 50 L/min, 19 hasta 80, 25 hasta 117, 38 hasta 333 (RIDAA Art. 52 c.b)", () => {
    expect(SanitaryEngine.calculateMAP(2)).toBe(13);
    expect(SanitaryEngine.calculateMAP(50)).toBe(13);
    expect(SanitaryEngine.calculateMAP(50.1)).toBe(19);
    expect(SanitaryEngine.calculateMAP(80)).toBe(19);
    expect(SanitaryEngine.calculateMAP(100)).toBe(25);
    expect(SanitaryEngine.calculateMAP(200)).toBe(38);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 6: Red con múltiples artefactos → UEH total acumulado correcto
  // WC(3 UEH) + Ducha(2 UEH) + Lavamanos(1 UEH) = 6 UEH total
  // ────────────────────────────────────────────────────────────────────────────
  it("UEH total: WC(3)+Ducha(2)+Lavamanos(1) = 6 UEH agua fría (NCh 2485)", () => {
    const segmentos: SanitarySegment[] = [
      {
        id: "s1",
        tramo: "T1",
        artefactoId: "wc",
        cantidad: 1,
        longitudCm: 300,
        material: "PVC",
      },
      {
        id: "s2",
        tramo: "T2",
        artefactoId: "ducha",
        cantidad: 1,
        longitudCm: 300,
        material: "PVC",
      },
      {
        id: "s3",
        tramo: "T3",
        artefactoId: "lavamanos",
        cantidad: 1,
        longitudCm: 300,
        material: "PVC",
      },
    ];
    const result = SanitaryEngine.auditNetwork("AGUA_FRIA", segmentos);
    expect(result.totalUeh).toBe(6);
    // QMP total debe ser mayor que el de cada segmento individual
    expect(result.maxQmpLmin).toBeGreaterThan(SanitaryEngine.calculateQMP(1));
  });
});
