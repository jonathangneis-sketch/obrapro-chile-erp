/**
 * Calendario completo de la cotización del empleador (Ley 21.735), SIS por
 * período y topes de la mutual. Fuentes en previredIndicadores.ts (verificadas
 * 2026-12-11): Previsión Social (calendario), Previred (SIS 1,79 %), ISL.
 */
import { describe, it, expect } from "vitest";
import {
  REFORMA_CALENDARIO_PODRIA_CAMBIAR_DESDE,
  REFORMA_TASAS_POR_PERIODO,
  REFORMA_VERIFICADA_HASTA_PERIODO,
  SIS_HISTORIAL_VERIFICADO_DESDE,
  TASAS_SIS_POR_PERIODO,
  TASA_MUTUAL_ADICIONAL_TOPE,
  TASA_MUTUAL_ADICIONAL_TOPE_DS110,
  TASA_MUTUAL_ADICIONAL_TOPE_DS67,
  VERIFICAR_TASA_MUTUAL_ADICIONAL_TOPE_CONJUNTO,
  calcularAporteReformaEmpleador,
  calcularTasaMutualTotal,
  getTasaSIS,
  getTramoReformaPrevisional,
  periodoPosteriorAUltimaTasaVerificada,
  periodoSisPosteriorAVerificado,
  periodoSisSinVerificar,
  SIS_VERIFICADO_HASTA,
  sisIncluidoEnReforma,
} from "../previredIndicadores";

const TOTALES_OFICIALES: ReadonlyArray<[string, number, number]> = [
  // desdePeriodo, total, cuenta individual
  ["2025-08", 0.01, 0.001],
  ["2026-08", 0.035, 0.001],
  ["2027-08", 0.0425, 0.0025],
  ["2028-08", 0.05, 0.01],
  ["2029-08", 0.057, 0.017],
  ["2030-08", 0.064, 0.024],
  ["2031-08", 0.071, 0.031],
  ["2032-08", 0.078, 0.038],
  ["2033-08", 0.085, 0.045],
];

describe("calendario de la reforma: totales por escalón (Subsecretaría de Previsión Social)", () => {
  it.each(TOTALES_OFICIALES)("desde %s el total es %f", (desde, total, ci) => {
    const t = getTramoReformaPrevisional(desde)!;
    expect(t.desdePeriodo).toBe(desde);
    expect(t.capitalizacionIndividual + t.rentabilidadProtegida + t.seguroSocial).toBeCloseTo(total, 9);
    expect(t.capitalizacionIndividual).toBeCloseTo(ci, 9);
  });

  it("la tabla está ordenada del más nuevo al más antiguo y sin duplicados", () => {
    const periodos = REFORMA_TASAS_POR_PERIODO.map((t) => t.desdePeriodo);
    expect([...periodos].sort().reverse()).toEqual(periodos);
    expect(new Set(periodos).size).toBe(periodos.length);
  });

  it("cada escalón rige desde AGOSTO: el mes anterior sigue en el tramo anterior (límites)", () => {
    const antes = ["2025-07", "2026-07", "2027-07", "2028-07", "2029-07", "2030-07", "2031-07", "2032-07", "2033-07"];
    const totalAntes = [0, 0.01, 0.035, 0.0425, 0.05, 0.057, 0.064, 0.071, 0.078];
    antes.forEach((p, i) => {
      const t = getTramoReformaPrevisional(p);
      const total = t ? t.capitalizacionIndividual + t.rentabilidadProtegida + t.seguroSocial : 0;
      expect(total, p).toBeCloseTo(totalAntes[i], 9);
    });
  });

  it("más allá de 2033 se mantiene 8,5 %", () => {
    expect(calcularAporteReformaEmpleador(1_000_000, "2040-01").total).toBe(85_000);
  });

  it("la fecha de vigencia del escalón es agosto de 2027, no julio", () => {
    expect(calcularAporteReformaEmpleador(1_000_000, "2027-07").total).toBe(35_000);
    expect(calcularAporteReformaEmpleador(1_000_000, "2027-08").total).toBe(42_500);
  });

  it("períodos inválidos no aplican reforma", () => {
    expect(getTramoReformaPrevisional("")).toBeNull();
    expect(calcularAporteReformaEmpleador(1_000_000, "2026-8").total).toBe(0);
  });

  it("la verificación llega hasta jul-2029; desde ago-2029 queda marcado como posible cambio", () => {
    expect(REFORMA_VERIFICADA_HASTA_PERIODO).toBe("2029-07");
    expect(REFORMA_CALENDARIO_PODRIA_CAMBIAR_DESDE).toBe("2029-08");
    expect(periodoPosteriorAUltimaTasaVerificada("2029-07")).toBe(false);
    expect(periodoPosteriorAUltimaTasaVerificada("2029-08")).toBe(true);
  });
});

describe("calcularAporteReformaEmpleador — redondeos y topes", () => {
  it("1 % (ago-2025): 0,1 % + 0,9 % sobre 1.000.000", () => {
    expect(calcularAporteReformaEmpleador(1_000_000, "2026-03")).toMatchObject({
      capitalizacionIndividual: 1_000,
      rentabilidadProtegida: 9_000,
      seguroSocial: 0,
      total: 10_000,
    });
  });

  it("4,25 % (ago-2027) sobre 1.000.000", () => {
    expect(calcularAporteReformaEmpleador(1_000_000, "2027-09")).toMatchObject({
      capitalizacionIndividual: 2_500,
      rentabilidadProtegida: 15_000,
      seguroSocial: 25_000,
      total: 42_500,
    });
  });

  it("los componentes siempre suman el total, sea cual sea la base y el escalón", () => {
    for (const [desde] of TOTALES_OFICIALES) {
      for (const base of [1, 333_333, 987_654, 2_999_999, 5_543_200]) {
        const r = calcularAporteReformaEmpleador(base, desde);
        expect(r.capitalizacionIndividual + r.rentabilidadProtegida + r.seguroSocial, `${desde}/${base}`).toBe(r.total);
      }
    }
  });

  it("base cero, negativa o NaN: 0", () => {
    expect(calcularAporteReformaEmpleador(0, "2027-09").total).toBe(0);
    expect(calcularAporteReformaEmpleador(-5, "2027-09").total).toBe(0);
    expect(calcularAporteReformaEmpleador(Number.NaN, "2027-09").total).toBe(0);
  });
});

describe("SIS por período", () => {
  it("1,79 % desde las remuneraciones de noviembre 2026 y 1,78 % en octubre", () => {
    expect(getTasaSIS("2026-11")).toBe(0.0179);
    expect(getTasaSIS("2026-12")).toBe(0.0179);
    expect(getTasaSIS("2027-06")).toBe(0.0179);
    expect(getTasaSIS("2026-10")).toBe(0.0178);
  });

  it("antes de octubre 2026 aplica 1,78 % pero declara que no está verificado", () => {
    expect(getTasaSIS("2026-03")).toBe(0.0178);
    expect(periodoSisSinVerificar("2026-09")).toBe(true);
    expect(periodoSisSinVerificar(SIS_HISTORIAL_VERIFICADO_DESDE)).toBe(false);
    expect(periodoSisSinVerificar("2026-12")).toBe(false);
  });

  it("sin período o con período inválido devuelve la tasa vigente", () => {
    expect(getTasaSIS()).toBe(0.0179);
    expect(getTasaSIS("xx")).toBe(0.0179);
  });

  it("tabla ordenada del más nuevo al más antiguo", () => {
    const p = TASAS_SIS_POR_PERIODO.map((t) => t.desdePeriodo);
    expect([...p].sort().reverse()).toEqual(p);
  });

  it("el SIS está dentro del 3,5 % desde agosto de 2026 y NO antes", () => {
    expect(sisIncluidoEnReforma("2025-07")).toBe(false);
    expect(sisIncluidoEnReforma("2025-08")).toBe(false);
    expect(sisIncluidoEnReforma("2026-07")).toBe(false);
    expect(sisIncluidoEnReforma("2026-08")).toBe(true);
    expect(sisIncluidoEnReforma("2033-08")).toBe(true);
  });
});

describe("tope de la tasa adicional de la mutual (Ley 16.744)", () => {
  it("DS 110 hasta 3,4 % y DS 67 hasta 6,8 %; el tope conjunto es la suma y está marcado por verificar", () => {
    expect(TASA_MUTUAL_ADICIONAL_TOPE_DS110).toBe(0.034);
    expect(TASA_MUTUAL_ADICIONAL_TOPE_DS67).toBe(0.068);
    expect(TASA_MUTUAL_ADICIONAL_TOPE).toBeCloseTo(0.102, 9);
    expect(VERIFICAR_TASA_MUTUAL_ADICIONAL_TOPE_CONJUNTO).toBe(true);
  });

  it("la tasa total es básica + adicional", () => {
    expect(calcularTasaMutualTotal(0)).toBeCloseTo(0.0093, 9);
    expect(calcularTasaMutualTotal(0.017)).toBeCloseTo(0.0263, 9);
  });
});

describe("SIS: confirmado por Previred solo hasta ene-2027", () => {
  it("la constante marca el último período confirmado", () => {
    expect(SIS_VERIFICADO_HASTA).toBe("2027-01");
  });

  it("nov-2026 a ene-2027 están dentro de lo confirmado; febrero 2027 en adelante no", () => {
    expect(periodoSisPosteriorAVerificado("2026-11")).toBe(false);
    expect(periodoSisPosteriorAVerificado("2027-01")).toBe(false);
    expect(periodoSisPosteriorAVerificado("2027-02")).toBe(true);
    expect(periodoSisPosteriorAVerificado("2028-01")).toBe(true);
  });

  it("períodos mal formados no disparan el aviso", () => {
    expect(periodoSisPosteriorAVerificado("")).toBe(false);
    expect(periodoSisPosteriorAVerificado("2027-2")).toBe(false);
  });

  it("el valor no cambia: febrero 2027 sigue usando 1,79 % (solo se avisa)", () => {
    expect(getTasaSIS("2027-02")).toBe(0.0179);
  });
});
