/**
 * Tests — Costo total empleador de una liquidación. Valores verificados con
 * un script Node independiente antes de fijarlos aquí (mismo criterio que
 * el resto de los tests de dominio HR).
 */
import { describe, it, expect } from "vitest";
import { calcularCostoEmpleador } from "../costoEmpleador";
import { TASA_SIS_EMPLEADOR, TASA_MUTUAL_BASICA, TASA_CCAF_ADMINISTRACION_REFERENCIAL } from "../previredIndicadores";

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
    expect(r.costoTotalEmpleador).toBe(r.sueldoBruto + r.totalLeyesSocialesEmpleador);
  });

  it("aplica la tasa adicional diferenciada de mutual (DS 67) sobre la básica", () => {
    const r = calcularCostoEmpleador({ totalImponible: 1_552_448, totalNoImponible: 0, tipoContrato: "indefinido", tasaMutualAdicional: 0.017 });
    expect(r.tasaMutualTotal).toBeCloseTo(0.0263, 6);
    expect(r.sis).toBe(25_150);
    expect(r.mutual).toBe(40_829);
    expect(r.afcEmpleador).toBe(37_259);
    expect(r.totalLeyesSocialesEmpleador).toBe(103_238);
    expect(r.costoTotalEmpleador).toBe(1_655_686);
  });

  it("aplica 3% de AFC empleador en contrato a plazo fijo (vs 2,4% indefinido)", () => {
    const indefinido = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido" });
    const plazoFijo = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "plazo_fijo" });
    expect(plazoFijo.afcEmpleador).toBeGreaterThan(indefinido.afcEmpleador);
    expect(plazoFijo.afcEmpleador).toBe(30_000);
  });

  it("suma CCAF solo si la empresa está afiliada", () => {
    const noAfiliada = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido", afiliadaCCAF: false });
    const afiliada = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido", afiliadaCCAF: true });
    expect(noAfiliada.ccaf).toBe(0);
    expect(afiliada.ccaf).toBe(Math.round(1_000_000 * TASA_CCAF_ADMINISTRACION_REFERENCIAL));
  });

  it("respeta una tasa CCAF personalizada distinta de la referencial", () => {
    const r = calcularCostoEmpleador({ totalImponible: 1_000_000, totalNoImponible: 0, tipoContrato: "indefinido", afiliadaCCAF: true, tasaCCAF: 0.01 });
    expect(r.ccaf).toBe(10_000);
  });

  it("nunca genera leyes sociales sobre haberes no imponibles", () => {
    const soloNoImponible = calcularCostoEmpleador({ totalImponible: 0, totalNoImponible: 500_000, tipoContrato: "indefinido" });
    expect(soloNoImponible.sis).toBe(0);
    expect(soloNoImponible.mutual).toBe(0);
    expect(soloNoImponible.afcEmpleador).toBe(0);
    expect(soloNoImponible.costoTotalEmpleador).toBe(500_000);
  });
});
