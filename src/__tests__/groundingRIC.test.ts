import { describe, it, expect } from "vitest";
import { GroundingEngine } from "../lib/engines/grounding";

const base = { resistividadOhmM: 100, largoMallaM: 10, anchoMallaM: 10, reticuladoM: 5 };

describe("GroundingEngine — límites RIC N°06", () => {
  it("Laurent: R = ρ/(4r) + ρ/L", () => {
    const r = GroundingEngine.calcularMallaLaurent({ ...base, tipoPuestaTierra: "Servicio_BT" });
    const radio = Math.sqrt(100 / Math.PI);
    // 3 líneas de 10 m en cada sentido = 60 m
    expect(r.longitudTotalConductorM).toBe(60);
    expect(r.resistenciaOhm).toBeCloseTo(100 / (4 * radio) + 100 / 60, 9);
  });

  it("servicio: 20 Ω por defecto (6.1) y 80 Ω con las condiciones de 6.2.1", () => {
    const g = GroundingEngine.calcularMallaLaurent({ ...base, tipoPuestaTierra: "Servicio_BT" });
    expect(g.limiteNormativoOhm).toBe(20);
    const c = GroundingEngine.calcularMallaLaurent({
      ...base,
      tipoPuestaTierra: "Servicio_BT",
      condicionesServicio: {
        potenciaInstaladaKw: 8,
        esquemaNeutralizacion: true,
        generalOmnipolar: true,
        diferencialAlimentadores300mA: true,
        diferencialCircuitos30mA: true,
        proteccionSobretension: false,
      },
    });
    expect(c.limiteNormativoOhm).toBe(80);
    expect(c.referenciaLimite).toContain("6.2.1");
  });

  it("protección: R ≤ V_S / I0 (7.3) — 50 V seco, 24 V húmedo", () => {
    const seco = GroundingEngine.calcularMallaLaurent({ ...base, tipoPuestaTierra: "Proteccion_BT", corrienteOperacionProteccionA: 0.3 });
    expect(seco.limiteNormativoOhm).toBeCloseTo(50 / 0.3, 9);
    const humedo = GroundingEngine.calcularMallaLaurent({ ...base, tipoPuestaTierra: "Proteccion_BT", corrienteOperacionProteccionA: 0.03, lugar: "HUMEDO_O_MOJADO" });
    expect(humedo.limiteNormativoOhm).toBeCloseTo(24 / 0.03, 9);
  });

  it("subestación MT: 5 Ω combinados (6.7.3)", () => {
    const r = GroundingEngine.calcularMallaLaurent({ ...base, tipoPuestaTierra: "Subestacion_MT" });
    expect(r.limiteNormativoOhm).toBe(5);
  });
});
