import { describe, it, expect } from "vitest";
import { montoEnPalabras, periodoEnPalabras, fmtCLP, fmtFechaDoc, fechaLarga } from "../tokens";
import { empresaDocumentoDesdeOrganizacion } from "../empresaDocumento";

describe("montoEnPalabras", () => {
  it("escribe montos como en una liquidación", () => {
    expect(montoEnPalabras(1_207_709)).toBe("un millón doscientos siete mil setecientos nueve pesos");
    expect(montoEnPalabras(100)).toBe("cien pesos");
    expect(montoEnPalabras(121_000)).toBe("ciento veintiún mil pesos");
    expect(montoEnPalabras(2_000_000)).toBe("dos millones de pesos");
    expect(montoEnPalabras(1_000)).toBe("mil pesos");
    expect(montoEnPalabras(553_553)).toBe("quinientos cincuenta y tres mil quinientos cincuenta y tres pesos");
    expect(montoEnPalabras(0)).toBe("cero pesos");
  });
});

describe("formatos", () => {
  it("período, pesos y fechas", () => {
    expect(periodoEnPalabras("2026-10")).toBe("Octubre 2026");
    expect(fmtCLP(1207709)).toBe("$1.207.709");
    expect(fmtCLP(-5000)).toBe("-$5.000");
    expect(fmtFechaDoc("2026-11-02")).toBe("02-11-2026");
    // Medianoche UTC = fecha sin hora: no se corre al día anterior.
    expect(fmtFechaDoc("2026-11-02T00:00:00.000Z")).toBe("02-11-2026");
    // Firmado a las 22:15 del 30-12 en Chile (01:15 UTC del 31): es el 30-12.
    expect(fmtFechaDoc("2026-12-31T01:15:22.123Z")).toBe("30-12-2026");
    expect(fechaLarga("2026-10-08")).toBe("8 de octubre de 2026");
  });
});

describe("empresaDocumentoDesdeOrganizacion", () => {
  it("usa el logo procesado y descarta URLs que el PDF no puede dibujar", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(empresaDocumentoDesdeOrganizacion({ razonSocial: "X SpA", rut: "1-9", logoDocumento: png }).logo).toBe(png);
    expect(empresaDocumentoDesdeOrganizacion({ nombre: "X", logoDocumento: "https://x/logo.svg" }).logo).toBeUndefined();
    expect(empresaDocumentoDesdeOrganizacion(null).nombre).toBe("Empresa");
  });
});
