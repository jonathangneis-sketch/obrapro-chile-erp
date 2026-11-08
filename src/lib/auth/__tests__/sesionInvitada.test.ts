import { describe, expect, it } from "vitest";
import { esSesionInvitada, PREFIJO_UID_INVITADO } from "../sesionInvitada";

describe("esSesionInvitada", () => {
  it("sin usuario no es invitado (la pantalla decide qué mostrar)", () => {
    expect(esSesionInvitada(null)).toBe(false);
    expect(esSesionInvitada(undefined)).toBe(false);
  });
  it("sesión anónima es invitada", () => {
    expect(esSesionInvitada({ uid: "abc", isAnonymous: true })).toBe(true);
  });
  it("UID con prefijo reservado es invitado", () => {
    expect(esSesionInvitada({ uid: `${PREFIJO_UID_INVITADO}123`, isAnonymous: false })).toBe(true);
  });
  it("usuario real no es invitado", () => {
    expect(esSesionInvitada({ uid: "u1", isAnonymous: false })).toBe(false);
  });
});
