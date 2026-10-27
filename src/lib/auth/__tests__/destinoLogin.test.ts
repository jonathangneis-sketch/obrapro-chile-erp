import { describe, expect, it } from "vitest";
import { destinoLogin } from "../destinoLogin";

describe("destinoLogin", () => {
  it("no redirige sin usuario", () => {
    expect(
      destinoLogin({
        hayUsuario: false,
        tieneCookieServidor: true,
        organizationId: "org-1",
      }),
    ).toBeNull();
  });

  it("no redirige si el proxy mandó a /login con callbackUrl", () => {
    expect(
      destinoLogin({
        hayUsuario: true,
        callbackUrl: "/dashboard",
        tieneCookieServidor: true,
        organizationId: "org-1",
      }),
    ).toBeNull();
  });

  it("no redirige si la cookie de servidor no está confirmada", () => {
    expect(
      destinoLogin({
        hayUsuario: true,
        tieneCookieServidor: false,
        organizationId: "org-1",
      }),
    ).toBeNull();
  });

  it("va al panel con sesión y organización", () => {
    expect(
      destinoLogin({
        hayUsuario: true,
        tieneCookieServidor: true,
        organizationId: "org-1",
      }),
    ).toBe("/dashboard");
  });

  it("va al onboarding con sesión sin organización", () => {
    expect(
      destinoLogin({
        hayUsuario: true,
        tieneCookieServidor: true,
        organizationId: null,
      }),
    ).toBe("/onboarding");
  });
});
