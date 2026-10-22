/**
 * Motor térmico — método combinado ISO 6946, cámaras de aire, puentes
 * térmicos lineales y condensación superficial (0.28.0).
 */
import { describe, it, expect } from "vitest";
import {
  ThermalEngine,
  puntoRocioC,
  resistenciaCamaraAire,
  riesgoCondensacionSuperficial,
  type ThermalComplex,
} from "../lib/engines/thermal";

const capa = (id: string, e: number, l: number) => ({ id, name: id, thicknessMeters: e, conductivityLambda: l });

describe("ISO 6946 — elemento heterogéneo (método combinado)", () => {
  const tabique: ThermalComplex = {
    id: "T1",
    name: "Tabique con montantes",
    type: "muro",
    rsi: 0.13,
    rse: 0.04,
    layers: [],
    secciones: [
      { fraccion: 0.9, layers: [capa("aislacion", 0.1, 0.04), capa("placa", 0.0125, 0.25)] },
      { fraccion: 0.1, layers: [capa("montante", 0.1, 0.13), capa("placa", 0.0125, 0.25)] },
    ],
  };

  it("RT = (R'T + R''T)/2 con valores calculados a mano", () => {
    const rA = 0.13 + 0.1 / 0.04 + 0.05 + 0.04; // 2,72
    const rB = 0.13 + 0.1 / 0.13 + 0.05 + 0.04;
    const rSup = 1 / (0.9 / rA + 0.1 / rB);
    const rInf = 0.17 + 1 / (0.9 / 2.5 + 0.1 / (0.1 / 0.13)) + 0.05;
    const r = ThermalEngine.calculateTransmitance(tabique);
    expect(r.rtTotal).toBeCloseTo((rSup + rInf) / 2, 9);
    expect(r.rtTotal).toBeCloseTo(2.288, 2);
    // un montante debe empeorar el U respecto de la sección aislada pura
    expect(r.uValue).toBeGreaterThan(1 / rA);
    expect(r.errorRtM2KW).toBeCloseTo(Math.abs(rSup - rInf) / 2, 9);
  });

  it("fracciones que no suman 1 no producen un resultado inventado", () => {
    const mal = { ...tabique, secciones: [{ ...tabique.secciones![0], fraccion: 0.5 }, tabique.secciones![1]] };
    expect(ThermalEngine.calculateTransmitance(mal).uValue).toBe(0);
  });
});

describe("Puentes térmicos lineales (ISO 14683)", () => {
  it("U efectivo = U + Σψ·L / A", () => {
    const muro: ThermalComplex = {
      id: "M",
      name: "Muro",
      type: "muro",
      rsi: 0.13,
      rse: 0.04,
      layers: [capa("hormigon", 0.15, 1.75), capa("eps", 0.1, 0.035)],
      puentes: [{ nombre: "Losa", psiWmK: 0.3, longitudM: 10 }],
      areaM2: 25,
    };
    const r = ThermalEngine.calculateTransmitance(muro);
    expect(r.uEfectivo).toBeCloseTo(r.uValue + 0.3 * 10 / 25, 9);
    const a = ThermalEngine.auditProject([muro], "D");
    expect(a.complexResults[0].uEfectivo).toBeCloseTo(r.uEfectivo, 9);
  });
});

describe("Cámara de aire y condensación", () => {
  it("ISO 6946 Tabla 2: 25 mm horizontal = 0,18; 20 mm interpola a 0,175", () => {
    expect(resistenciaCamaraAire(25, "horizontal")).toBe(0.18);
    expect(resistenciaCamaraAire(20, "horizontal")).toBeCloseTo(0.175, 6);
    expect(resistenciaCamaraAire(50, "descendente")).toBe(0.21);
  });

  it("la R fija reemplaza a e/λ", () => {
    const m: ThermalComplex = {
      id: "C",
      name: "Con cámara",
      type: "muro",
      rsi: 0.13,
      rse: 0.04,
      layers: [
        capa("placa", 0.0125, 0.25),
        { id: "aire", name: "cámara", thicknessMeters: 0.025, conductivityLambda: 0, resistenciaFijaM2KW: 0.18 },
      ],
    };
    expect(ThermalEngine.calculateTransmitance(m).rtTotal).toBeCloseTo(0.13 + 0.05 + 0.18 + 0.04, 9);
  });

  it("punto de rocío de 19 °C / 75 % ≈ 14,5 °C", () => {
    expect(puntoRocioC(19, 75)).toBeCloseTo(14.5, 1);
  });

  it("superficie interior de un muro U=2,1 con 0 °C exterior condensa; U=0,5 no", () => {
    expect(riesgoCondensacionSuperficial(2.1, 0.13, 0).hayRiesgo).toBe(true);
    const bueno = riesgoCondensacionSuperficial(0.5, 0.13, 0);
    expect(bueno.hayRiesgo).toBe(false);
    expect(bueno.tempSuperficialInteriorC).toBeCloseTo(19 - 0.5 * 0.13 * 19, 9);
  });
});
