import { describe, expect, it } from "vitest";
import { mensajeErrorAuth } from "../mensajeErrorAuth";

describe("mensajeErrorAuth", () => {
  it("explica que el dominio no está autorizado y ofrece el dominio oficial", () => {
    const mensaje = mensajeErrorAuth("auth/unauthorized-domain");
    expect(mensaje).toContain("https://obrapro-chile.vercel.app");
    expect(mensaje).toContain("correo y contraseña");
  });

  it("explica que la contraseña vincula la cuenta de Google existente", () => {
    const mensaje = mensajeErrorAuth(
      "auth/account-exists-with-different-credential",
    );
    expect(mensaje).toContain("contraseña");
    expect(mensaje.toLowerCase()).toContain("vincular");
  });

  it("no muestra nada cuando el usuario cierra la ventana de Google", () => {
    expect(mensajeErrorAuth("auth/popup-closed-by-user")).toBe("");
  });

  it("cae en un mensaje genérico para códigos desconocidos", () => {
    expect(mensajeErrorAuth("auth/algo-nuevo")).toBe(
      "Error al iniciar sesión con Google. Intenta nuevamente.",
    );
    expect(mensajeErrorAuth(null)).toBe(
      "Error al iniciar sesión. Intenta nuevamente.",
    );
  });
});
