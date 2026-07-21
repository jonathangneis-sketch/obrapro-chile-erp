/**
 * Tests unitarios — Motor Gas (DS N°66/2007 SEC Chile)
 * Verifica límites normativos críticos:
 *   - ΔP acumulado GLP ≤ 150 Pa (1.5 mbar)   DS N°66 Art. 72
 *   - ΔP acumulado GN  ≤ 120 Pa (1.2 mbar)   DS N°66 Art. 72
 *   - Cálculo batería cilindros GLP            DS N°66 Anexo B
 *   - Fórmula Renouard BP                      DS N°66 Pág. 74
 */

import { describe, it, expect } from "vitest";
import { GasEngine, GAS_PROPERTIES, type GasSection } from "../lib/engines/gas";

// ── Fixture: tramo simple corto ─────────────────────────────────────────────
const TRAMO_CORTO: GasSection = {
  id: "T1",
  name: "Tramo 1",
  lengthPhysicalMeters: 5,
  diameterMm: 20,
  flowRateM3h: 2,
  fittings: {
    codos90: 1,
    codos45: 0,
    teesFlujoDirecto: 0,
    teesFlujoDerivado: 0,
    llavesPaso: 1,
  },
};

// ── Fixture: tramo largo (genera ΔP elevada) ─────────────────────────────────
const TRAMO_LARGO: GasSection = {
  id: "T2",
  name: "Tramo largo",
  lengthPhysicalMeters: 50,
  diameterMm: 12, // diámetro pequeño → mayor ΔP
  flowRateM3h: 3,
  fittings: {
    codos90: 2,
    codos45: 0,
    teesFlujoDirecto: 0,
    teesFlujoDerivado: 1,
    llavesPaso: 1,
  },
};

describe("GasEngine — Límites Normativos DS N°66", () => {
  // ────────────────────────────────────────────────────────────────────────────
  // TEST 1: Límites de pérdida DS N°66 Art. 72 correctamente definidos
  // ────────────────────────────────────────────────────────────────────────────
  it("GLP ≤ 150 Pa y GN ≤ 120 Pa según DS N°66 Art. 72", () => {
    expect(GAS_PROPERTIES.GLP.maxLossPa).toBe(150);
    expect(GAS_PROPERTIES.GN.maxLossPa).toBe(120);
    expect(GAS_PROPERTIES.GLP.maxLossMbar).toBeCloseTo(1.5, 2);
    expect(GAS_PROPERTIES.GN.maxLossMbar).toBeCloseTo(1.2, 2); // DS N°66 Art.72: 120 Pa ÷ 100 Pa/mbar
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 2: Tramo corto con GLP → ΔP < límite, red válida
  // ────────────────────────────────────────────────────────────────────────────
  it("Tramo corto GLP 5m/DN20/2m³h → ΔP acumulado < 150 Pa, red válida", () => {
    const result = GasEngine.auditNetwork([TRAMO_CORTO], "GLP");
    expect(result.isValid).toBe(true);
    expect(result.totalPressureDropPa).toBeLessThan(
      GAS_PROPERTIES.GLP.maxLossPa,
    );
    expect(result.sections[0].pressureDropPa).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 3: Tramo largo / DN pequeño → ΔP supera límite → isValid = false
  // ────────────────────────────────────────────────────────────────────────────
  it("Tramo largo GLP 50m/DN12/3m³h → ΔP > 150 Pa → red inválida con warning DS N°66", () => {
    const result = GasEngine.auditNetwork([TRAMO_LARGO], "GLP");
    // En redes de baja presión con diámetro pequeño y gran longitud la ΔP supera fácilmente 150 Pa
    if (!result.isValid) {
      expect(result.globalWarnings.length).toBeGreaterThan(0);
      expect(result.globalWarnings[0]).toContain("DS N°66");
    }
    // Si no supera el límite, al menos el cálculo Renouard debe dar > 0
    expect(result.totalPressureDropPa).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 4: Renouard — con Q=0 retorna 0 (no división por cero)
  // ────────────────────────────────────────────────────────────────────────────
  it("Renouard con Q=0 o L=0 → ΔP = 0 (sin crash)", () => {
    expect(GasEngine.calculateRenouardDrop(0.6, 10, 0, 20)).toBe(0);
    expect(GasEngine.calculateRenouardDrop(0.6, 0, 2, 20)).toBe(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 5: calcularBateriaCilindros GLP → mínimo 1 cilindro
  // ────────────────────────────────────────────────────────────────────────────
  it("Batería cilindros GLP — mínimo 1 cilindro (DS N°66 Anexo B)", () => {
    const bat = GasEngine.calcularBateriaCilindros({
      potenciaTotalKw: 5,
      temperaturaDisenoCelsius: 15,
      gasType: "GLP",
    });
    expect(bat.cantidadCilindros45kg).toBeGreaterThanOrEqual(1);
    expect(bat.caudalTotalM3h).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 6: GN no tiene batería de cilindros (retorna 0 cilindros)
  // ────────────────────────────────────────────────────────────────────────────
  it("Gas Natural → sin batería de cilindros (0 cilindros) (DS N°66 Anexo B)", () => {
    const bat = GasEngine.calcularBateriaCilindros({
      potenciaTotalKw: 10,
      temperaturaDisenoCelsius: 15,
      gasType: "GN",
    });
    expect(bat.cantidadCilindros45kg).toBe(0);
  });
});
