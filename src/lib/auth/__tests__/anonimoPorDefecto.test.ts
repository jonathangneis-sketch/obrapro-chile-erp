/**
 * `verifyRequestAuth` rechaza las sesiones anónimas salvo que la ruta las pida.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ jwtVerify: vi.fn() }));

vi.mock("jose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("jose")>()),
  createRemoteJWKSet: () => ({}),
  jwtVerify: h.jwtVerify,
}));
vi.mock("@/lib/infrastructure/credencialesAdmin", () => ({
  hayCredencialesAdmin: () => false,
}));

import { verifyRequestAuth } from "@/lib/auth/apiAuth";

const req = () =>
  new Request("http://localhost/api/x", { headers: { Authorization: "Bearer t" } });
const token = (proveedor: string) => ({
  payload: { sub: "u1", firebase: { sign_in_provider: proveedor } },
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "proyecto-de-prueba");
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
});

describe("verifyRequestAuth y las sesiones anónimas", () => {
  it("las rechaza con 403 por defecto", async () => {
    h.jwtVerify.mockResolvedValue(token("anonymous"));
    const r = await verifyRequestAuth(req());
    expect(r.uid).toBeNull();
    expect(r.error?.status).toBe(403);
  });

  it("las admite solo cuando la ruta lo pide (marcaje por QR)", async () => {
    h.jwtVerify.mockResolvedValue(token("anonymous"));
    const r = await verifyRequestAuth(req(), { permitirAnonimo: true });
    expect(r.error).toBeNull();
    expect(r.uid).toBe("u1");
  });

  it("no toca a las cuentas registradas", async () => {
    h.jwtVerify.mockResolvedValue(token("password"));
    const r = await verifyRequestAuth(req());
    expect(r.uid).toBe("u1");
  });
});
