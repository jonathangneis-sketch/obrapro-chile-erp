import { describe, expect, it } from "vitest";
import {
  esDestinoFlujoEdp,
  motivoAnulacionEdpInvalida,
  motivoTransicionEdpInvalida,
  ROLES_AVANZAR_FLUJO_EDP,
} from "../flujoEdp";

describe("motivoTransicionEdpInvalida", () => {
  it("permite borrador -> enviado y borrador/enviado -> aprobado_mandante", () => {
    expect(motivoTransicionEdpInvalida("borrador", "enviado")).toBeNull();
    expect(motivoTransicionEdpInvalida(undefined, "enviado")).toBeNull();
    expect(motivoTransicionEdpInvalida("borrador", "aprobado_mandante")).toBeNull();
    expect(motivoTransicionEdpInvalida("enviado", "aprobado_mandante")).toBeNull();
  });

  it("rechaza cualquier otro origen", () => {
    for (const o of ["aprobado_mandante", "facturado", "pagado", "otro"]) {
      expect(motivoTransicionEdpInvalida(o, "aprobado_mandante")).not.toBeNull();
      expect(motivoTransicionEdpInvalida(o, "enviado")).not.toBeNull();
    }
    expect(motivoTransicionEdpInvalida("enviado", "enviado")).not.toBeNull();
  });

  it("solo reconoce enviado y aprobado_mandante como destino", () => {
    expect(esDestinoFlujoEdp("enviado")).toBe(true);
    expect(esDestinoFlujoEdp("aprobado_mandante")).toBe(true);
    expect(esDestinoFlujoEdp("facturado")).toBe(false);
    expect(esDestinoFlujoEdp(undefined)).toBe(false);
  });

  it("los roles habilitados excluyen cliente, ITO, subcontratista y bodega", () => {
    for (const r of ["CLIENTE", "ITO", "SUBCONTRATISTA", "BODEGUERO", "RRHH"]) {
      expect(ROLES_AVANZAR_FLUJO_EDP as readonly string[]).not.toContain(r);
    }
  });
});

describe("motivoAnulacionEdpInvalida (ene-2027)", () => {
  const motivo = "Cantidades mal ingresadas en la partida 3.2";
  it("permite anular en Borrador o Enviado con un motivo", () => {
    expect(motivoAnulacionEdpInvalida("borrador", motivo)).toBeNull();
    expect(motivoAnulacionEdpInvalida(undefined, motivo)).toBeNull();
    expect(motivoAnulacionEdpInvalida("enviado", motivo)).toBeNull();
  });
  it("no anula lo aprobado, facturado, pagado ni ya anulado", () => {
    for (const estado of ["aprobado_mandante", "facturado", "pagado", "anulado"]) {
      expect(motivoAnulacionEdpInvalida(estado, motivo)).toMatch(/Borrador o Enviado/);
    }
  });
  it("exige un motivo de al menos 10 caracteres", () => {
    expect(motivoAnulacionEdpInvalida("borrador", "error")).toMatch(/motivo/);
    expect(motivoAnulacionEdpInvalida("borrador", "   ")).toMatch(/motivo/);
    expect(motivoAnulacionEdpInvalida("borrador", undefined)).toMatch(/motivo/);
    expect(motivoAnulacionEdpInvalida("borrador", "x".repeat(501))).toMatch(/500/);
  });
});
