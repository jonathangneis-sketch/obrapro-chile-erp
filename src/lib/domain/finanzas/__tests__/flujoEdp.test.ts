import { describe, expect, it } from "vitest";
import {
  esDestinoFlujoEdp,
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
