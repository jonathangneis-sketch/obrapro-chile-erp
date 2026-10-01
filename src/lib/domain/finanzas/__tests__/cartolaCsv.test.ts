import { describe, it, expect } from "vitest";
import { parsearMontoCelda, parsearMontosCartola } from "../cartolaCsv";

describe("parsearMontoCelda", () => {
  it("lee miles con punto, signo y símbolo de moneda", () => {
    expect(parsearMontoCelda("1.234.567")).toBe(1_234_567);
    expect(parsearMontoCelda("$ 119.000")).toBe(119_000);
    expect(parsearMontoCelda("-250.000")).toBe(-250_000);
    expect(parsearMontoCelda("(250.000)")).toBe(-250_000);
    expect(parsearMontoCelda("250.000-")).toBe(-250_000);
    expect(parsearMontoCelda("\"1.000.000,00\"")).toBe(1_000_000);
  });

  it("lee enteros planos y decimales con punto", () => {
    expect(parsearMontoCelda("1190000")).toBe(1_190_000);
    expect(parsearMontoCelda("1234.50")).toBe(1235);
  });

  it("descarta fechas, textos y vacíos", () => {
    expect(parsearMontoCelda("2026-08-15")).toBeNull();
    expect(parsearMontoCelda("15-08-2026")).toBeNull();
    expect(parsearMontoCelda("15/08/2026")).toBeNull();
    expect(parsearMontoCelda("TRANSFERENCIA")).toBeNull();
    expect(parsearMontoCelda("")).toBeNull();
    expect(parsearMontoCelda("0")).toBeNull();
  });
});

describe("parsearMontosCartola", () => {
  it("devuelve todos los montos candidatos por línea y omite fecha y montos menores", () => {
    const csv = [
      "Fecha;Descripcion;Nro Doc;Cargo;Abono;Saldo",
      "15-08-2026;Pago proveedor;45;-1.190.000;;5.000.000",
      "16-08-2026;Transferencia cliente;46;;2.380.000;7.380.000",
    ].join("\n");
    const r = parsearMontosCartola(csv);
    expect(r).toEqual([[-1_190_000, 5_000_000], [2_380_000, 7_380_000]]);
  });
});
