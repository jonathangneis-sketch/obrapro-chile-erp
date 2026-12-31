import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ jwtVerify: vi.fn(), revocado: vi.fn() }));

vi.mock("jose", () => ({
  createRemoteJWKSet: () => ({}),
  jwtVerify: m.jwtVerify,
}));

vi.mock("@/lib/auth/verificacionRevocada", () => ({
  verificarTokenConRevocacion: m.revocado,
}));

import { verifyRequestAuth } from "../apiAuth";

const req = () => new Request("http://x/api/x", { headers: { Authorization: "Bearer t" } });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "proyecto-x";
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  vi.unstubAllEnvs();
});

describe("verifyRequestAuth — cuentas del portal", () => {
  it("rechaza con 403 un token de portal (portal: true)", async () => {
    m.jwtVerify.mockResolvedValue({ payload: { sub: "w1", portal: true, portalOrgId: "o1" } });
    const r = await verifyRequestAuth(req());
    expect(r.error).not.toBeNull();
    expect(r.error?.status).toBe(403);
    expect(r.uid).toBeNull();
  });

  it("acepta un token de staff y entrega organización y rol", async () => {
    m.jwtVerify.mockResolvedValue({
      payload: { sub: "u1", organizationId: "o1", role: "editor", rolAplicacion: "ADMIN" },
    });
    const r = await verifyRequestAuth(req());
    expect(r.error).toBeNull();
    expect(r.uid).toBe("u1");
    expect((r as { organizationId?: string }).organizationId).toBe("o1");
  });
});

describe("verifyRequestAuth — revocación (SEC-07)", () => {
  const staff = { payload: { sub: "u1", organizationId: "o1", role: "editor" } };

  it("con credenciales Admin la consulta por defecto y rechaza una sesión revocada", async () => {
    vi.stubEnv("FIREBASE_PRIVATE_KEY", "clave-de-prueba");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "admin@prueba.test");
    m.jwtVerify.mockResolvedValue(staff);
    m.revocado.mockRejectedValue(new Error("auth/id-token-revoked"));
    const r = await verifyRequestAuth(req());
    expect(r.error?.status).toBe(401);
  });

  it("sin credenciales Admin solo valida la firma", async () => {
    m.jwtVerify.mockResolvedValue(staff);
    await verifyRequestAuth(req());
    expect(m.revocado).not.toHaveBeenCalled();
  });

  it("con comprobarRevocacion acepta una sesión vigente", async () => {
    m.jwtVerify.mockResolvedValue(staff);
    m.revocado.mockResolvedValue({ uid: "u1" });
    const r = await verifyRequestAuth(req(), { comprobarRevocacion: true });
    expect(r.error).toBeNull();
    expect(m.revocado).toHaveBeenCalledWith("t");
  });

  it("con comprobarRevocacion rechaza con 401 una sesión revocada", async () => {
    m.jwtVerify.mockResolvedValue(staff);
    m.revocado.mockRejectedValue(new Error("auth/id-token-revoked"));
    const r = await verifyRequestAuth(req(), { comprobarRevocacion: true });
    expect(r.error?.status).toBe(401);
    expect(r.uid).toBeNull();
  });
});
