import { describe, it, expect } from "vitest";
import { motivoNoPagable } from "../liquidacionPago";

describe("motivoNoPagable", () => {
  it("permite pagar una liquidación emitida", () => {
    expect(motivoNoPagable({ estado: "emitida", emitidaEn: "2026-09-30T12:00:00.000Z" })).toBeNull();
    expect(motivoNoPagable({ estado: "emitida", pdfStoragePath: "organizaciones/o/liquidaciones/x.pdf" })).toBeNull();
  });

  it("rechaza un borrador: primero hay que emitir el documento oficial", () => {
    expect(motivoNoPagable({ estado: "borrador" })).toMatch(/emitirse/);
  });

  it("rechaza 'emitida' sin rastro de emisión real (marcada a mano sin PDF)", () => {
    expect(motivoNoPagable({ estado: "emitida" })).toMatch(/emitirse/);
  });

  it("no vuelve a pagar una ya pagada", () => {
    expect(motivoNoPagable({ estado: "pagada", emitidaEn: "2026-09-30T12:00:00.000Z" })).toMatch(/ya está marcada/);
  });

  it("rechaza una liquidación inexistente", () => {
    expect(motivoNoPagable(null)).toMatch(/no existe/);
    expect(motivoNoPagable(undefined)).toMatch(/no existe/);
  });
});
