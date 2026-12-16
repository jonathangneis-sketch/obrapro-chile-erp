/**
 * Tests — Costo total empleador de una liquidación. Valores verificados con
 * un script Node independiente antes de fijarlos aquí (mismo criterio que
 * el resto de los tests de dominio HR).
 */
import { describe, it, expect } from "vitest";
import {
  calcularCostoEmpleador,
  costoTotalEmpleadorNormalizado,
  sisContadoDeMas,
  sisPagadoAparte,
  totalLeyesSocialesNormalizado,
} from "../costoEmpleador";
import {
  TASA_SIS_EMPLEADOR,
  getTasaSIS,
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
    expect(r.tasaSIS).toBe(TASA_SIS_EMPLEADOR);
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
    // El 3,5 % YA incluye el SIS (27.634): el total NO lo suma otra vez.
    // 40.829 (mutual) + 37.259 (AFC) + 54.335 (reforma) = 132.423.
    expect(r.sisIncluidoEnReforma).toBe(true);
    expect(r.totalLeyesSocialesEmpleador).toBe(132_423);
    expect(r.costoTotalEmpleador).toBe(1_684_871);
  });

  it("calendario de la Ley 21.735: nada antes de ago-2025, 1 % hasta jul-2026 y 3,5 % desde ago-2026", () => {
    const calc = (periodo: string) =>
      calcularCostoEmpleador({
        totalImponible: 1_000_000,
        totalNoImponible: 0,
        tipoContrato: "indefinido",
        periodo,
      });
    const antes = calc("2025-07");
    const primero = calc("2025-08");
    const ultimoDelPrimero = calc("2026-07");
    const despues = calc("2026-08");
    expect(antes.reformaPrevisional.total).toBe(0);
    expect(primero.reformaPrevisional.total).toBe(10_000);
    expect(ultimoDelPrimero.reformaPrevisional.total).toBe(10_000);
    expect(despues.reformaPrevisional.total).toBe(35_000);
    // Hasta jul-2026 el SIS se paga APARTE (1,78 %: tasa anterior a nov-2026);
    // desde ago-2026 ya viene dentro del 3,5 %.
    expect(ultimoDelPrimero.sisIncluidoEnReforma).toBe(false);
    expect(ultimoDelPrimero.sis).toBe(17_800);
    expect(ultimoDelPrimero.totalLeyesSocialesEmpleador).toBe(17_800 + 9_300 + 24_000 + 10_000);
    expect(despues.sisIncluidoEnReforma).toBe(true);
    expect(despues.totalLeyesSocialesEmpleador).toBe(9_300 + 24_000 + 35_000);
  });

  it("desde ago-2026 el SIS no se cuenta dos veces: el costo sube solo (reforma - SIS) respecto de antes", () => {
    const base = { totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido" as const };
    const nov = calcularCostoEmpleador({ ...base, periodo: "2026-11" });
    // SIS 1,79 % desde rem. noviembre 2026; el 3,5 % lo contiene.
    expect(nov.tasaSIS).toBe(0.0179);
    expect(nov.sis).toBe(17_900);
    expect(nov.sisIncluidoEnReforma).toBe(true);
    // Sin la corrección: 17.900 + 9.300 + 24.000 + 35.000 = 86.200.
    expect(nov.totalLeyesSocialesEmpleador).toBe(68_300);
    expect(nov.costoTotalEmpleador).toBe(1_068_300);
  });

  it("escalón de agosto 2027 (4,25 %) y siguientes, con el SIS siempre dentro", () => {
    const calc = (periodo: string) =>
      calcularCostoEmpleador({
        totalImponible: 1_000_000,
        totalNoImponible: 0,
        tipoContrato: "indefinido",
        periodo,
      });
    expect(calc("2027-07").reformaPrevisional.total).toBe(35_000);
    expect(calc("2027-08").reformaPrevisional.total).toBe(42_500);
    expect(calc("2028-08").reformaPrevisional.total).toBe(50_000);
    expect(calc("2033-08").reformaPrevisional.total).toBe(85_000);
    expect(calc("2040-01").reformaPrevisional.total).toBe(85_000);
    expect(calc("2027-08").sisIncluidoEnReforma).toBe(true);
  });

  it("regla de 11 años: el empleador paga solo 0,8 % de cesantía (indefinido)", () => {
    const base = { totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido" as const, periodo: "2026-11" };
    const normal = calcularCostoEmpleador(base);
    const once = calcularCostoEmpleador({ ...base, cumpleOnceAniosCesantia: true });
    expect(normal.afcEmpleador).toBe(24_000);
    expect(once.afcEmpleador).toBe(8_000);
    expect(normal.totalLeyesSocialesEmpleador - once.totalLeyesSocialesEmpleador).toBe(16_000);
  });

  it("la regla de 11 años no cambia el plazo fijo ni la obra o faena (3 %)", () => {
    for (const tipoContrato of ["plazo_fijo", "por_faena"] as const) {
      const r = calcularCostoEmpleador({
        totalImponible: 1_000_000,
        totalNoImponible: 0,
        tipoContrato,
        periodo: "2026-11",
        cumpleOnceAniosCesantia: true,
      });
      expect(r.afcEmpleador).toBe(30_000);
    }
  });

  it("con 11 años y sueldo sobre el tope de cesantía, el 0,8 % se aplica sobre la renta topada", () => {
    // 135,2 UF x $41.000 = $5.543.200.
    const r = calcularCostoEmpleador({
      totalImponible: 8_000_000,
      totalNoImponible: 0,
      tipoContrato: "indefinido",
      valorUF: 41_000,
      periodo: "2026-11",
      cumpleOnceAniosCesantia: true,
    });
    expect(r.afcEmpleador).toBe(Math.round(5_543_200 * 0.008));
  });

  it("sisPagadoAparte decide por el período, también para liquidaciones guardadas sin la marca", () => {
    expect(sisPagadoAparte("2026-07", 17_800)).toBe(17_800);
    expect(sisPagadoAparte("2026-08", 17_800)).toBe(0);
    expect(sisPagadoAparte("2027-03", 17_900)).toBe(0);
    expect(sisPagadoAparte("2026-08", 0)).toBe(0);
    expect(sisPagadoAparte(undefined, 17_800)).toBe(17_800);
    expect(sisPagadoAparte("2026-08", undefined)).toBe(0);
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
    expect(conTope.sis).toBe(Math.round(3_690_000 * getTasaSIS("2026-09")));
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
    expect(r.sis).toBe(Math.round(3_690_000 * getTasaSIS("2026-09")));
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

describe("normalización de liquidaciones guardadas con el SIS doble (ago-dic 2026)", () => {
  // Snapshot tal como se guardó en 2026-09: SIS aparte + 3,5 % completo.
  const legado = {
    sueldoBruto: 1_000_000,
    sis: 17_800,
    mutual: 9_300,
    tasaMutualTotal: 0.0093,
    afcEmpleador: 24_000,
    ccaf: 0,
    reformaPrevisional: { capitalizacionIndividual: 1_000, rentabilidadProtegida: 9_000, seguroSocial: 25_000, total: 35_000, tasaTotal: 0.035 },
    totalLeyesSocialesEmpleador: 17_800 + 9_300 + 24_000 + 35_000,
    costoTotalEmpleador: 1_086_100,
  };

  it("resta el SIS que quedó contado dos veces", () => {
    expect(sisContadoDeMas("2026-09", legado)).toBe(17_800);
    expect(totalLeyesSocialesNormalizado("2026-09", legado)).toBe(68_300);
    expect(costoTotalEmpleadorNormalizado("2026-09", legado)).toBe(1_068_300);
  });

  it("coincide con lo que calcula hoy el motor para ese mismo imponible", () => {
    const hoy = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido", periodo: "2026-09" });
    expect(totalLeyesSocialesNormalizado("2026-09", legado)).toBe(hoy.totalLeyesSocialesEmpleador);
    expect(costoTotalEmpleadorNormalizado("2026-09", legado)).toBe(hoy.costoTotalEmpleador);
  });

  it("las emitidas con la corrección (marca sisIncluidoEnReforma) no se tocan otra vez", () => {
    const nuevo = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido", periodo: "2026-11" });
    expect(sisContadoDeMas("2026-11", nuevo)).toBe(0);
    expect(totalLeyesSocialesNormalizado("2026-11", nuevo)).toBe(nuevo.totalLeyesSocialesEmpleador);
    expect(costoTotalEmpleadorNormalizado("2026-11", nuevo)).toBe(nuevo.costoTotalEmpleador);
  });

  it("antes de agosto 2026 el SIS va aparte y no se resta", () => {
    const julio = { ...legado, reformaPrevisional: { ...legado.reformaPrevisional, total: 10_000 }, totalLeyesSocialesEmpleador: 61_100 };
    expect(sisContadoDeMas("2026-07", julio)).toBe(0);
    expect(totalLeyesSocialesNormalizado("2026-07", julio)).toBe(61_100);
  });

  it("un snapshot de ago-sep 2026 guardado SIN reforma no cuenta el SIS dos veces: no se resta", () => {
    const sinReforma = { ...legado, reformaPrevisional: { ...legado.reformaPrevisional, total: 0 }, totalLeyesSocialesEmpleador: 51_100 };
    expect(sisContadoDeMas("2026-08", sinReforma)).toBe(0);
    expect(totalLeyesSocialesNormalizado("2026-08", sinReforma)).toBe(51_100);
  });

  it("sin costo, sin SIS o sin período no revienta", () => {
    expect(sisContadoDeMas("2026-09", undefined)).toBe(0);
    expect(totalLeyesSocialesNormalizado("2026-09", undefined)).toBe(0);
    expect(costoTotalEmpleadorNormalizado("2026-09", undefined)).toBeUndefined();
    expect(sisContadoDeMas("2026-09", { ...legado, sis: 0 })).toBe(0);
    expect(sisContadoDeMas(undefined, legado)).toBe(0);
  });
});
