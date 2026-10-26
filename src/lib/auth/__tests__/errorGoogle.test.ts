import { describe, expect, it } from "vitest";
import { interpretarErrorGoogle } from "../errorGoogle";

describe("interpretarErrorGoogle", () => {
  it("precarga el correo y explica la vinculación cuando la cuenta ya existe", () => {
    const resultado = interpretarErrorGoogle({
      code: "auth/account-exists-with-different-credential",
      customData: { email: "persona@empresa.cl" },
    });
    expect(resultado.code).toBe(
      "auth/account-exists-with-different-credential",
    );
    expect(resultado.email).toBe("persona@empresa.cl");
    expect(resultado.mensaje.toLowerCase()).toContain("vincular");
  });

  it("no precarga correo para errores de dominio", () => {
    const resultado = interpretarErrorGoogle({
      code: "auth/unauthorized-domain",
      customData: { email: "persona@empresa.cl" },
    });
    expect(resultado.email).toBeUndefined();
    expect(resultado.mensaje).toContain("https://obrapro-chile.vercel.app");
  });

  it("deja silencio cuando el usuario cierra la ventana", () => {
    const resultado = interpretarErrorGoogle({
      code: "auth/popup-closed-by-user",
    });
    expect(resultado.mensaje).toBe("");
  });
});
