/**
 * Costos indirectos de obra y gastos generales de la empresa: son conceptos
 * distintos, se calculan por línea (mensual, global, % CD), se agrupan por
 * separado y entran a la cascada del cierre en su lugar.
 */
import { describe, expect, it } from "vitest";
import {
  calcularCierreFinanciero,
  calcularDesglose,
  calcularLineaDesglose,
  CONFIGURACION_ECONOMICA_DEFAULT,
  ConfiguracionEconomicaError,
  plantillaDesglose,
  plazoEnMeses,
  validarConfiguracionEconomica,
  type ConfiguracionEconomica,
  type LineaDesglose,
} from "../index";

const CD = 100_000_000;
const linea = (l: Partial<LineaDesglose>): LineaDesglose => ({
  id: "x",
  grupo: "indirectos_obra",
  descripcion: "Línea",
  modo: "global",
  ...l,
});

describe("calcularLineaDesglose", () => {
  it("mensual: monto × cantidad × meses × dedicación", () => {
    const r = calcularLineaDesglose(
      linea({ modo: "mensual", monto: 2_000_000, cantidad: 2, meses: 12, dedicacionPct: 50 }),
      CD,
    );
    expect(r.total).toBe(24_000_000);
    expect(r.aviso).toBeUndefined();
  });

  it("mensual sin dedicación ni cantidad asume 100 % y 1 unidad", () => {
    expect(calcularLineaDesglose(linea({ modo: "mensual", monto: 1_000_000, meses: 3 }), CD).total).toBe(3_000_000);
  });

  it("global: monto × cantidad; % del CD", () => {
    expect(calcularLineaDesglose(linea({ monto: 500_000, cantidad: 3 }), CD).total).toBe(1_500_000);
    expect(calcularLineaDesglose(linea({ modo: "pct_cd", pct: 2.5 }), CD).total).toBe(2_500_000);
  });

  it("datos faltantes: queda en 0 con aviso, nunca un valor supuesto", () => {
    const sinMeses = calcularLineaDesglose(linea({ modo: "mensual", monto: 1_000_000, descripcion: "Bodeguero" }), CD);
    expect(sinMeses.total).toBe(0);
    expect(sinMeses.aviso).toMatch(/Bodeguero.*meses/);
    expect(calcularLineaDesglose(linea({ modo: "global" }), CD).aviso).toMatch(/monto/);
    expect(calcularLineaDesglose(linea({ modo: "pct_cd" }), CD).aviso).toMatch(/porcentaje/);
  });
});

describe("calcularDesglose: indirectos de obra ≠ gastos generales", () => {
  it("separa costos indirectos de obra de los gastos generales de la empresa", () => {
    const r = calcularDesglose(
      [
        linea({ id: "a", modo: "mensual", monto: 3_000_000, meses: 10 }),
        linea({ id: "b", grupo: "gg_garantias_seguros", monto: 1_000_000 }),
        linea({ id: "c", grupo: "gg_oficina_central", modo: "pct_cd", pct: 4 }),
      ],
      CD,
    );
    expect(r.costosIndirectos.total).toBe(30_000_000);
    expect(r.costosIndirectos.pctSobreCD).toBeCloseTo(30);
    expect(r.gastosGenerales.total).toBe(5_000_000);
    expect(r.gastosGenerales.grupos.map((g) => [g.grupo, g.total])).toEqual([
      ["gg_oficina_central", 4_000_000],
      ["gg_garantias_seguros", 1_000_000],
    ]);
  });

  it("con CD = 0 los % quedan en 0 (sin dividir por cero)", () => {
    const r = calcularDesglose([linea({ monto: 1_000 })], 0);
    expect(r.costosIndirectos.total).toBe(1_000);
    expect(r.costosIndirectos.pctSobreCD).toBe(0);
  });
});

describe("cierre financiero con desglose", () => {
  const cfg: ConfiguracionEconomica = {
    ...CONFIGURACION_ECONOMICA_DEFAULT,
    gastosGenerales: { pct: 12, base: "CD" },
    desgloseIndirectosYGG: [
      linea({ modo: "mensual", monto: 2_000_000, meses: 10 }), // CI 20M
      linea({ grupo: "gg_oficina_central", modo: "pct_cd", pct: 3 }), // GG 3M
    ],
  };

  it("CD → +CI = costo de obra → +GG; el % plano de GG se ignora", () => {
    const r = calcularCierreFinanciero(CD, cfg);
    expect(r.costosIndirectos.monto).toBe(20_000_000);
    expect(r.costosIndirectos.pct).toBe(20);
    expect(r.costoObra).toBe(120_000_000);
    expect(r.gastosGenerales.monto).toBe(3_000_000);
    expect(r.gastosGenerales.pct).toBe(3);
    // imprevistos 3% CD + utilidad 8% CD
    expect(r.subtotalNeto).toBe(100_000_000 + 20_000_000 + 3_000_000 + 3_000_000 + 8_000_000);
    expect(r.configuracionAplicada.desgloseIndirectosYGG).toHaveLength(2);
  });

  it("utilidad sobre el costo total incluye indirectos y GG", () => {
    const r = calcularCierreFinanciero(CD, { ...cfg, utilidad: { pct: 10, base: "CD_GG" } });
    expect(r.utilidad.montoBase).toBe(123_000_000);
    expect(r.utilidad.monto).toBe(12_300_000);
  });

  it("modo simple (sin desglose): indirectos en 0 y el % único va a GG", () => {
    const r = calcularCierreFinanciero(CD, CONFIGURACION_ECONOMICA_DEFAULT);
    expect(r.costosIndirectos.monto).toBe(0);
    expect(r.costoObra).toBe(CD);
    expect(r.gastosGenerales.monto).toBe(12_000_000);
    expect(r.desglose).toBeUndefined();
  });

  it("rechaza líneas inválidas al validar la configuración", () => {
    expect(() =>
      validarConfiguracionEconomica({ ...cfg, desgloseIndirectosYGG: [linea({ monto: -5 })] }),
    ).toThrow(ConfiguracionEconomicaError);
    expect(() =>
      validarConfiguracionEconomica({
        ...cfg,
        desgloseIndirectosYGG: [linea({ modo: "mensual", dedicacionPct: 150 })],
      }),
    ).toThrow(/dedicación/);
  });
});

describe("plantilla y plazo", () => {
  it("la plantilla no trae montos ni porcentajes y cubre indirectos y GG", () => {
    const p = plantillaDesglose(12);
    expect(p.every((l) => l.monto === undefined && l.pct === undefined)).toBe(true);
    expect(p.filter((l) => l.modo === "mensual").every((l) => l.meses === 12)).toBe(true);
    expect(new Set(p.map((l) => l.grupo))).toEqual(
      new Set(["indirectos_obra", "gg_oficina_central", "gg_garantias_seguros"]),
    );
    expect(new Set(p.map((l) => l.id)).size).toBe(p.length);
  });

  it("plazo en meses con un decimal; sin plazo válido → undefined", () => {
    expect(plazoEnMeses(365)).toBe(12.2);
    expect(plazoEnMeses(90)).toBe(3);
    expect(plazoEnMeses(0)).toBeUndefined();
    expect(plazoEnMeses(undefined)).toBeUndefined();
  });
});

describe("valorizarAvance (estado de pago)", () => {
  // Presupuesto: CD 100M; CI 20M; GG 3M; imprevistos 3M; utilidad 8M → neto 134M
  const cierre = calcularCierreFinanciero(CD, {
    ...CONFIGURACION_ECONOMICA_DEFAULT,
    desgloseIndirectosYGG: [
      linea({ modo: "mensual", monto: 2_000_000, meses: 10 }),
      linea({ grupo: "gg_oficina_central", modo: "pct_cd", pct: 3 }),
    ],
  });

  it("el avance se cobra a precio: CD más su parte de indirectos, GG, imprevistos y utilidad", async () => {
    const { valorizarAvance } = await import("../index");
    const v = valorizarAvance(25_000_000, cierre);
    expect(v.costoDirecto).toBe(25_000_000);
    expect(v.costosIndirectos).toBe(5_000_000);
    expect(v.gastosGenerales).toBe(750_000);
    expect(v.imprevistos).toBe(750_000);
    expect(v.utilidad).toBe(2_000_000);
    expect(v.neto).toBe(33_500_000);
    expect(v.factorVenta).toBeCloseTo(1.34);
  });

  it("con el 100 % ejecutado se cobra exactamente el precio neto del presupuesto", async () => {
    const { valorizarAvance } = await import("../index");
    expect(valorizarAvance(CD, cierre).neto).toBe(cierre.subtotalNeto);
  });

  it("presupuesto sin CD: no aplica recargo (factor 1)", async () => {
    const { valorizarAvance } = await import("../index");
    const v = valorizarAvance(1_000, calcularCierreFinanciero(0, CONFIGURACION_ECONOMICA_DEFAULT));
    expect(v.neto).toBe(1_000);
    expect(v.factorVenta).toBe(1);
  });
});
