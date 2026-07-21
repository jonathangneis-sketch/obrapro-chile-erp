import { describe, it, expect } from "vitest";
import { SewerEngine } from "@/lib/engines/sewer";

describe("Motor Alcantarillado — RIDDA/NCh 2702", () => {
  it("auditTramos: verifica capacidades según Anexo N°5", () => {
    const tramos = [
      {
        id: "T1",
        nudoOrigen: "N1",
        nudoDestino: "N2",
        longitudM: 10,
        pendientePercent: 2,
        diametroMm: 110,
        uehAcumuladas: 50, // Permite > 700 al 2%
        cotaTerrenoOrigen: 100,
        cotaTerrenoDestino: 99.8,
      },
      {
        id: "T2",
        nudoOrigen: "N2",
        nudoDestino: "N3",
        longitudM: 5,
        pendientePercent: 0.5, // menor a 1%, advertencia
        diametroMm: 110,
        uehAcumuladas: 50,
        cotaTerrenoOrigen: 99.8,
        cotaTerrenoDestino: 99.7,
      },
    ];

    const results = SewerEngine.auditTramos(tramos);

    // Tramo 1 ok
    expect(results[0].isCapacitySufficient).toBe(true);
    expect(results[0].velocidadEstimada).toBeGreaterThan(0);
    expect(results[0].isValid).toBe(true);

    // Tramo 2 pendiente baja
    expect(results[1].isValid).toBe(false);
    expect(results[1].warnings.some((w) => w.includes("PENDIENTE_BAJA"))).toBe(
      true,
    );
  });

  it("Funciones topográficas: calcula caídas y cotas", () => {
    const caida = SewerEngine.calcularCaida(10, 2); // 10m al 2% = 0.2m
    expect(caida).toBe(0.2);

    const cre = SewerEngine.calcularCRE_nueva(100, 0.2, "downstream");
    expect(cre).toBe(99.8);

    const crs = SewerEngine.calcularCRS_con_Salto(99.8, 0.02);
    expect(crs).toBe(99.78);

    const conv = SewerEngine.algoritmoConvergencia([99.8, 99.6, 99.7]);
    expect(conv).toBe(99.6);

    const exc = SewerEngine.calcularExcavacion(100, 99);
    expect(exc).toBe(1.0);
  });

  it("verifyDiameterCompliance: valida diámetros contra artefactos", () => {
    const ok = SewerEngine.verifyDiameterCompliance(110, ["wc", "lavamanos"]);
    expect(ok.isValid).toBe(true);

    const fail = SewerEngine.verifyDiameterCompliance(50, ["wc", "ducha"]); // wc requiere 110
    expect(fail.isValid).toBe(false);
    expect(fail.reason).toContain("DIAMETRO_INSUFICIENTE");
  });

  it("auditChamberChain: valida cadena de cámaras", () => {
    const camaras = [
      {
        id: "C1",
        nombre: "CI-1",
        longitudM: 10,
        pendientePercent: 2,
        cotaTerreno: 100,
        diametroMm: 110,
      },
      {
        id: "C2",
        nombre: "CI-2",
        longitudM: 10,
        pendientePercent: 3,
        cotaTerreno: 99.5,
        diametroMm: 110,
      },
    ];

    const res = SewerEngine.auditChamberChain(camaras, 98.5, "downstream");
    expect(res.length).toBe(2);
    // C1: entrada 98.5 -> salto 2cm -> salida 98.48. Altura = 100 - 98.48 = 1.52m (1520mm)
    expect(res[0].cotaRadierEntrada).toBe(98.5);
    expect(res[0].cotaRadierSalida).toBe(98.48);
    expect(res[0].alturaMm).toBe(1520);
    expect(res[0].isValid).toBe(true);
  });

  it("calculateSepticTank: dimensiones de fosa séptica", () => {
    const tank = SewerEngine.calculateSepticTank(4, 150);
    // volumen = max(2000, 4*150*1.5 = 900) -> 2000L
    expect(tank.volumenLiters).toBe(2000);
    expect(tank.anchoM).toBeCloseTo(Math.sqrt(2 / 3), 2);
  });

  it("interpolateAbsorption: absorción de drenes", () => {
    const abs1 = SewerEngine.interpolateAbsorption(1);
    expect(abs1).toBe(120);

    const abs60 = SewerEngine.interpolateAbsorption(60);
    expect(abs60).toBe(15);

    const abs70 = SewerEngine.interpolateAbsorption(70);
    expect(abs70).toBe(0); // Mayor a 60 min
  });
});
