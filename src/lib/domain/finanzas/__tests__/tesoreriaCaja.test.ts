import { describe, expect, it } from "vitest";
import { calzaMontoCartola, fechaMovimientoCaja } from "../tesoreriaCaja";

describe("fechaMovimientoCaja: la caja del mes se cuenta por fecha de pago", () => {
  it("usa la fecha de pago cuando existe (emitida en octubre, cobrada en noviembre = noviembre)", () => {
    const f = { fechaEmision: "2026-10-20", fechaPago: "2026-11-05" };
    expect(fechaMovimientoCaja(f).startsWith("2026-11")).toBe(true);
    expect(fechaMovimientoCaja(f).startsWith("2026-10")).toBe(false);
  });

  it("sin fecha de pago (registros antiguos) cae a la emisión", () => {
    expect(fechaMovimientoCaja({ fechaEmision: "2026-07-01" })).toBe("2026-07-01");
    expect(fechaMovimientoCaja({ fechaEmision: "2026-07-01", fechaPago: "" })).toBe("2026-07-01");
  });
});

describe("calzaMontoCartola: conciliación de cartola", () => {
  it("calza por el total de la factura", () => {
    expect(calzaMontoCartola({ tipo: "Emitida", monto: 119_000 }, 119_000)).toBe(true);
    expect(calzaMontoCartola({ tipo: "Recibida", monto: 50_000 }, 50_000)).toBe(true);
  });

  it("una factura de EDP calza también por su líquido (total menos retención)", () => {
    const f = { tipo: "Emitida", monto: 1_190_000, montoRetencionGarantia: 59_500 };
    expect(calzaMontoCartola(f, 1_130_500)).toBe(true);
    expect(calzaMontoCartola({ tipo: "Emitida", monto: 1_190_000, montoLiquidoCobro: 1_100_000 }, 1_100_000)).toBe(true);
  });

  it("no calza con un monto distinto", () => {
    expect(calzaMontoCartola({ tipo: "Emitida", monto: 119_000 }, 100_000)).toBe(false);
  });
});
