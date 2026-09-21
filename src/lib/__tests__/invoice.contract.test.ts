import { describe, it, expect } from "vitest";
import { InvoiceCreateSchema, InvoiceResponseSchema } from "../schemas/finance";
import { calcularFactura } from "../finance/invoiceEngine";

describe("Finance Contract Tests (Front ↔ Back)", () => {
  it("debería validar que el Payload del frontend cumpe con el esquema", () => {
    const validFrontendPayload = {
      organizationId: "123e4567-e89b-12d3-a456-426614174000",
      montoNeto: 100000,
      tasaIva: 0.19,
      retencion: 0,
    };

    // Esto simula que cuando el frontend dispara el form, el DTO está correcto
    const parsed = InvoiceCreateSchema.parse(validFrontendPayload);
    expect(parsed.organizationId).toBe("123e4567-e89b-12d3-a456-426614174000");
    expect(parsed.montoNeto).toBe(100000);
  });

  it("debería validar que la respuesta del backend coincide con lo que el frontend espera renderizar", () => {
    // Calculamos usando el motor real (Backend)
    const rawResult = calcularFactura({
      montoNeto: 100000,
      tasaIva: 0.19,
      retencion: 0,
    });

    const mockResponseFromAPI = {
      id: "inv_abc123",
      organizationId: "123e4567-e89b-12d3-a456-426614174000",
      ...rawResult,
      estado: "EMITIDA",
      createdAt: new Date().toISOString(),
    };

    // Validamos que la salida del motor/API calza con el ResponseSchema que el Frontend pintará
    const parsed = InvoiceResponseSchema.parse(mockResponseFromAPI);
    expect(parsed.montoIva).toBe(19000);
    expect(parsed.montoTotal).toBe(119000);
  });

  it("debería rechazar UUIDs inválidos o montos negativos (Prevención IDOR/XSS)", () => {
    const invalidPayload = {
      organizationId: "tenant-123-malicioso", // No es UUID
      montoNeto: -500, // No puede ser negativo
      tasaIva: 0.19,
      retencion: 0,
    };

    const result = InvoiceCreateSchema.safeParse(invalidPayload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((e) => e.path.includes("organizationId")),
      ).toBe(true);
      expect(
        result.error.issues.some((e) => e.path.includes("montoNeto")),
      ).toBe(true);
    }
  });
});
