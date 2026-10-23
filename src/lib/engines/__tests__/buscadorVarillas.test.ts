import { describe, expect, it } from "vitest";
import { BuscadorVarillas } from "../buscadorVarillas";

describe("buscador de varillas: casos geométricos manuales", () => {
  it("calcula área y peso lineal de una barra Ø16", () => {
    expect(BuscadorVarillas.areaBarraCm2(16)).toBeCloseTo(2.0106, 4);
    expect(BuscadorVarillas.pesoLinealKgM(16)).toBeCloseTo(1.5802, 4);
  });

  it("elige 2Ø16 para As requerida de 4 cm² entre Ø16 y Ø20", () => {
    const [mejor] = BuscadorVarillas.buscar(4, {
      diametrosDisponibles: [16, 20],
      minBarras: 2,
      maxBarras: 4,
      top: 2,
    });

    expect(mejor).toMatchObject({
      descripcion: "2Ø16",
      diametroMm: 16,
      cantidad: 2,
      asProvistoCm2: 4.02,
      excesoPct: 0.5,
      pesoKgM: 3.16,
    });
  });

  it("calcula espaciamiento libre de 4Ø16 en sección de 30 cm", () => {
    const resultado = BuscadorVarillas.verificarEspaciamiento(4, 16, 30, {
      diametroEstriboMm: 10,
      recubrimientoCm: 4,
    });

    // (30 − 2·4 − 2·1 − 4·1,6) / (4 − 1) = 4,53 cm.
    expect(resultado.espaciamientoCm).toBe(4.53);
    expect(resultado.capasNecesarias).toBe(1);
    expect(resultado.estado).toBe("verificar");
  });

  it("devuelve opciones ordenadas por exceso y mantiene una sola salida determinista", () => {
    const resultado = BuscadorVarillas.buscar(4, {
      diametrosDisponibles: [20, 16],
      minBarras: 2,
      maxBarras: 4,
      top: 1,
    });

    expect(resultado).toHaveLength(1);
    expect(resultado[0].descripcion).toBe("2Ø16");
  });
});
