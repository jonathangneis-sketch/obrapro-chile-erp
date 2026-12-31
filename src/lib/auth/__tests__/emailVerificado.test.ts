/**
 * Exigencia de correo verificado (Parte C, punto 2).
 *
 * La regla que se fija: se exige correo verificado a las cuentas con correo y
 * contraseña; NO a Google (ya viene verificado) ni al Portal del Trabajador
 * (identidad aparte). Las sesiones anónimas se rechazan.
 */
import { describe, expect, it } from "vitest";
import {
  MENSAJE_SESION_ANONIMA,
  debeExigirEmailVerificado,
  emailVerificado,
  motivoEmailNoVerificado,
  proveedorToken,
} from "@/lib/auth/emailVerificado";

describe("emailVerificado", () => {
  it("solo es true cuando el claim es exactamente true", () => {
    expect(emailVerificado({ email_verified: true })).toBe(true);
    expect(emailVerificado({ email_verified: false })).toBe(false);
    expect(emailVerificado({ email_verified: "true" })).toBe(false);
    expect(emailVerificado({})).toBe(false);
  });
});

describe("proveedorToken", () => {
  it("lee el proveedor del token", () => {
    expect(
      proveedorToken({ firebase: { sign_in_provider: "google.com" } }),
    ).toBe("google.com");
    expect(proveedorToken({ firebase: { sign_in_provider: "password" } })).toBe(
      "password",
    );
    expect(proveedorToken({})).toBe("");
  });
});

describe("debeExigirEmailVerificado", () => {
  it("NO exige a Google: su correo ya viene verificado por el proveedor", () => {
    expect(
      debeExigirEmailVerificado({
        email_verified: false,
        firebase: { sign_in_provider: "google.com" },
      }),
    ).toBe(false);
  });

  it("una sesión anónima ya no queda exenta: se rechaza con su propio motivo", () => {
    const anonimo = { firebase: { sign_in_provider: "anonymous" } };
    expect(debeExigirEmailVerificado(anonimo)).toBe(true);
    expect(motivoEmailNoVerificado(anonimo)).toBe(MENSAJE_SESION_ANONIMA);
  });

  it("NO exige al Portal del Trabajador", () => {
    expect(
      debeExigirEmailVerificado({
        portal: true,
        firebase: { sign_in_provider: "password" },
      }),
    ).toBe(false);
  });

  it("SÍ exige a las cuentas de correo y contraseña", () => {
    expect(
      debeExigirEmailVerificado({
        email_verified: false,
        firebase: { sign_in_provider: "password" },
      }),
    ).toBe(true);
  });
});

describe("motivoEmailNoVerificado", () => {
  it("devuelve null cuando el correo está verificado", () => {
    expect(
      motivoEmailNoVerificado({
        email_verified: true,
        firebase: { sign_in_provider: "password" },
      }),
    ).toBeNull();
  });

  it("devuelve null para Google aunque el flag venga en false", () => {
    expect(
      motivoEmailNoVerificado({
        email_verified: false,
        firebase: { sign_in_provider: "google.com" },
      }),
    ).toBeNull();
  });

  it("devuelve un mensaje claro cuando falta verificar", () => {
    const motivo = motivoEmailNoVerificado({
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    });
    expect(motivo).toMatch(/verificar tu correo/i);
  });
});
