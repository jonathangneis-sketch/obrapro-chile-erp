import { describe, it, expect } from "vitest";
import { calcularFactura } from "../finance/invoiceEngine";

describe("Motor de Facturación (invoice.calc)", () => {
  it("debe calcular totales e IVA correctamente", () => {
    const input = {
      montoNeto: 100000,
      tasaIva: 0.19,
      retencion: 0,
    };

    const resultado = calcularFactura(input);

    expect(resultado.montoNeto).toBe(100000);
    expect(resultado.montoIva).toBe(19000);
    expect(resultado.montoTotal).toBe(119000);
  });

  it("debe aplicar retenciones correctamente (Boleta de Honorarios)", () => {
    const input = {
      montoNeto: 100000, // Bruto en este caso
      tasaIva: 0,
      retencion: 0.1375, // Retención 2024
    };

    const resultado = calcularFactura(input);

    expect(resultado.montoRetencion).toBe(13750);
    expect(resultado.montoTotal).toBe(86250); // Liquido a pagar
  });
});
