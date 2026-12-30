import { describe, expect, it } from "vitest";
import {
  edpsVigentes,
  esDestinoFlujoEdp,
  esEdpAnulado,
  motivoAnulacionEdpInvalida,
  motivoTransicionEdpInvalida,
  ROLES_ANULAR_EDP,
  ROLES_AVANZAR_FLUJO_EDP,
  validarMotivoAnulacion,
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

describe("anulación de un EDP", () => {
  it("solo se anula en borrador (o sin estado) y enviado", () => {
    expect(motivoAnulacionEdpInvalida("borrador")).toBeNull();
    expect(motivoAnulacionEdpInvalida(undefined)).toBeNull();
    expect(motivoAnulacionEdpInvalida(null)).toBeNull();
    expect(motivoAnulacionEdpInvalida("enviado")).toBeNull();
    for (const estado of ["aprobado_mandante", "facturado", "pagado"]) {
      expect(motivoAnulacionEdpInvalida(estado)).toMatch(/nota de crédito/);
    }
    expect(motivoAnulacionEdpInvalida("anulado")).toBe("Este estado de pago ya está anulado.");
  });

  it("el motivo es obligatorio, de 5 a 500 caracteres sin contar espacios de los bordes", () => {
    expect(validarMotivoAnulacion("  Corte equivocado  ")).toBe("Corte equivocado");
    expect(validarMotivoAnulacion("abcde")).toBe("abcde");
    expect(validarMotivoAnulacion("z".repeat(500))).toHaveLength(500);
    for (const malo of ["", "    ", "abcd", " ab ", "z".repeat(501), undefined, null, 42]) {
      expect(() => validarMotivoAnulacion(malo)).toThrow(/motivo de la anulación/);
    }
  });

  it("los anulados quedan fuera de los totales", () => {
    const lista = [
      { id: "a", flujoEstado: "borrador" },
      { id: "b", flujoEstado: "anulado" },
      { id: "c" },
      { id: "d", flujoEstado: "facturado" },
    ];
    expect(edpsVigentes(lista).map((e) => e.id)).toEqual(["a", "c", "d"]);
    expect(esEdpAnulado({ flujoEstado: "anulado" })).toBe(true);
    expect(esEdpAnulado({})).toBe(false);
    expect(esEdpAnulado(null)).toBe(false);
  });

  it("anulan los mismos roles que envían y aprueban", () => {
    expect(ROLES_ANULAR_EDP).toEqual(ROLES_AVANZAR_FLUJO_EDP);
    expect(ROLES_ANULAR_EDP).not.toContain("CLIENTE");
    expect(ROLES_ANULAR_EDP).not.toContain("BODEGUERO");
  });
});
