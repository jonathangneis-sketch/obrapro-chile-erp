import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ jwtVerify: vi.fn() }));

vi.mock("jose", () => ({
  createRemoteJWKSet: () => ({}),
  jwtVerify: m.jwtVerify,
}));

import { verifyRequestAuth } from "../apiAuth";

const req = () => new Request("http://x/api/x", { headers: { Authorization: "Bearer t" } });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "proyecto-x";
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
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
