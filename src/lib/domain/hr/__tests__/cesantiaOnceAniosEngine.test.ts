/**
 * Regla de los 11 años del seguro de cesantía (Ley 19.728, art. 9): cumplidos
 * 11 años de relación laboral el trabajador deja de cotizar y el empleador
 * sigue con 0,8 % (Fondo de Cesantía Solidario). Previred indicadores nov-2026.
 */
import { describe, it, expect } from "vitest";
import { calcularLiquidacionCompleta } from "../liquidacionEngine";
import {
  getTasaAFP,
  getTasaCesantiaEmpleador,
  getTasaCesantiaTrabajador,
  TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS,
  TASA_CESANTIA_TRABAJADOR_ONCE_ANIOS,
} from "../previredIndicadores";

const AFP = getTasaAFP("Habitat")!;
const base = {
  sueldoBase: 1_000_000,
  diasTrabajados: 30,
  horasExtras: 0,
  tasaAFP: AFP,
  valorUF: 40_000,
  utmVigente: 72_802,
  periodo: "2026-12",
  jornadaSemanalHoras: 42,
};

describe("tasas de cesantía con la regla de 11 años", () => {
  it("indefinido con 11 años: trabajador 0 %, empleador 0,8 %", () => {
    expect(TASA_CESANTIA_TRABAJADOR_ONCE_ANIOS).toBe(0);
    expect(TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS).toBe(0.008);
    expect(getTasaCesantiaTrabajador("indefinido", { cumpleOnceAnios: true })).toBe(0);
    expect(getTasaCesantiaEmpleador("indefinido", { cumpleOnceAnios: true })).toBe(0.008);
  });

  it("sin la marca, las tasas son las normales (0,6 % / 2,4 %)", () => {
    expect(getTasaCesantiaTrabajador("indefinido")).toBe(0.006);
    expect(getTasaCesantiaEmpleador("indefinido")).toBe(0.024);
    expect(getTasaCesantiaTrabajador("indefinido", { cumpleOnceAnios: false })).toBe(0.006);
  });

  it("plazo fijo y obra o faena no cambian con la marca", () => {
    for (const tipo of ["plazo_fijo", "por_faena", "subcontrato"] as const) {
      expect(getTasaCesantiaTrabajador(tipo, { cumpleOnceAnios: true })).toBe(0);
      expect(getTasaCesantiaEmpleador(tipo, { cumpleOnceAnios: true })).toBe(0.03);
    }
  });
});

describe("calcularLiquidacionCompleta — 11 años de servicio", () => {
  const sinFecha = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido" });
  const nuevo = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: "2024-03-01" });
  const diezAnios = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: "2016-01-01" });
  const onceAnios = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: "2015-12-01" });
  const veinteAnios = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: "2006-02-10" });

  it("con menos de 11 años el trabajador descuenta 0,6 % de la base AFC", () => {
    expect(nuevo.tasaCesantiaTrabajador).toBe(0.006);
    expect(nuevo.descuentoSeguroCesantia).toBe(Math.round(nuevo.baseCotizableAFC * 0.006));
    expect(nuevo.cesantiaOnceAnios).toEqual({ estado: "no_aplica", anios: 2 });
    expect(nuevo.costoEmpleador.afcEmpleador).toBe(Math.round(nuevo.baseCotizableAFC * 0.024));
  });

  it("límite: 10 años (cumple los 11 el mes siguiente) todavía cotiza", () => {
    expect(diezAnios.cesantiaOnceAnios?.anios).toBe(10);
    expect(diezAnios.descuentoSeguroCesantia).toBeGreaterThan(0);
  });

  it("límite: justo 11 años al primer día del período deja de cotizar", () => {
    expect(onceAnios.cesantiaOnceAnios).toEqual({ estado: "aplica", anios: 11 });
    expect(onceAnios.tasaCesantiaTrabajador).toBe(0);
    expect(onceAnios.descuentoSeguroCesantia).toBe(0);
    expect(onceAnios.costoEmpleador.afcEmpleador).toBe(Math.round(onceAnios.baseCotizableAFC * 0.008));
  });

  it("20 años: igual que 11 y el líquido sube lo que antes se descontaba", () => {
    expect(veinteAnios.descuentoSeguroCesantia).toBe(0);
    // El líquido sube, pero menos que el descuento eliminado: la cesantía del
    // trabajador rebaja la base del impuesto único, así que éste sube un poco.
    const alza = veinteAnios.alcanceLiquido - nuevo.alcanceLiquido;
    expect(alza).toBeGreaterThan(0);
    expect(alza).toBeLessThanOrEqual(nuevo.descuentoSeguroCesantia);
  });

  it("el empleador ahorra 1,6 puntos de la base AFC (2,4 % → 0,8 %)", () => {
    const dif = nuevo.costoEmpleador.afcEmpleador - onceAnios.costoEmpleador.afcEmpleador;
    expect(dif).toBe(Math.round(nuevo.baseCotizableAFC * 0.024) - Math.round(nuevo.baseCotizableAFC * 0.008));
  });

  it("sin fecha de ingreso no inventa: cotiza normal y avisa", () => {
    expect(sinFecha.cesantiaOnceAnios).toEqual({ estado: "sin_fecha", anios: null });
    expect(sinFecha.descuentoSeguroCesantia).toBe(nuevo.descuentoSeguroCesantia);
    expect(sinFecha.avisosLegales.map((a) => a.codigo)).toContain("cesantia_sin_fecha_ingreso");
    expect(nuevo.avisosLegales.map((a) => a.codigo)).not.toContain("cesantia_sin_fecha_ingreso");
  });

  it("el plazo fijo no usa la regla aunque la antigüedad sea mayor", () => {
    const pf = calcularLiquidacionCompleta({ ...base, tipoContrato: "plazo_fijo", fechaIngresoISO: "2000-01-01" });
    expect(pf.cesantiaOnceAnios).toBeNull();
    expect(pf.descuentoSeguroCesantia).toBe(0); // plazo fijo: trabajador no cotiza
    expect(pf.costoEmpleador.afcEmpleador).toBe(Math.round(pf.baseCotizableAFC * 0.03));
  });

  it("la misma antigüedad a distinto período cambia de lado el mes correcto", () => {
    const ingreso = "2015-12-15";
    const dic = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: ingreso, periodo: "2026-12" });
    const ene = calcularLiquidacionCompleta({ ...base, tipoContrato: "indefinido", fechaIngresoISO: ingreso, periodo: "2027-01" });
    expect(dic.cesantiaOnceAnios?.estado).toBe("no_aplica");
    expect(ene.cesantiaOnceAnios?.estado).toBe("aplica");
  });
});
