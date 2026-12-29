import { describe, expect, it } from "vitest";
import {
  esDominioReservado,
  parecidoACorreo,
  resolverDestinatarioRrhh,
  resolverDestinatarioRrhhConOrigen,
} from "../destinatarioRrhh";

describe("resolverDestinatarioRrhh", () => {
  it("prefiere emailRrhh, luego emailContacto, luego emailAdmin", () => {
    expect(resolverDestinatarioRrhh({ emailRrhh: "r@x.cl", emailContacto: "c@x.cl", emailAdmin: "a@x.cl" })).toBe("r@x.cl");
    expect(resolverDestinatarioRrhh({ emailContacto: "c@x.cl", emailAdmin: "a@x.cl" })).toBe("c@x.cl");
    expect(resolverDestinatarioRrhh({ emailAdmin: "a@x.cl" })).toBe("a@x.cl");
  });
  it("ignora vacíos, espacios, no-texto y valores sin forma de correo", () => {
    expect(resolverDestinatarioRrhh({ emailRrhh: "", emailContacto: "   ", emailAdmin: " a@x.cl " })).toBe("a@x.cl");
    expect(resolverDestinatarioRrhh({ emailRrhh: 5, emailContacto: "null", emailAdmin: "sin-arroba" })).toBeNull();
  });
  it("sin organización o sin correos devuelve null", () => {
    expect(resolverDestinatarioRrhh(undefined)).toBeNull();
    expect(resolverDestinatarioRrhh({})).toBeNull();
  });
  it("con origen: dice de qué campo salió el correo", () => {
    expect(resolverDestinatarioRrhhConOrigen({ emailRrhh: "r@x.cl", emailAdmin: "a@x.cl" })).toEqual({ email: "r@x.cl", origen: "emailRrhh" });
    expect(resolverDestinatarioRrhhConOrigen({ emailRrhh: "", emailContacto: " c@x.cl " })).toEqual({ email: "c@x.cl", origen: "emailContacto" });
    expect(resolverDestinatarioRrhhConOrigen({ emailAdmin: "a@x.cl" })).toEqual({ email: "a@x.cl", origen: "emailAdmin" });
    expect(resolverDestinatarioRrhhConOrigen({})).toBeNull();
  });
  it("salta correos de dominios reservados (example.com, .test) y pasa al siguiente", () => {
    // Caso real del 29-dic-2026: Resend rechazó el envío con "Invalid `to` field".
    expect(resolverDestinatarioRrhh({ emailRrhh: "rrhh@example.com", emailContacto: "c@x.cl" })).toBe("c@x.cl");
    expect(resolverDestinatarioRrhhConOrigen({ emailRrhh: "r@EXAMPLE.org", emailContacto: "c@demo.test", emailAdmin: "a@x.cl" })).toEqual({
      email: "a@x.cl",
      origen: "emailAdmin",
    });
    expect(resolverDestinatarioRrhh({ emailRrhh: "r@sub.example.net", emailContacto: "c@x.invalid" })).toBeNull();
  });
});

describe("esDominioReservado / parecidoACorreo", () => {
  it("reconoce los dominios de RFC 2606 y 6761 sin tocar dominios reales parecidos", () => {
    for (const c of ["a@example.com", "a@mail.example.org", "a@x.example", "a@app.test", "a@x.invalid", "a@localhost", "a@example.com."]) {
      expect(esDominioReservado(c)).toBe(true);
      expect(parecidoACorreo(c)).toBe(false);
    }
    for (const c of ["a@example.cl", "a@myexample.com", "a@testing.cl", "a@empresa.cl", "a@gmail.com"]) {
      expect(esDominioReservado(c)).toBe(false);
      expect(parecidoACorreo(c)).toBe(true);
    }
  });
});
