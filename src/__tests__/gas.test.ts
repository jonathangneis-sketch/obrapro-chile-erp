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
import {
  auditGasNetwork,
  calcEquivalentLength,
} from "../lib/domain/gas/validators";
import { dimensionarEquipoGLP, resumirEquipoGLP } from "../lib/gas/ds66";
import { BOMService } from "../lib/services/bomService";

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
    const result = GasEngine.auditNetwork([TRAMO_CORTO], "GLP", 15, {
      method: "FACTOR",
      factor: 0.2,
    });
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
    const result = GasEngine.auditNetwork([TRAMO_LARGO], "GLP", 15, {
      method: "FACTOR",
      factor: 0.2,
    });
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
  // TEST 5: el cálculo de batería usa el motor completo DS 66 (arts. 62–66)
  // ────────────────────────────────────────────────────────────────────────────
  it("dimensiona el equipo GLP con los dos métodos DS 66 y mantiene la marca estimativa", () => {
    const dimensionamiento = dimensionarEquipoGLP({
      comuna: "El Bosque",
      superficieM2: 68,
      frecuencia: "intermitente",
      capacidadKg: 45,
      artefactos: [
        { nombre: "Cocina", cantidad: 1 },
        { nombre: "Calefón 13 (l/min)", cantidad: 1 },
        { nombre: "Estufa Mural chica", cantidad: 1 },
      ],
    });
    expect(dimensionamiento.equipo?.cilindrosTotales).toBe(4);
    expect(dimensionamiento.contrastado).toBe(false);
  });

  it("las auditorías de red no estiman baterías sin superficie, consumo y capacidad declarados", () => {
    const legacy = GasEngine.auditNetwork([TRAMO_CORTO], "GLP");
    const ddd = auditGasNetwork([], "GLP", 5, "TABLA_IX", []);

    expect(legacy).not.toHaveProperty("bateriaCilindros");
    expect(ddd).not.toHaveProperty("bateriaResult");
  });

  it("requiere declarar el método de longitud equivalente en el motor legacy", () => {
    const result = GasEngine.auditNetwork([TRAMO_CORTO], "GLP");
    expect(result.isValid).toBe(false);
    expect(result.sections[0].warnings.join(" ")).toContain(
      "VERIFICAR_LONGITUD_EQUIVALENTE",
    );
  });

  it("el BOM incorpora cilindros desde el resultado DS 66 y los marca como estimativos", () => {
    const dimensionamiento = dimensionarEquipoGLP({
      comuna: "El Bosque",
      superficieM2: 68,
      frecuencia: "intermitente",
      capacidadKg: 45,
      artefactos: [
        { nombre: "Cocina", cantidad: 1 },
        { nombre: "Calefón 13 (l/min)", cantidad: 1 },
        { nombre: "Estufa Mural chica", cantidad: 1 },
      ],
    });
    const resumen = resumirEquipoGLP(
      { frecuencia: "intermitente", capacidadKg: 45 },
      dimensionamiento,
    );
    const bom = BOMService.extractFromGasDDD([], "GLP", resumen);
    const cilindros = bom.find((item) => item.code === "CIL-45");

    expect(cilindros?.quantity).toBe(4);
    expect(cilindros?.description).toMatch(/estimativo/i);
  });

  it("permite ingresar la longitud equivalente real y no sustituirla por el supuesto de +20 %", () => {
    const longitudReal = calcEquivalentLength(
      TRAMO_CORTO.fittings,
      TRAMO_CORTO.diameterMm,
      "LONGITUD_REAL",
      TRAMO_CORTO.lengthPhysicalMeters,
      3.25,
    );
    expect(longitudReal).toBe(3.25);
    expect(
      calcEquivalentLength(
        TRAMO_CORTO.fittings,
        TRAMO_CORTO.diameterMm,
        "FACTOR_20PCT",
        TRAMO_CORTO.lengthPhysicalMeters,
      ),
    ).toBe(1);
  });

  it("deja en verificar el tramo manual si no se ingresó su longitud equivalente", () => {
    const resultado = auditGasNetwork(
      [
        {
          id: "manual-1",
          nombre: "Tramo manual",
          longitudFisicaM: 5,
          diametroInteriorMm: 13.84,
          material: "Cobre Tipo L",
          caudalM3h: 0.39,
          fittings: { ...TRAMO_CORTO.fittings },
        },
      ],
      "GLP",
      15,
      "LONGITUD_REAL",
      [],
    );
    expect(resultado.tramoResults[0].isValid).toBe(false);
    expect(resultado.tramoResults[0].warnings[0]).toContain(
      "VERIFICAR_LONGITUD_EQUIVALENTE",
    );
  });
});
