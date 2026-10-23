import { describe, it, expect } from "vitest";
import { SoilMechanicsEngine } from "@/lib/engines/soilMechanics";

describe("Motor Mecánica de Suelos — NCh 1508 / NCh 2369", () => {
  it("clasificarUSCS: clasifica un suelo fino (Arcilla CL)", () => {
    const res = SoilMechanicsEngine.clasificarUSCS({
      liquidLimit: 40,
      plasticLimit: 20, // PI = 20
      finePct: 60, // Más de 50% finos
    });
    // LL < 50, PI = 20 > 7 -> CL
    expect(res.symbol).toBe("CL");
    expect(res.PI).toBe(20);
    expect(res.observations.length).toBe(0);
  });

  it("clasificarUSCS: clasifica un suelo grueso (Arena mal gradada SP)", () => {
    const res = SoilMechanicsEngine.clasificarUSCS({
      liquidLimit: 0,
      plasticLimit: 0,
      finePct: 2, // Menos de 5% finos
      d10Mm: 0.1,
      d30Mm: 0.3,
      d60Mm: 0.6,
      // Cu = 6, Cc = 0.3^2 / (0.1*0.6) = 0.09 / 0.06 = 1.5. Cu>=6 para arena bien gradada, wait para arena Cu>=6, Cc entre 1 y 3.
      // Wait: la lógica en el código es para grava Cu>=4. Si es Cu=6 y Cc=1.5 -> GW/SW.
    });
    // d60Mm = 0.6 < 4.75 -> Arena. Cu=6, Cc=1.5. Es arena bien gradada (SW).
    expect(res.symbol).toBe("SW");
  });

  it("calcTerzaghi: capacidad portante con zapata cuadrada", () => {
    const res = SoilMechanicsEngine.calcTerzaghi({
      c: 10, // cohesión 10 kPa
      phi: 30, // ángulo 30 grados
      gamma: 18, // peso 18 kN/m3
      Df: 1.5, // prof 1.5m
      B: 2, // ancho 2m
      tipo: "cuadrada",
      nivelFreatico: 5, // Sin efecto
    });
    expect(res.Nc).toBeGreaterThan(0);
    expect(res.Nq).toBeGreaterThan(0);
    expect(res.Ngamma).toBeGreaterThan(0);
    expect(res.qUltKNm2).toBeGreaterThan(0);
    expect(res.qAdmKNm2).toBeCloseTo(res.qUltKNm2 / 3, 1); // FS=3.0
  });

  it("Youd et al. 2001, Ec. 8–9 y Tabla 2: normaliza N con factores declarados", () => {
    const res = SoilMechanicsEngine.calcSPT({
      N_medido: 20,
      esfuerzoVerticalEfectivoKPa: 54,
      relacionEnergiaPct: 60,
      diametroPerforacionMm: 150,
      largoBarrasM: 5,
      muestreador: "estandar",
    });
    // CN = min(1,7, √(100/54)) = 1,3608; CE = 60/60 = 1;
    // CB = 1,05; CR = 0,85; CS = 1. N1(60) = 20·1,3608·1·1,05·0,85·1 = 24,29.
    expect(res.N1_60).toBe(24.29);
    expect(res.factores).toEqual({
      CN: 1.36,
      CE: 1,
      CB: 1.05,
      CR: 0.85,
      CS: 1,
    });
    expect("phi_grados" in res).toBe(false);
    expect("qu_kPa" in res).toBe(false);
    expect("capacidadPortante_kNm2" in res).toBe(false);
    expect(res.estado).toBe("referencia_literatura");
  });

  it("Schmertmann 1970: suma asentamiento por capas con Iz, Δz y Es; ejemplo resuelto a mano", () => {
    const res = SoilMechanicsEngine.calcAsentamientoPorCapas({
      presionNetaKPa: 100,
      C1: 0.9,
      C2: 1.2,
      capas: [
        { espesorM: 1, moduloElasticidadMPa: 10, Iz: 0.3 },
        { espesorM: 3, moduloElasticidadMPa: 20, Iz: 0.25 },
      ],
    });
    // s = C1·C2·q·Σ(Iz·Δz/Es) = 1,08·100·(0,3·1/10.000 + 0,25·3/20.000) m = 7,29 mm.
    expect(res.asentamientoMm).toBe(7.29);
    expect(res.aportesCapasMm).toEqual([3.24, 4.05]);
    expect(res.estado).toBe("referencia_literatura");
    expect("cumple" in res).toBe(false);
  });

  it("Youd et al. 2001, Tabla 2: deja verificar si el diámetro no tiene factor tabulado", () => {
    const res = SoilMechanicsEngine.calcSPT({
      N_medido: 20,
      esfuerzoVerticalEfectivoKPa: 54,
      relacionEnergiaPct: 60,
      diametroPerforacionMm: 130,
      largoBarrasM: 5,
      muestreador: "estandar",
    });
    expect(res.N1_60).toBeNull();
    expect(res.estado).toBe("verificar");
    expect(res.observaciones.some((texto) => texto.includes("130 mm"))).toBe(
      true,
    );
  });

  it("calcPercolacion: evalúa el área de drenaje según tasa", () => {
    const res = SoilMechanicsEngine.calcPercolacion(30, 20);
    // A 30 min la tasa es 25. Caudal asumido 600. Area = 600/25 = 24.
    expect(res.coefAbsorcion).toBe(25);
    expect(res.areaDrenM2).toBeCloseTo(24, 1);
    expect(
      res.observaciones.some((obs) => obs.includes("Área dren disponible")),
    ).toBe(true);
  });
});
