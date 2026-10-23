import { describe, it, expect } from "vitest";
import { calcularLiquidacionCompleta } from "../domain/hr/liquidacionEngine";
import { TipoContratoCesantia } from "../domain/hr/previredIndicadores";

describe("Motor de Liquidaciones (salary.calc)", () => {
  it("debe calcular correctamente una liquidación base", () => {
    const input = {
      sueldoBase: 500000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: {
        clave: "modelo",
        nombre: "Modelo",
        tasaTotal: 0.1058,
        codigo: "34",
      },
      tipoContrato: "indefinido" as TipoContratoCesantia,
      valorUF: 38000,
      utmVigente: 66000,
      immMensual: 500000,
      jornadaSemanalHoras: 42,
      periodo: "2026-10",
    };

    const resultado = calcularLiquidacionCompleta(input);

    expect(resultado.sueldoBaseEfectivo).toBe(500000);
    expect(resultado.gratificacionLegal).toBe(125000); // 25% de 500k = 125k. (Tope es 4.75 IMM / 12 = 197916)
    expect(resultado.totalImponible).toBe(625000);

    // AFP Modelo: 625000 * 0.1058 = 66125
    expect(resultado.descuentoAFP.monto).toBe(66125);

    // Salud Legal 7%: 625000 * 0.07 = 43750
    expect(resultado.descuentoSalud.monto).toBe(43750);

    // Cesantia Indefinido Trabajador 0.6%: 625000 * 0.006 = 3750
    expect(resultado.descuentoSeguroCesantia).toBe(3750);

    // Tributable: 625000 - 66125 - 43750 - 3750 = 511375 (Exento de impuesto)
    expect(resultado.baseTributable).toBe(511375);
    expect(resultado.impuestoUnico).toBe(0);

    // Alcance Líquido: 625000 - (66125 + 43750 + 3750) = 511375
    expect(resultado.alcanceLiquido).toBe(511375);
  });
});
