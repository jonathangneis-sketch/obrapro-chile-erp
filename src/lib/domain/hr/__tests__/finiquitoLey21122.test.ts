/**
 * Tests — correcciones legales del finiquito (2026-10-08):
 *  - Art. 163: sin indemnización por años si el contrato no duró un año.
 *  - Ley 21.122 (Art. 163 inc. 3°): 2,5 días por mes en obra o faena.
 *  - Desahucio (161 inc. 2°): aviso previo sí, años de servicio no.
 *  - Feriado pendiente de años anteriores.
 *  - Plazo de la carta del Art. 162.
 */
import { describe, it, expect } from "vitest";
import {
  calcularAniosServicioIndemnizables,
  calcularFiniquitoSugerido,
  calcularIndemnizacionObraFaena,
  mesesParaObraFaena,
  plazoCartaAviso,
} from "../finiquitoCalculos";

describe("Art. 163: requisito de un año de contrato", () => {
  it("7 meses no dan indemnización por años de servicio", () => {
    expect(calcularAniosServicioIndemnizables(new Date(2026, 0, 1), new Date(2026, 7, 5))).toBe(0);
  });
  it("un año justo da 1 año", () => {
    expect(calcularAniosServicioIndemnizables(new Date(2025, 2, 10), new Date(2026, 2, 10))).toBe(1);
  });
  it("un día antes del año no da nada", () => {
    expect(calcularAniosServicioIndemnizables(new Date(2025, 2, 10), new Date(2026, 2, 9))).toBe(0);
  });
});

describe("Ley 21.122: indemnización por término de obra o faena", () => {
  it("cuenta la fracción superior a 15 días como mes", () => {
    // 1-mar-2024 → 20-nov-2024: 8 meses y 19 días → 9 meses.
    expect(mesesParaObraFaena(new Date(2024, 2, 1), new Date(2024, 10, 20))).toBe(9);
    // 1-mar-2024 → 10-nov-2024: 8 meses y 9 días → 8 meses.
    expect(mesesParaObraFaena(new Date(2024, 2, 1), new Date(2024, 10, 10))).toBe(8);
  });

  it("2,5 días de remuneración por mes", () => {
    const m = calcularIndemnizacionObraFaena(900_000, new Date(2024, 2, 1), new Date(2024, 10, 20), 39_000);
    expect(m).toBe(Math.round((900_000 / 30) * 2.5 * 9)); // 675.000
  });

  it("aplica el tope de 90 UF a la base", () => {
    const uf = 40_000;
    const m = calcularIndemnizacionObraFaena(10_000_000, new Date(2025, 0, 1), new Date(2026, 0, 1), uf);
    expect(m).toBe(Math.round(((90 * uf) / 30) * 2.5 * 12));
  });

  it("no corresponde si el contrato duró menos de un mes o es anterior a 2019", () => {
    expect(calcularIndemnizacionObraFaena(900_000, new Date(2026, 4, 1), new Date(2026, 4, 25), 39_000)).toBe(0);
    expect(calcularIndemnizacionObraFaena(900_000, new Date(2018, 5, 1), new Date(2026, 4, 25), 39_000)).toBe(0);
  });

  it("el finiquito sugerido la incluye solo para contratos por obra o faena con causal 159 N°5", () => {
    const base = {
      sueldoBase: 900_000,
      fechaIngreso: new Date(2025, 0, 6),
      fechaTermino: new Date(2026, 5, 30),
      valorUF: 39_000,
    };
    const faena = calcularFiniquitoSugerido({ ...base, causal: "159_5", tipoContrato: "por_faena" });
    expect(faena.indemnizacionObraFaena).toBeGreaterThan(0);
    expect(faena.indemnizacion).toBe(0);
    expect(faena.total).toBe(faena.indemnizacionObraFaena + faena.feriado);

    const plazoFijo = calcularFiniquitoSugerido({ ...base, causal: "159_5", tipoContrato: "plazo_fijo" });
    expect(plazoFijo.indemnizacionObraFaena).toBe(0);
  });
});

describe("Desahucio y feriado pendiente", () => {
  const comun = {
    sueldoBase: 2_000_000,
    fechaIngreso: new Date(2020, 0, 15),
    fechaTermino: new Date(2026, 6, 15),
    valorUF: 41_000,
  };

  it("161 inc. 2° paga aviso previo pero no años de servicio", () => {
    const r = calcularFiniquitoSugerido({ ...comun, causal: "161_2" });
    expect(r.aviso).toBeGreaterThan(0);
    expect(r.indemnizacion).toBe(0);
  });

  it("los días de feriado pendientes de años anteriores se suman al feriado", () => {
    const sin = calcularFiniquitoSugerido({ ...comun, causal: "159_2" });
    const con = calcularFiniquitoSugerido({ ...comun, causal: "159_2", diasFeriadoPendientes: 15 });
    expect(con.feriado).toBeGreaterThan(sin.feriado);
  });
});

describe("Carta de aviso (Art. 162)", () => {
  it("renuncia y mutuo acuerdo no llevan carta del empleador", () => {
    expect(plazoCartaAviso("159_2").requiere).toBe(false);
    expect(plazoCartaAviso("159_1").requiere).toBe(false);
  });
  it("3 días hábiles en general, 6 en caso fortuito, 30 días de anticipación en el 161", () => {
    expect(plazoCartaAviso("160_3").diasHabiles).toBe(3);
    expect(plazoCartaAviso("159_6").diasHabiles).toBe(6);
    expect(plazoCartaAviso("161").anticipacion30).toBe(true);
  });
});
