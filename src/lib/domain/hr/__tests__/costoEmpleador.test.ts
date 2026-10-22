/**
 * Tests — Costo total empleador de una liquidación. Valores verificados con
 * un script Node independiente antes de fijarlos aquí (mismo criterio que
 * el resto de los tests de dominio HR).
 */
import { describe, it, expect } from "vitest";
import { calcularCostoEmpleador } from "../costoEmpleador";
import {
  TASA_SIS_EMPLEADOR,
  TASA_MUTUAL_BASICA,
  TASA_CCAF_ADMINISTRACION_REFERENCIAL,
} from "../previredIndicadores";

describe("calcularCostoEmpleador", () => {
  it("calcula SIS + Mutual básica + AFC empleador (indefinido) sin tasa adicional ni CCAF", () => {
    const r = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 100_000,
      tipoContrato: "indefinido",
    });
    expect(r.sis).toBe(Math.round(1_000_000 * TASA_SIS_EMPLEADOR));
    expect(r.mutual).toBe(Math.round(1_000_000 * TASA_MUTUAL_BASICA));
    expect(r.afcEmpleador).toBe(Math.round(1_000_000 * 0.024));
    expect(r.ccaf).toBe(0);
    expect(r.sueldoBruto).toBe(1_100_000);
    expect(r.costoTotalEmpleador).toBe(
      r.sueldoBruto + r.totalLeyesSocialesEmpleador,
    );
  });

  it("aplica la tasa adicional diferenciada de mutual (DS 67) sobre la básica", () => {
    // `periodo` se fija explícitamente: sin él la función usa el mes en curso
    // y el test quedaría atado al reloj de quien lo corre.
    const r = calcularCostoEmpleador({
      totalImponible: 1_552_448,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      tasaMutualAdicional: 0.017,
      periodo: "2026-09",
    });
    expect(r.tasaMutualTotal).toBeCloseTo(0.0263, 6);
    expect(r.sis).toBe(27_634);
    expect(r.mutual).toBe(40_829);
    expect(r.afcEmpleador).toBe(37_259);
    // Ley 21.735: 0,1% + 0,9% + 2,5% = 3,5% del imponible.
    expect(r.reformaPrevisional.capitalizacionIndividual).toBe(1_552);
    expect(r.reformaPrevisional.rentabilidadProtegida).toBe(13_972);
    expect(r.reformaPrevisional.seguroSocial).toBe(38_811);
    expect(r.reformaPrevisional.total).toBe(54_335);
    expect(r.totalLeyesSocialesEmpleador).toBe(160_057);
    expect(r.costoTotalEmpleador).toBe(1_712_505);
  });

  it("no aplica la cotización de la Ley 21.735 en periodos anteriores a agosto 2026", () => {
    const antes = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      periodo: "2026-07",
    });
    const despues = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      periodo: "2026-08",
    });
    expect(antes.reformaPrevisional.total).toBe(0);
    expect(despues.reformaPrevisional.total).toBe(35_000);
    expect(
      despues.totalLeyesSocialesEmpleador - antes.totalLeyesSocialesEmpleador,
    ).toBe(35_000);
  });

  it("topa las cotizaciones del empleador en 90 UF cuando se informa el valor UF", () => {
    // 90 UF x $41.000 = $3.690.000. Un sueldo de $5.000.000 cotiza solo hasta el tope.
    const conTope = calcularCostoEmpleador({
      totalImponible: 5_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      valorUF: 41_000,
      periodo: "2026-09",
    });
    const sinTope = calcularCostoEmpleador({
      totalImponible: 5_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      periodo: "2026-09",
    });
    expect(conTope.sis).toBe(Math.round(3_690_000 * TASA_SIS_EMPLEADOR));
    expect(conTope.reformaPrevisional.total).toBe(
      Math.round(3_690_000 * 0.035),
    );
    expect(conTope.totalLeyesSocialesEmpleador).toBeLessThan(
      sinTope.totalLeyesSocialesEmpleador,
    );
  });

  it("el AFC del empleador usa su propio tope (135,2 UF), más alto que el de AFP", () => {
    // 135,2 UF x $41.000 = $5.543.200 — un sueldo de $5.000.000 no alcanza ese tope,
    // así que el AFC se calcula sobre el imponible completo aunque SIS sí esté topado.
    const r = calcularCostoEmpleador({
      totalImponible: 5_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      valorUF: 41_000,
      periodo: "2026-09",
    });
    expect(r.afcEmpleador).toBe(Math.round(5_000_000 * 0.024));
    expect(r.sis).toBe(Math.round(3_690_000 * TASA_SIS_EMPLEADOR));
  });

  it("aplica 3% de AFC empleador en contrato a plazo fijo (vs 2,4% indefinido)", () => {
    const indefinido = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
    });
    const plazoFijo = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "plazo_fijo",
    });
    expect(plazoFijo.afcEmpleador).toBeGreaterThan(indefinido.afcEmpleador);
    expect(plazoFijo.afcEmpleador).toBe(30_000);
  });

  it("la afiliación a CCAF no agrega costo legal al empleador (el 0,6% sale del 7% de salud)", () => {
    const noAfiliada = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      afiliadaCCAF: false,
    });
    const afiliada = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      afiliadaCCAF: true,
    });
    expect(noAfiliada.ccaf).toBe(0);
    expect(TASA_CCAF_ADMINISTRACION_REFERENCIAL).toBe(0);
    expect(afiliada.ccaf).toBe(0);
    expect(afiliada.costoTotalEmpleador).toBe(noAfiliada.costoTotalEmpleador);
  });

  it("suma un convenio CCAF pagado por la empresa solo si se informa la tasa", () => {
    const r = calcularCostoEmpleador({
      totalImponible: 1_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      afiliadaCCAF: true,
      tasaCCAF: 0.01,
    });
    expect(r.ccaf).toBe(10_000);
  });

  it("nunca genera leyes sociales sobre haberes no imponibles", () => {
    const soloNoImponible = calcularCostoEmpleador({
      totalImponible: 0,
      totalNoImponible: 500_000,
      tipoContrato: "indefinido",
    });
    expect(soloNoImponible.sis).toBe(0);
    expect(soloNoImponible.mutual).toBe(0);
    expect(soloNoImponible.afcEmpleador).toBe(0);
    expect(soloNoImponible.costoTotalEmpleador).toBe(500_000);
  });
});
