import { describe, expect, it } from "vitest";
import { resolverDestinatarioRrhh } from "../destinatarioRrhh";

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
});
