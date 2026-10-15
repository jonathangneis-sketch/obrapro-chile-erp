import { describe, expect, it } from "vitest";
import {
  capitalizar, etiquetaEstadoCivil, etiquetaJornada, etiquetaSalud, etiquetaTipoContrato, marcarTelefono,
} from "./formato";

describe("formato de la ficha", () => {
  it("capitalizar", () => {
    expect(capitalizar("CAPITAL")).toBe("Capital");
    expect(capitalizar("cuenta_rut")).toBe("Cuenta rut");
    expect(capitalizar(null)).toBe("");
    expect(capitalizar("  ")).toBe("");
  });
  it("etiquetas conocidas y desconocidas", () => {
    expect(etiquetaTipoContrato("por_faena")).toBe("Por obra o faena");
    expect(etiquetaTipoContrato("raro")).toBe("Raro");
    expect(etiquetaSalud("fonasa")).toBe("Fonasa");
    expect(etiquetaSalud("ISAPRE")).toBe("Isapre");
    expect(etiquetaEstadoCivil("conviviente_civil")).toBe("Conviviente civil");
    expect(etiquetaJornada("exenta")).toBe("Exenta de control horario");
    expect(etiquetaJornada(undefined)).toBe("");
  });
  it("marcarTelefono deja solo dígitos y +", () => {
    expect(marcarTelefono("+56 9 1234-5678")).toBe("+56912345678");
    expect(marcarTelefono("(2) 2345 6789")).toBe("223456789");
  });
});
