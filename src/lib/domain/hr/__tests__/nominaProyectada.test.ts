import { describe, expect, it } from "vitest";
import { proyectarNominaMensual } from "../nominaProyectada";
import { calcularCostoEmpleador } from "../costoEmpleador";

const costo = (imp: number, noImp = 0) =>
  calcularCostoEmpleador({ totalImponible: imp, totalNoImponible: noImp, tipoContrato: "indefinido" }).costoTotalEmpleador;

describe("proyectarNominaMensual", () => {
  it("sin trabajadores: cero", () => {
    expect(proyectarNominaMensual([], [])).toEqual({ totalMensual: 0, trabajadoresActivos: 0, sinSueldo: 0 });
  });

  it("sin liquidación usa el sueldo base", () => {
    const r = proyectarNominaMensual([{ id: "a", sueldoBase: 800000 }], []);
    expect(r.totalMensual).toBe(costo(800000));
    expect(r.sinSueldo).toBe(0);
  });

  it("usa la liquidación del periodo más reciente, no la primera que llegue", () => {
    const r = proyectarNominaMensual(
      [{ id: "a", sueldoBase: 100 }],
      [
        { trabajadorId: "a", periodo: "2026-09", totalImponible: 500000 },
        { trabajadorId: "a", periodo: "2026-10", totalImponible: 700000, totalNoImponible: 50000 },
        { trabajadorId: "a", periodo: "2026-08", totalImponible: 400000 },
      ],
    );
    expect(r.totalMensual).toBe(costo(700000, 50000));
  });

  it("cuenta como sin sueldo a quien no tiene liquidación ni sueldo base", () => {
    const r = proyectarNominaMensual([{ id: "a" }, { id: "b", sueldoBase: 0 }, { id: "c", sueldoBase: 600000 }], []);
    expect(r.sinSueldo).toBe(2);
    expect(r.trabajadoresActivos).toBe(3);
    expect(r.totalMensual).toBe(costo(600000));
  });

  it("ignora liquidaciones de quien no es trabajador activo", () => {
    const r = proyectarNominaMensual([{ id: "a", sueldoBase: 500000 }], [{ trabajadorId: "otro", periodo: "2026-10", totalImponible: 9999999 }]);
    expect(r.totalMensual).toBe(costo(500000));
  });

  it("suma a varios trabajadores", () => {
    const r = proyectarNominaMensual([{ id: "a", sueldoBase: 500000 }, { id: "b", sueldoBase: 700000 }], []);
    expect(r.totalMensual).toBe(costo(500000) + costo(700000));
  });
});
