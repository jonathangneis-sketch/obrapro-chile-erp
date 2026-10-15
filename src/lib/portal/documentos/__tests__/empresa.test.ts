import { describe, expect, it } from "vitest";
import { esTipoEmpresaPortal, textoVigencia } from "../empresa";

describe("esTipoEmpresaPortal", () => {
  it("publica solo el reglamento interno y la póliza de la mutual (el F30 no es para el trabajador)", () => {
    expect(esTipoEmpresaPortal("riohs")).toBe(true);
    expect(esTipoEmpresaPortal("mutual")).toBe(true);
    for (const t of ["f30", "f30_general", "", null, undefined, 3, "RIOHS"]) expect(esTipoEmpresaPortal(t)).toBe(false);
  });
});

describe("textoVigencia", () => {
  const hoy = new Date("2026-10-15T15:00:00.000Z");
  it("dice hasta cuándo vale lo que declaró la empresa", () => {
    expect(textoVigencia("2027-03-01", hoy)).toBe("Vigente hasta el 1 de marzo de 2027");
    expect(textoVigencia("2026-10-15", hoy)).toBe("Vigente hasta el 15 de octubre de 2026");
  });
  it("avisa cuando venció y no escribe nada si no hay vencimiento", () => {
    expect(textoVigencia("2026-01-31", hoy)).toContain("Venció el 31 de enero de 2026");
    expect(textoVigencia(null, hoy)).toBeNull();
    expect(textoVigencia("basura", hoy)).toBeNull();
  });
});
