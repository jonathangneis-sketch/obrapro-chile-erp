/**
 * POST /api/portal/clave — cambio de contraseña del Portal del Trabajador.
 *
 * Fija lo que importa: que hace falta sesión, que la contraseña nueva se
 * valida contra la política (y contra el RUT de la ficha), que al cambiar se
 * borra el claim `debeCambiarClave` SIN perder los claims de portal, que se
 * revocan las sesiones abiertas y que la contraseña nueva no aparece en
 * ningún registro.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  verificarSesionPortal,
  checkRateLimit,
  getClientIp,
  auth,
  repo,
  auditar,
  credenciales,
} = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "1.2.3.4"),
  auth: {
    getUser: vi.fn(),
    updateUser: vi.fn(),
    setCustomUserClaims: vi.fn(),
    revokeRefreshTokens: vi.fn(),
  },
  repo: { getTrabajador: vi.fn() },
  credenciales: vi.fn(),
  auditar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp,
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => auth }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: repo,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: auditar,
}));

vi.mock("@/lib/portal/verificarCredenciales", () => ({
  verificarCredenciales: credenciales,
}));

import { POST } from "../route";

const SESION = {
  ok: true,
  sesion: {
    uid: "u1",
    organizationId: "orgA",
    trabajadorId: "trab1",
    email: "123456785@portal.obrapro.cl",
  },
};

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/clave", {
      method: "POST",
      headers: {
        Authorization: "Bearer t",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  checkRateLimit.mockResolvedValue({ allowed: true });
  getClientIp.mockReturnValue("1.2.3.4");
  repo.getTrabajador.mockResolvedValue({
    id: "trab1",
    organizationId: "orgA",
    rut: "12.345.678-5",
    nombres: "Ana",
    apellidos: "Soto",
  });
  auth.getUser.mockResolvedValue({
    uid: "u1",
    disabled: false,
    customClaims: {
      portal: true,
      portalOrgId: "orgA",
      trabajadorId: "trab1",
      debeCambiarClave: true,
    },
  });
  auth.updateUser.mockResolvedValue(undefined);
  auth.setCustomUserClaims.mockResolvedValue(undefined);
  auth.revokeRefreshTokens.mockResolvedValue(undefined);
});

describe("POST /api/portal/clave", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(401);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("responde 429 si pasa el límite de intentos", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(429);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("rechaza una contraseña corta, sin números o derivada del RUT", async () => {
    for (const nueva of ["corta1", "abcdefghij", "123456", "12345678", ""]) {
      const r = await post({ nueva });
      expect(r.status, nueva).toBe(400);
    }
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("cambia la contraseña, borra el flag de cambio pendiente y revoca las sesiones", async () => {
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(200);
    expect(auth.updateUser).toHaveBeenCalledWith("u1", {
      password: "faena2026",
    });

    // Los claims de portal NO se pierden: `setCustomUserClaims` reemplaza el
    // objeto completo y, si se olvidara uno, la cuenta se queda sin acceso.
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith("u1", {
      portal: true,
      portalOrgId: "orgA",
      trabajadorId: "trab1",
      debeCambiarClave: false,
    });
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith("u1");
  });

  it("no escribe la contraseña en la auditoría", async () => {
    await post({ nueva: "faena2026" });
    expect(auditar).toHaveBeenCalledTimes(1);
    const registro = auditar.mock.calls[0][0];
    expect(JSON.stringify(registro)).not.toContain("faena2026");
    expect(registro.accion).toBe("clave_cambiada");
    expect(registro.entidadId).toBe("trab1");
  });

  it("la respuesta no se guarda en caché", async () => {
    const r = await post({ nueva: "faena2026" });
    expect(r.headers.get("Cache-Control")).toContain("no-store");
  });

  it("si la cuenta está deshabilitada no se le cambia la clave", async () => {
    auth.getUser.mockResolvedValue({
      uid: "u1",
      disabled: true,
      customClaims: {
        portal: true,
        portalOrgId: "orgA",
        trabajadorId: "trab1",
      },
    });
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(403);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("devuelve un error entendible cuando Firebase rechaza la contraseña", async () => {
    auth.updateUser.mockRejectedValue({ code: "auth/weak-password" });
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toContain("política");
  });
});

describe("cambio voluntario de clave", () => {
  beforeEach(() => {
    auth.getUser.mockResolvedValue({
      uid: "u1",
      email: "ana@personal.cl",
      disabled: false,
      customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "trab1", debeCambiarClave: false },
    });
    credenciales.mockImplementation(async (_e: string, clave: string) => (clave === "anterior2026" ? "u1" : null));
  });

  it("sin la contraseña actual no cambia nada", async () => {
    const r = await post({ nueva: "faena2026" });
    expect(r.status).toBe(400);
    expect((await r.json()).pideClaveActual).toBe(true);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("con la actual equivocada no cambia nada", async () => {
    expect((await post({ nueva: "faena2026", actual: "otra2026x" })).status).toBe(400);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("con la actual correcta cambia", async () => {
    expect((await post({ nueva: "faena2026", actual: "anterior2026" })).status).toBe(200);
    expect(credenciales).toHaveBeenCalledWith("ana@personal.cl", "anterior2026");
    expect(auth.updateUser).toHaveBeenCalledWith("u1", { password: "faena2026" });
  });
});
