import { describe, expect, it } from "vitest";
import {
  calcularEstimacionCalefaccion,
  CIUDADES_POR_ZONA,
  GRADOS_DIA_18,
  labelTipologia,
  type InputCEV,
} from "../lib/engines/cev";

const base: InputCEV = {
  zona: "D",
  tipologia: "dpto_alto",
  superficieUtil: 100,
  orientacionPrincipal: "W",
  achInfiltracion: 0,
  elementos: [
    { tipo: "techo", area: 100, U: 0.5 },
    { tipo: "muro", area: 100, U: 0.5 },
  ],
};

describe("Estimación térmica de referencia — no es calificación CEV", () => {
  it("calcula pérdidas UA y demanda por grados-día de forma reproducible", () => {
    // Σ(U×A)=100 W/K; 100×1500×24/(1000×100)=36 kWh/m²·año.
    const result = calcularEstimacionCalefaccion(base);
    expect(result.alcance).toBe("estimacion_referencia_no_CEV");
    expect(result.demandaCalefaccionKWhM2).toBe(36);
    expect(result.coeficientePerdidasWK).toBe(100);
    expect(result.detalle).toHaveLength(2);
    expect(result.observaciones.join(" ")).toMatch(
      /no es una calificación CEV/i,
    );
  });

  it("no emite letra CEV, ICE ni cumplimiento OGUC a partir del método simplificado", () => {
    const result = calcularEstimacionCalefaccion(base);
    expect(result).not.toHaveProperty("letra");
    expect(result).not.toHaveProperty("ICE");
    expect(result).not.toHaveProperty("cumpleOGUC");
    expect(result).not.toHaveProperty("demandaReferenciaKWhM2");
  });

  it("los parámetros de grados-día se identifican como datos de referencia sin validación oficial", () => {
    expect(GRADOS_DIA_18.A).toBeLessThan(GRADOS_DIA_18.H);
    const a = calcularEstimacionCalefaccion({ ...base, zona: "A" });
    const h = calcularEstimacionCalefaccion({ ...base, zona: "H" });
    expect(h.demandaCalefaccionKWhM2).toBeGreaterThan(
      a.demandaCalefaccionKWhM2,
    );
    expect(a.observaciones[1]).toMatch(/requieren validación/i);
  });

  it("valida datos no físicos y mantiene resultados finitos", () => {
    const result = calcularEstimacionCalefaccion({
      ...base,
      superficieUtil: 0,
      achInfiltracion: -1,
      elementos: [],
    });
    expect(result.demandaCalefaccionKWhM2).toBe(0);
    expect(result.coeficientePerdidasPorM2WK).toBe(0);
    expect(Number.isFinite(result.demandaCalefaccionKWhM2)).toBe(true);
    expect(result.observaciones).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/superficie útil debe ser mayor/i),
        expect.stringMatching(/ACH inválido/i),
        expect.stringMatching(/ingrese elementos/i),
      ]),
    );
  });

  it("mantiene los nombres auxiliares de tipología y las zonas de referencia", () => {
    expect(labelTipologia("casa_1piso")).toBe("Casa 1 piso");
    for (const zone of ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const) {
      expect(CIUDADES_POR_ZONA[zone].length).toBeGreaterThan(0);
    }
  });
});
