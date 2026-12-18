import { describe, it, expect } from "vitest";
import {
  CLAVE_NO_COMERCIAL,
  claveLicenciaHandsontable,
  hayLicenciaComercialHandsontable,
} from "@/lib/config/licenciaHandsontable";

describe("licencia de Handsontable", () => {
  it("sin clave usa la no comercial y lo declara", () => {
    expect(claveLicenciaHandsontable(undefined)).toBe(CLAVE_NO_COMERCIAL);
    expect(claveLicenciaHandsontable("   ")).toBe(CLAVE_NO_COMERCIAL);
    expect(hayLicenciaComercialHandsontable(undefined)).toBe(false);
  });

  it("con clave comercial la usa tal cual (sin espacios) y lo declara", () => {
    expect(claveLicenciaHandsontable("  abcde-12345  ")).toBe("abcde-12345");
    expect(hayLicenciaComercialHandsontable("abcde-12345")).toBe(true);
  });
});
