import { describe, it, expect } from "vitest";
import { HydraulicEngine, LIMITES_HIDRAULICOS } from "@/lib/engines/hydraulic";

describe("Motor Hidráulico — RIDAA/NCh 691", () => {
  // LIMITES_HIDRAULICOS se importaba pero ningún test lo verificaba — los
  // límites de velocidad y presión que cita (NCh 2485 Art.5.1.1, RIDAA
  // Art.3.3) no tenían ninguna protección contra un cambio accidental.
  it("límites vigentes: V≤2.0 m/s interior, V≤2.5 m/s exterior, P≥7.0 mca (NCh 2485/RIDAA)", () => {
    expect(LIMITES_HIDRAULICOS.velocidadMaxInteriorMs).toBe(2.0);
    expect(LIMITES_HIDRAULICOS.velocidadMaxExteriorMs).toBe(2.5);
    expect(LIMITES_HIDRAULICOS.presionResidualMinMca).toBe(7.0);
  });

  it("calculateQMP: calcula Gasto Máximo Probable basado en unidadesConsumo", () => {
    // Para 10 unidades de consumo: 1.7391 * 10^0.6891
    const qmp = HydraulicEngine.calculateQMP(10);
    expect(qmp).toBeCloseTo(8.5, 1); // 1.7391 * 4.887 = 8.5
    expect(HydraulicEngine.calculateQMP(0)).toBe(0);
  });

  it("calcularLongitudEquivalenteSimplificada: aplica factor 1.5 si diámetro <= 19mm", () => {
    // <= 19 mm: factor 1.5
    expect(
      HydraulicEngine.calcularLongitudEquivalenteSimplificada(10, 19),
    ).toBe(15);
    expect(
      HydraulicEngine.calcularLongitudEquivalenteSimplificada(10, 13),
    ).toBe(15);
    // > 19 mm: factor 1.0 (usa método de piezas especiales idealmente)
    expect(
      HydraulicEngine.calcularLongitudEquivalenteSimplificada(10, 25),
    ).toBe(10);
  });

  it("calculateVelocity: calcula velocidad en m/s", () => {
    // qmp = 20 L/min, diametro = 20mm
    // V = 21.221 * 20 / 400 = 1.06 m/s
    const vel = HydraulicEngine.calculateVelocity(20, 20);
    expect(vel).toBeCloseTo(1.06, 2);
    expect(HydraulicEngine.calculateVelocity(0, 20)).toBe(0);
  });

  it("calculateHeadLoss: calcula pérdida de carga usando Hazen-Williams", () => {
    // qmp = 30 L/min, longitud = 10m, Cobre (C=140), diametro = 20mm
    const hl = HydraulicEngine.calculateHeadLoss(30, 10, "Cobre", 20);
    expect(hl).toBeGreaterThan(0);
    expect(HydraulicEngine.calculateHeadLoss(0, 10, "Cobre", 20)).toBe(0);
  });

  it("calculateQMPNCh2485: cálculo por número de artefactos", () => {
    // 1 artefacto: QMP = QI
    expect(HydraulicEngine.calculateQMPNCh2485([{ qi: 15 }])).toBe(15);
    // 2 artefactos: QMP = Suma
    expect(HydraulicEngine.calculateQMPNCh2485([{ qi: 10 }, { qi: 15 }])).toBe(
      25,
    );
    // 3 artefactos: QMP fórmula 1.7391 * sum^0.6891
    const qmp = HydraulicEngine.calculateQMPNCh2485([
      { qi: 10 },
      { qi: 10 },
      { qi: 10 },
    ]);
    expect(qmp).toBeCloseTo(18.12, 1);
  });

  it("audit: realiza auditoría simple de un tramo", () => {
    const res = HydraulicEngine.audit({
      unidadesConsumo: 20,
      longitudTramo: 15,
      material: "PPR",
    });
    expect(res.qmp).toBeGreaterThan(0);
    expect(res.qinst).toBeGreaterThan(res.qmp);
    expect(res.diametroSugeridoMm).toBeDefined();
    expect(typeof res.isValid).toBe("boolean");
  });

  it("calculateArranque: valida presión y velocidades del medidor/arranque", () => {
    const res = HydraulicEngine.calculateArranque({
      personas: 5,
      dotacion: 150,
      longitudArranqueM: 10,
      materialArranque: "PPR",
      totalQMP: 50,
      presionRedPublica: 15, // mca
    });
    expect(res.diametroMedidorMm).toBeDefined();
    expect(res.consumoDiarioLiters).toBe(750);
    expect(res.presionUtilInicial).toBeLessThan(15); // restando pérdidas
    expect(Array.isArray(res.warnings)).toBe(true);
  });
});
