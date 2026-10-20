import { describe, it, expect } from "vitest";
import { avisoPortalFiniquito } from "./portalFiniquito";

describe("aviso de portal tras el finiquito (P6, opción 2)", () => {
  it("avisa cuando el trabajador quedó inactivo y todavía tiene portal", () => {
    const aviso = avisoPortalFiniquito({
      estado: "inactivo",
      tienePortal: true,
    });
    expect(aviso).not.toBeNull();
    // El mensaje debe decir las dos cosas que importan: por qué NO se revoca
    // ahora (el trabajador tiene que poder entrar a firmar) y qué hacer después.
    expect(aviso).toMatch(/portal/i);
    expect(aviso).toMatch(/firmar/i);
    expect(aviso).toMatch(/revocar/i);
  });

  it("también avisa cuando el estado es «finiquitado»", () => {
    expect(
      avisoPortalFiniquito({ estado: "finiquitado", tienePortal: true }),
    ).not.toBeNull();
  });

  it("no avisa si el trabajador sigue activo", () => {
    expect(
      avisoPortalFiniquito({ estado: "activo", tienePortal: true }),
    ).toBeNull();
  });

  it("no avisa si no tiene portal: no hay nada que revocar", () => {
    expect(
      avisoPortalFiniquito({ estado: "inactivo", tienePortal: false }),
    ).toBeNull();
  });

  it("no avisa en otros estados que no son de término", () => {
    expect(
      avisoPortalFiniquito({ estado: "licencia", tienePortal: true }),
    ).toBeNull();
    expect(
      avisoPortalFiniquito({ estado: "suspendido", tienePortal: true }),
    ).toBeNull();
  });
});
