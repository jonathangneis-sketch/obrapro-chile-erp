/**
 * El cambio de clave inicial se exige en el SERVIDOR.
 *
 * Si el bloqueo estuviera solo en la pantalla (una redirección del navegador),
 * bastaría con llamar a `/api/portal/liquidaciones` a mano para saltarlo y
 * seguir usando la contraseña inicial que conoce Recursos Humanos. Estos
 * tests fijan que la API es la que manda.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken }),
  adminDb: () => ({}),
}));

import { verificarSesionPortal } from "../apiSession";

const req = () =>
  new NextRequest("http://localhost/api/portal/liquidaciones", {
    headers: { Authorization: "Bearer t" },
  });

const TOKEN_PORTAL = {
  uid: "u1",
  portal: true,
  portalOrgId: "orgA",
  trabajadorId: "trab1",
  email: "ana@personal.cl",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("verificarSesionPortal y el cambio de clave pendiente", () => {
  it("acepta una sesión normal de portal", async () => {
    verifyIdToken.mockResolvedValue(TOKEN_PORTAL);
    const r = await verificarSesionPortal(req());
    expect(r.ok).toBe(true);
  });

  it("rechaza con 403 cuando falta cambiar la clave", async () => {
    verifyIdToken.mockResolvedValue({
      ...TOKEN_PORTAL,
      debeCambiarClave: true,
    });
    const r = await verificarSesionPortal(req());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.status).toBe(403);
      expect(r.debeCambiarClave).toBe(true);
    }
  });

  it("deja pasar a la ruta que cambia la clave", async () => {
    verifyIdToken.mockResolvedValue({
      ...TOKEN_PORTAL,
      debeCambiarClave: true,
    });
    const r = await verificarSesionPortal(req(), {
      permitirClavePendiente: true,
    });
    expect(r.ok).toBe(true);
  });

  it("bloquea también las cuentas antiguas creadas por RUT", async () => {
    // Sin claim `debeCambiarClave`: la clave pudo haber sido derivada del RUT.
    verifyIdToken.mockResolvedValue({
      uid: "u1",
      portal: true,
      portalOrgId: "orgA",
      trabajadorId: "trab1",
      email: "123456785@portal.obrapro.cl",
    });
    const r = await verificarSesionPortal(req());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.debeCambiarClave).toBe(true);
  });

  it("no bloquea a quien ya cambió la clave", async () => {
    verifyIdToken.mockResolvedValue({
      ...TOKEN_PORTAL,
      email: "123456785@portal.obrapro.cl",
      debeCambiarClave: false,
    });
    const r = await verificarSesionPortal(req());
    expect(r.ok).toBe(true);
  });

  it("un token del ERP sigue sin poder entrar al portal", async () => {
    verifyIdToken.mockResolvedValue({
      uid: "staff1",
      organizationId: "orgA",
      rolAplicacion: "ADMIN",
    });
    const r = await verificarSesionPortal(req());
    expect(r.ok).toBe(false);
  });
});
