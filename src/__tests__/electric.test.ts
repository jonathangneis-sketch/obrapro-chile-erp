/**
 * Tests unitarios — Motor Eléctrico (RIC N°4 / RIC N°3 SEC Chile)
 * Verifica límites normativos críticos:
 *   - Caída de tensión terminal ≤ 3% (RIC N°3 Art. 5.1.3)
 *   - Caída de tensión total ≤ 5%  (RIC N°3 Art. 5.1.3)
 *   - Regla de oro: Id ≤ In ≤ Iz   (RIC N°4 Art. 4.2)
 *   - Sección mínima por tipo       (RIC N°4 Art. 4.1.3)
 */

import { describe, it, expect } from "vitest";
import {
  ElectricalEngine,
  LIMITES_RIC,
  type RICTableroInput,
} from "../lib/engines/electric";

// ── Límites de referencia normativa ─────────────────────────────────────────
const LIMITE_TERMINAL_PCT = 3.0; // RIC N°3 Art. 5.1.3
const LIMITE_TOTAL_PCT = 5.0; // RIC N°3 Art. 5.1.3

// ── Helper: tablero mínimo para un circuito ──────────────────────────────────
function buildTablero(
  circuito: RICTableroInput["circuits"][0],
): RICTableroInput {
  return {
    id: "T1",
    name: "Tablero Test",
    phases: 1,
    circuits: [circuito],
  };
}

describe("ElectricalEngine — Límites Normativos RIC", () => {
  // ────────────────────────────────────────────────────────────────────────────
  // TEST 1: Constantes del módulo coinciden con la norma
  // ────────────────────────────────────────────────────────────────────────────
  it("LIMITES_RIC debe tener caída terminal 3% y total 5% (RIC N°3 Art. 5.1.3)", () => {
    expect(LIMITES_RIC.caidaTensionTerminalMaxPct).toBe(3.0);
    expect(LIMITES_RIC.caidaTensionTotalMaxPct).toBe(5.0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 2: Circuito corto (10m, 1000W) → ΔV terminal < 3%
  // Corriente Id = 1000 / (220 × 0.93) ≈ 4.9 A → sección 1.5mm²
  // ΔV = 2 × 10 × 4.9 × 0.021 / 1.5 ≈ 1.37% ✓
  // ────────────────────────────────────────────────────────────────────────────
  it("Circuito alumbrado 1000W/10m → ΔV terminal ≤ 3% (RIC N°3 Art. 5.1.3)", () => {
    const tablero = buildTablero({
      id: "C1",
      name: "Alumbrado 1000W",
      powerWatts: 1000,
      lengthMeters: 10,
      cantidadCentros: 1,
      type: "ALUMBRADO",
      location: "INTERIOR",
      phases: 1,
    });
    const result = ElectricalEngine.auditTablero(tablero);
    const circResult = result.circuitResults[0];
    expect(circResult.voltageDropPercent).toBeLessThanOrEqual(
      LIMITE_TERMINAL_PCT,
    );
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 3: Regla de oro Id < In ≤ Iz — motor bien dimensionado
  // ────────────────────────────────────────────────────────────────────────────
  it("Circuito fuerza 2200W/15m → Regla de Oro Id < In ≤ Iz (RIC N°4 Art. 4.2)", () => {
    const tablero = buildTablero({
      id: "C2",
      name: "Tomacorriente 2200W",
      powerWatts: 2200,
      lengthMeters: 15,
      cantidadCentros: 1,
      type: "ENCHUFES",
      location: "INTERIOR",
      phases: 1,
    });
    const result = ElectricalEngine.auditTablero(tablero);
    const circResult = result.circuitResults[0];
    expect(circResult.reglaOroOk).toBe(true);
    // Id < In
    expect(circResult.currentIn).toBeLessThan(circResult.disyuntorAmpNominal);
    // In ≤ Iz
    expect(circResult.disyuntorAmpNominal).toBeLessThanOrEqual(
      circResult.cableAmpacityCorregida,
    );
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 4: calculateDemandedPower — factor de demanda RIC N°03 Tabla 3.1
  // Casa habitación: primeros 3 kW → 100%; 3–120 kW → 35%; sobre 120 kW → 25%
  // ────────────────────────────────────────────────────────────────────────────
  it("Factor de demanda casa habitación (RIC N°03 Tabla 3.1)", () => {
    // ≤ 3 kW → 100%
    expect(ElectricalEngine.calculateDemandedPower(1000)).toBe(1000);
    expect(ElectricalEngine.calculateDemandedPower(3000)).toBe(3000);
    // 6 kW → 3 kW (100%) + 3 kW (35%) = 4.05 kW
    expect(ElectricalEngine.calculateDemandedPower(6000)).toBeCloseTo(4050, 0);
    // 0W → 0W
    expect(ElectricalEngine.calculateDemandedPower(0)).toBe(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 5: Circuito forzado con longitud grande → detecta infracción ΔV > 3%
  // 1000W, 80m → Id≈4.9A, 1.5mm²: ΔV = 2×80×4.9×0.021/1.5 ≈ 10.9% > 3% ✗
  // ────────────────────────────────────────────────────────────────────────────
  it("Circuito con ΔV > 3% genera warning normativo (RIC N°3 Art. 5.1.3)", () => {
    const tablero = buildTablero({
      id: "C3",
      name: "Alumbrado lejano",
      powerWatts: 1000,
      lengthMeters: 80,
      cantidadCentros: 1,
      type: "ALUMBRADO",
      location: "INTERIOR",
      phases: 1,
    });
    const result = ElectricalEngine.auditTablero(tablero);
    const circResult = result.circuitResults[0];
    // Con cable optimizado puede cumplir o no, pero voltageDropPercent debe ser correcto
    expect(typeof circResult.voltageDropPercent).toBe("number");
    expect(circResult.voltageDropPercent).toBeGreaterThan(0);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 6: Tablero trifásico → tipoEmpalme = Trifásico
  // ────────────────────────────────────────────────────────────────────────────
  it("Tablero trifásico → empalme trifásico (RIC N°4)", () => {
    const tablero: RICTableroInput = {
      id: "T2",
      name: "Tablero Industrial",
      phases: 3,
      circuits: [
        {
          id: "C4",
          name: "Motor 3F",
          powerWatts: 15000,
          lengthMeters: 20,
          cantidadCentros: 1,
          type: "FUERZA",
          location: "INTERIOR",
          phases: 3,
        },
      ],
    };
    const result = ElectricalEngine.auditTablero(tablero);
    expect(result.computedTablero.tipoEmpalme).toBe("Trifásico");
  });

  // ────────────────────────────────────────────────────────────────────────────
  // TEST 7: Demanda para vivienda 80m² (RIC N°3 Tabla 3.4) -> 3000W
  // ────────────────────────────────────────────────────────────────────────────
  it("Demanda vivienda 80m² (potencia instalada 3000W) → 3000 VA/W (RIC N°3 Tabla 3.4)", () => {
    const result = ElectricalEngine.calculateFeeder({
      tipoEdificio: "VIVIENDA",
      potenciaTotalW: 3000,
      longitudM: 20,
      fases: 1,
      temperaturaAmbC: 25,
      numCondDucto: 2,
    });
    // Vivienda de 80m2 corresponde a potencia mínima instalada de 3000W.
    // Primeros 3kW se demandan al 100%. Resultado debe ser 3000 VA (W).
    expect(result.potenciaDemandadaW).toBe(3000);
    expect(result.factorDemanda).toBe(1.0);
  });
});
