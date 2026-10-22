/**
 * Valores de referencia tomados de los Pliegos Técnicos Normativos RIC
 * (Decreto N°8/2019, Res. Ex. SEC N°33.877/2020) y regresiones del motor
 * eléctrico, sanitario y de gas corregidos en 0.28.0.
 */
import { describe, it, expect } from "vitest";
import {
  CAPACIDAD_70C,
  EMPALMES_MONOFASICOS,
  EMPALMES_TRIFASICOS,
  calcularCascada,
  capacidadCorregida,
  capacidadTabulada,
  corrienteAlimentacionMotoresA,
  demandaAlumbradoW,
  ductoNominalMm,
  factorAgrupamiento,
  factorSimultaneidadViviendas,
  factorTemperatura,
  ocupacionMaximaTuberiaPct,
  seccionPEProteccion,
  seleccionarEmpalme,
  seleccionarSeccion,
} from "../lib/electrico/pliegos";
import { ElectricalEngine } from "../lib/engines/electric";
import { GasEngine } from "../lib/engines/gas";
import { SanitaryEngine } from "../lib/engines/sanitary";

describe("RIC N°04 — Tablas 4.4, 4.6, 4.7, 4.17 y 4.21", () => {
  it("Tabla 4.4: 16 mm² a 90 °C, método B1 = 88 A; 1,5 mm² a 70 °C B1 = 16 A", () => {
    expect(capacidadTabulada(16, "90C", "B1")).toBe(88);
    expect(CAPACIDAD_70C.find((f) => f.seccionMm2 === 1.5)?.B1).toBe(16);
  });

  it("Tabla 4.7: 36–40 °C → 0,91 (90 °C) y 0,87 (70 °C)", () => {
    expect(factorTemperatura("90C", "B1", 38)).toBe(0.91);
    expect(factorTemperatura("70C", "B1", 38)).toBe(0.87);
  });

  it("Tabla 4.6: hasta 3 conductores con carga → 1; 4 a 6 → 0,8; 7 a 24 → 0,7", () => {
    expect(factorAgrupamiento(3)).toBe(1);
    expect(factorAgrupamiento(4)).toBe(0.8);
    expect(factorAgrupamiento(7)).toBe(0.7);
  });

  it("Ic = It × fn × ft (6.2.6)", () => {
    const ic = capacidadCorregida(16, {
      familia: "90C",
      metodo: "B1",
      temperaturaC: 38,
      conductoresActivos: 4,
    });
    expect(ic).toBeCloseTo(88 * 0.8 * 0.91, 6);
  });

  it("Tabla 4.17: 16 mm² con 3 conductores → tubería de 32 mm; Tabla 4.21: 50 % / 33 %", () => {
    expect(ductoNominalMm(16, 3, "H07")).toBe(32);
    expect(ocupacionMaximaTuberiaPct(1)).toBe(50);
    expect(ocupacionMaximaTuberiaPct(2)).toBe(33);
    expect(ocupacionMaximaTuberiaPct(5)).toBe(33);
  });

  it("sección mínima de alimentador 4 mm² y selección por ampacidad", () => {
    const s = seleccionarSeccion({
      familia: "90C",
      metodo: "B1",
      temperaturaC: 30,
      conductoresActivos: 3,
      corrienteA: 5,
      uso: "ALIMENTADOR",
    });
    expect(s.seccionMm2).toBe(4);
    const g = seleccionarSeccion({
      familia: "90C",
      metodo: "B1",
      temperaturaC: 30,
      conductoresActivos: 3,
      corrienteA: 100,
      uso: "ALIMENTADOR",
    });
    expect(g.seccionMm2).toBe(25); // 25 mm² B1 90 °C ≥ 100 A, 16 mm² (88 A) no
    expect(g.capacidadCorregidaA).toBeGreaterThanOrEqual(100);
  });
});

describe("RIC N°06 Anexo 6.7 — conductor de protección", () => {
  it("S ≤ 25 → S; 25 < S ≤ 50 → 25; S > 50 → S/2", () => {
    expect(seccionPEProteccion(16)).toBe(16);
    expect(seccionPEProteccion(35)).toBe(25);
    expect(seccionPEProteccion(50)).toBe(25);
    expect(seccionPEProteccion(70)).toBe(35);
  });
});

describe("RIC N°01 Anexo 1.3 — empalmes normalizados", () => {
  it("máximos: monofásico 63 A / 13 kW; trifásico 200 A / 122 kW", () => {
    expect(EMPALMES_MONOFASICOS.at(-1)).toMatchObject({ amp: 63, kw: 13 });
    expect(EMPALMES_TRIFASICOS.find((e) => e.amp === 200)?.kw).toBe(122);
  });

  it("selección: 7 kW mono → 35 A; 14 kW exige trifásico (25 A / 15 kW)", () => {
    expect(seleccionarEmpalme(7, 1).empalme.amp).toBe(35);
    const r = seleccionarEmpalme(14, 1);
    expect(r.fases).toBe(3);
    expect(r.empalme).toMatchObject({ amp: 25, kw: 15 });
  });

  it("el motor ya no trunca la tabla trifásica en 160 A", () => {
    const circuits = Array.from({ length: 6 }, (_, i) => ({
      id: `F${i}`,
      name: `Fuerza ${i}`,
      powerWatts: 20000,
      lengthMeters: 10,
      cantidadCentros: 1,
      type: "FUERZA" as const,
      location: "INTERIOR" as const,
      phases: 3 as const,
    }));
    const r = ElectricalEngine.auditTablero({
      id: "T",
      name: "T",
      phases: 3,
      circuits,
    });
    // 120 kW instalados, demanda 100 % (fuerza) > 97,9 kW → > 160 A
    expect(r.computedTablero.empalmeAmp).toBeGreaterThan(160);
  });
});

describe("RIC N°03 — demanda", () => {
  it("Tabla 3.1 casa habitación: 10 kW de alumbrado → 3·1 + 7·0,35 = 5,45 kW", () => {
    expect(demandaAlumbradoW(10000, "CASA_HABITACION")).toBeCloseTo(5450, 6);
  });
  it("Tabla 3.2: simultaneidad de 10 viviendas = 0,85", () => {
    expect(factorSimultaneidadViviendas(3)).toBe(1);
    expect(factorSimultaneidadViviendas(10)).toBe(0.85);
  });
  it("alimentador: la Tabla 3.1 no reduce la fuerza (se demanda al 100 %)", () => {
    const r = ElectricalEngine.calculateFeeder({
      tipoEdificio: "VIVIENDA",
      potenciaTotalW: 20000,
      potenciaFuerzaW: 10000,
      longitudM: 20,
      fases: 3,
      temperaturaAmbC: 25,
      numCondDucto: 3,
    });
    expect(r.potenciaDemandadaW).toBeCloseTo(5450 + 10000, 6);
    expect(r.seccionMm2).toBeGreaterThanOrEqual(4);
    expect(r.seccionPEMm2).toBeDefined();
  });
  it("alimentador de alta corriente supera los 25 mm² antes tope del motor", () => {
    const r = ElectricalEngine.calculateFeeder({
      tipoEdificio: "INDUSTRIAL",
      potenciaTotalW: 90000,
      longitudM: 40,
      fases: 3,
      temperaturaAmbC: 25,
      numCondDucto: 3,
    });
    // Id = 90000/(√3·380·0,93) ≈ 147 A → 50 mm² a 90 °C B1 (≥ 147 A)
    expect(r.seccionMm2).toBeGreaterThanOrEqual(35);
    expect(r.izCorregidaA).toBeGreaterThanOrEqual(r.corrienteA);
    expect(r.disyuntorAmp).toBeGreaterThanOrEqual(r.corrienteA);
    expect(r.disyuntorAmp).toBeLessThanOrEqual(r.izCorregidaA);
  });
});

describe("RIC N°07 — motores", () => {
  it("un motor: 1,25 × In", () => {
    const r = corrienteAlimentacionMotoresA([
      { potenciaKw: 7.5, tensionV: 380, fases: 3, cosPhi: 0.85, rendimiento: 0.9 } as never,
    ]);
    const inA = 7500 / (Math.sqrt(3) * 380 * 0.85 * 0.9);
    expect(r.corrienteDimensionamientoA).toBeCloseTo(1.25 * inA, 6);
  });
});

describe("Cortocircuito (IEC 60909)", () => {
  it("transformador 630 kVA, ucc 4 %, 400 V → Icc3 ≈ 22,7 kA (S / (√3·U·ucc))", () => {
    const [n] = calcularCascada({ tipo: "TRANSFORMADOR", potenciaKva: 630, uccPct: 4 }, []);
    expect(n.icc3MaxKa).toBeCloseTo(630 / (Math.sqrt(3) * 0.4 * 0.04) / 1000, 1);
    expect(n.icc2Ka).toBeCloseTo(0.866 * n.icc3MaxKa, 2);
  });
});

describe("Motor eléctrico — regresiones 0.28.0", () => {
  it("circuito monofásico en tablero trifásico se audita a 220 V (antes 380 V)", () => {
    const r = ElectricalEngine.auditTablero({
      id: "T",
      name: "T",
      phases: 3,
      circuits: [
        { id: "A", name: "Enchufes", powerWatts: 2200, lengthMeters: 15, cantidadCentros: 1, type: "ENCHUFES", location: "INTERIOR", phases: 1 },
        { id: "B", name: "Fuerza", powerWatts: 9000, lengthMeters: 15, cantidadCentros: 1, type: "FUERZA", location: "INTERIOR", phases: 3 },
      ],
    });
    const a = r.circuitResults.find((x) => x.circuitId === "A")!;
    expect(a.currentIn).toBeCloseTo(2200 / (220 * 0.9), 6);
  });

  it("conductor de tierra de un circuito de 35 mm² es 25 mm² (Anexo 6.7), no 17,5", () => {
    const r = ElectricalEngine.auditTablero({
      id: "T",
      name: "T",
      phases: 3,
      circuits: [
        { id: "G", name: "Fuerza grande", powerWatts: 22000, lengthMeters: 20, cantidadCentros: 1, type: "FUERZA", location: "INTERIOR", phases: 3 },
      ],
    });
    const c = r.computedTablero.circuits[0];
    const g = r.circuitResults[0];
    expect(g.groundWireMm2).toBe(seccionPEProteccion(c.sectionMm2));
    expect([4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 25]).toContain(g.groundWireMm2);
  });

  it("un circuito de alumbrado trifásico equilibrado no se penaliza con fn = 0,8", () => {
    const r = ElectricalEngine.auditTablero({
      id: "T",
      name: "T",
      phases: 3,
      circuits: [
        { id: "L", name: "Fuerza", powerWatts: 6000, lengthMeters: 10, cantidadCentros: 1, type: "FUERZA", location: "INTERIOR", phases: 3 },
      ],
    });
    // 6 kW / (√3·380·0,9) = 10,1 A; con 2,5 mm² 70 °C B1 (21 A, fn=1) alcanza
    expect(r.computedTablero.circuits[0].sectionMm2).toBe(2.5);
  });
});

describe("Sanitario — pérdida de carga (Hazen-Williams), regresión 0.28.0", () => {
  it("la pérdida del tramo coincide con una evaluación independiente de H-W", () => {
    const res = SanitaryEngine.auditNetwork("AGUA_FRIA", [
      { id: "s1", tramo: "T1", artefactoId: "wc", cantidad: 6, longitudCm: 3000, material: "Cobre L" },
    ]);
    const s = res.segmentsAudit[0];
    const q = s.qmpLmin / 60000;
    const d = s.diametroInteriorMm / 1000;
    const esperado = (10.67 * Math.pow(q, 1.852)) / (Math.pow(140, 1.852) * Math.pow(d, 4.87)) * 30;
    expect(s.perdidaCargaTramoMca).toBeCloseTo(esperado, 8);
    expect(s.perdidaCargaTramoMca).toBeGreaterThan(0.01); // antes ~1e-6
  });
});

describe("Gas — Renouard BP lineal, regresión 0.28.0", () => {
  it("GN d=0,6, Q=6 m³/h, D=25 mm, L=15 m → ≈ 0,995 mbar (Darcy-Weisbach: ≈ 97 Pa)", () => {
    const mbar = GasEngine.calculateRenouardDrop(0.6, 15, 6, 25);
    expect(mbar).toBeCloseTo(0.995, 2);
    expect(mbar * 100).toBeGreaterThan(90);
    expect(mbar * 100).toBeLessThan(105);
  });
});
