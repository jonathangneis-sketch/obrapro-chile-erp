/**
 * Flujo de TOTP (Parte C, punto 4).
 *
 * Se prueban las funciones puras (clasificación de errores, decisión de
 * enrolamiento y armado del secreto) sin Firebase: el enrolamiento real con QR
 * depende de activar Identity Platform en la consola de Google Cloud, y por eso
 * todo el flujo está detrás de `NEXT_PUBLIC_MFA_TOTP=1`.
 */
import { describe, expect, it, vi } from "vitest";
import {
  crearSecretoTotp,
  errorCodigoInvalido,
  errorRequiereMfa,
  resolverDeError,
  tieneTotpEnrolado,
} from "@/lib/auth/mfaTotp";

describe("clasificación de errores de Firebase", () => {
  it("reconoce cuando el login pide segundo factor", () => {
    expect(errorRequiereMfa({ code: "auth/multi-factor-auth-required" })).toBe(
      true,
    );
    expect(errorRequiereMfa({ code: "auth/wrong-password" })).toBe(false);
    expect(errorRequiereMfa(null)).toBe(false);
  });

  it("reconoce un código TOTP inválido o vencido", () => {
    expect(
      errorCodigoInvalido({ code: "auth/invalid-verification-code" }),
    ).toBe(true);
    expect(errorCodigoInvalido({ code: "auth/code-expired" })).toBe(true);
    expect(
      errorCodigoInvalido({ code: "auth/invalid-multi-factor-session" }),
    ).toBe(true);
    expect(errorCodigoInvalido({ code: "auth/too-many-requests" })).toBe(false);
  });

  it("extrae el resolver solo cuando corresponde", () => {
    const resolver = { resolveSignIn: vi.fn() };
    expect(
      resolverDeError({ code: "auth/multi-factor-auth-required", resolver }),
    ).toBe(resolver);
    expect(resolverDeError({ code: "auth/wrong-password" })).toBeNull();
    expect(
      resolverDeError({ code: "auth/multi-factor-auth-required" }),
    ).toBeNull();
  });
});

describe("crearSecretoTotp", () => {
  it("devuelve el secreto y la URI otpauth para el QR", async () => {
    const session = {
      displayName: "constructora@empresa.cl",
      generateTotpSecret: async () => ({
        secretKey: "JBSWY3DPEHPK3PXP",
        generateQrCodeUrl: (cuenta: string, nombre: string) =>
          `otpauth://totp/${cuenta}:${nombre}?secret=JBSWY3DPEHPK3PXP`,
      }),
    };

    const r = await crearSecretoTotp(session as never);
    expect(r.secret).toBe("JBSWY3DPEHPK3PXP");
    expect(r.otpauthUri).toContain("otpauth://totp/");
    expect(r.otpauthUri).toContain("JBSWY3DPEHPK3PXP");
  });

  it("usa un nombre de respaldo si el displayName viene vacío", async () => {
    const session = {
      displayName: "",
      generateTotpSecret: async () => ({
        secretKey: "ABC",
        generateQrCodeUrl: (_c: string, nombre: string) =>
          `otpauth://${nombre}`,
      }),
    };
    const r = await crearSecretoTotp(session as never);
    expect(r.otpauthUri).toContain("ObraPro");
  });
});

describe("tieneTotpEnrolado", () => {
  it("es false sin usuario o si el SDK no está disponible", () => {
    expect(tieneTotpEnrolado(null)).toBe(false);
    expect(tieneTotpEnrolado(undefined)).toBe(false);
    // Un objeto que no es un User real hace que `multiFactor()` falle; la
    // función debe devolver false, no propagar el error.
    expect(tieneTotpEnrolado({} as never)).toBe(false);
  });
});
