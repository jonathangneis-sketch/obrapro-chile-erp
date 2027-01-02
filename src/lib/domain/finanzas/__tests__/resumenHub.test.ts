import { describe, expect, it } from "vitest";
import { calcularResumenHub } from "../resumenHub";

const HOY = new Date(2026, 11, 29);

describe("calcularResumenHub: vencidas separa cobros y pagos", () => {
  it("no suma en un solo monto lo que te deben y lo que debes", () => {
    const r = calcularResumenHub(
      [
        { tipo: "Emitida", estado: "Pendiente", monto: 1_000_000, fechaVencimiento: "2026-12-01" },
        { tipo: "Emitida (Venta)", estado: "Pendiente", monto: 200_000, fechaVencimiento: "2026-11-01" },
        { tipo: "Recibida", estado: "Pendiente", monto: 700_000, fechaVencimiento: "2026-12-10" },
        { tipo: "Emitida", estado: "Pendiente", monto: 9_999, fechaVencimiento: "2027-01-30" }, // en plazo
        { tipo: "Recibida", estado: "Pagada", monto: 9_999, fechaVencimiento: "2026-01-01" }, // pagada
      ],
      HOY,
    );
    expect(r.vencidas).toBe(3);
    expect(r.montoVencidoCobro).toBe(1_200_000);
    expect(r.montoVencidoPago).toBe(700_000);
    expect(r.pendientesCobro).toBe(3);
    expect(r.pendientesPago).toBe(1);
  });

  it("ignora facturas sin tipo", () => {
    const r = calcularResumenHub([{ estado: "Pendiente", monto: 5, fechaVencimiento: "2026-01-01" }], HOY);
    expect(r).toMatchObject({ vencidas: 0, montoVencidoCobro: 0, montoVencidoPago: 0 });
  });
});
