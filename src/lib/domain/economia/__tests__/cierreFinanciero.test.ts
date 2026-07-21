/**
 * Tests — Motor unificado de cierre financiero (NCh 1156)
 * Verifica: cascada default sobre CD, bases configurables, IVA DL 825,
 * validación de configuración y redondeos de facturación.
 */
import { describe, it, expect } from "vitest";
import {
  calcularCierreFinanciero,
  aplicarLeyesSociales,
  validarConfiguracionEconomica,
  CONFIGURACION_ECONOMICA_DEFAULT,
  ConfiguracionEconomicaError,
  type ConfiguracionEconomica,
} from "../index";

const CFG = CONFIGURACION_ECONOMICA_DEFAULT;

describe("calcularCierreFinanciero — default NCh 1156 (todo sobre CD)", () => {
  it("calcula la cascada CD → GG 12% → Impr 3% → Util 8% → IVA 19%", () => {
    const r = calcularCierreFinanciero(10_000_000, CFG);
    expect(r.costoDirecto).toBe(10_000_000);
    expect(r.gastosGenerales.monto).toBe(1_200_000); // 12% CD
    expect(r.imprevistos.monto).toBe(300_000); // 3% CD
    expect(r.utilidad.monto).toBe(800_000); // 8% CD
    expect(r.subtotalNeto).toBe(12_300_000);
    expect(r.montoIva).toBe(2_337_000); // 19% DL 825
    expect(r.totalPresupuesto).toBe(14_637_000);
  });

  it("CD = 0 produce cierre en cero sin errores", () => {
    const r = calcularCierreFinanciero(0, CFG);
    expect(r.totalPresupuesto).toBe(0);
  });

  it("rechaza costo directo negativo o no finito", () => {
    expect(() => calcularCierreFinanciero(-1, CFG)).toThrow(
      ConfiguracionEconomicaError,
    );
    expect(() => calcularCierreFinanciero(NaN, CFG)).toThrow(
      ConfiguracionEconomicaError,
    );
  });

  it("guarda snapshot de la configuración aplicada (trazabilidad)", () => {
    const r = calcularCierreFinanciero(1_000_000, CFG);
    expect(r.configuracionAplicada.version).toBe(CFG.version);
    expect(r.configuracionAplicada.utilidad).toEqual(CFG.utilidad);
  });
});

describe("calcularCierreFinanciero — bases configurables por proyecto", () => {
  it("utilidad sobre CD+GG+Imprevistos cuando el mandante lo exige", () => {
    const cfg: ConfiguracionEconomica = {
      ...CFG,
      utilidad: { pct: 10, base: "CD_GG_IMPREVISTOS" },
    };
    const r = calcularCierreFinanciero(10_000_000, cfg);
    // base = 10M + 1.2M + 0.3M = 11.5M → utilidad 1.15M
    expect(r.utilidad.montoBase).toBe(11_500_000);
    expect(r.utilidad.monto).toBe(1_150_000);
    expect(r.subtotalNeto).toBe(12_650_000);
  });

  it("imprevistos sobre CD+GG", () => {
    const cfg: ConfiguracionEconomica = {
      ...CFG,
      imprevistos: { pct: 5, base: "CD_GG" },
    };
    const r = calcularCierreFinanciero(10_000_000, cfg);
    expect(r.imprevistos.montoBase).toBe(11_200_000);
    expect(r.imprevistos.monto).toBe(560_000);
  });

  it("IVA 0% (obra exenta) no agrega impuesto", () => {
    const r = calcularCierreFinanciero(10_000_000, { ...CFG, ivaPct: 0 });
    expect(r.montoIva).toBe(0);
    expect(r.totalPresupuesto).toBe(r.subtotalNeto);
  });
});

describe("validarConfiguracionEconomica — reglas de dominio", () => {
  it("acepta la configuración default", () => {
    expect(() => validarConfiguracionEconomica(CFG)).not.toThrow();
  });

  it("rechaza leyes sociales fuera de rango (CChC 20%–85%)", () => {
    expect(() =>
      validarConfiguracionEconomica({ ...CFG, leyesSocialesPct: 0.1 }),
    ).toThrow(/fuera de rango/);
    expect(() =>
      validarConfiguracionEconomica({ ...CFG, leyesSocialesPct: 0.9 }),
    ).toThrow(/fuera de rango/);
  });

  it("rechaza IVA distinto de 0 o 19 (DL 825)", () => {
    expect(() => validarConfiguracionEconomica({ ...CFG, ivaPct: 10 })).toThrow(
      /IVA/,
    );
  });

  it("exige razón de cambio (auditoría)", () => {
    expect(() =>
      validarConfiguracionEconomica({ ...CFG, razon: "  " }),
    ).toThrow(/razón/i);
  });

  it("rechaza porcentajes de cierre fuera de 0–60%", () => {
    expect(() =>
      validarConfiguracionEconomica({
        ...CFG,
        utilidad: { pct: 75, base: "CD" },
      }),
    ).toThrow(/fuera de rango/);
  });
});

describe("aplicarLeyesSociales — CT · DL 3.500 · Ley 16.744", () => {
  it("aplica el factor sobre el costo base de mano de obra", () => {
    expect(aplicarLeyesSociales(100_000, 0.65)).toBe(165_000);
  });
});
