import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({ getUser: h.getUser }) }));

import { esOperadorPlataforma } from "../operadorPlataforma";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("OPERADORES_PLATAFORMA", "");
  vi.stubEnv("ALERTAS_EMAIL", "equipo@obrapro.cl, otro@obrapro.cl");
  h.getUser.mockReset().mockResolvedValue({ email: "equipo@obrapro.cl", emailVerified: true });
});
afterEach(() => vi.unstubAllEnvs());

describe("esOperadorPlataforma", () => {
  it("el correo del equipo, verificado, es operador", async () => {
    expect(await esOperadorPlataforma({ uid: "u1", email: "Equipo@ObraPro.cl" })).toBe(true);
  });

  it("un administrador de una empresa cliente no es operador", async () => {
    expect(await esOperadorPlataforma({ uid: "u2", email: "admin@constructora.cl" })).toBe(false);
    expect(h.getUser).not.toHaveBeenCalled();
  });

  it("si el correo no está verificado no pasa (nadie se registra con esa dirección y queda de operador)", async () => {
    h.getUser.mockResolvedValue({ email: "equipo@obrapro.cl", emailVerified: false });
    expect(await esOperadorPlataforma({ uid: "u1", email: "equipo@obrapro.cl" })).toBe(false);
  });

  it("OPERADORES_PLATAFORMA manda sobre ALERTAS_EMAIL", async () => {
    vi.stubEnv("OPERADORES_PLATAFORMA", "jefa@obrapro.cl");
    expect(await esOperadorPlataforma({ uid: "u1", email: "equipo@obrapro.cl" })).toBe(false);
  });

  it("sin lista configurada nadie es operador; si Firebase falla, tampoco", async () => {
    vi.stubEnv("ALERTAS_EMAIL", "");
    expect(await esOperadorPlataforma({ uid: "u1", email: "equipo@obrapro.cl" })).toBe(false);
    vi.stubEnv("ALERTAS_EMAIL", "equipo@obrapro.cl");
    h.getUser.mockRejectedValue(new Error("caído"));
    expect(await esOperadorPlataforma({ uid: "u1", email: "equipo@obrapro.cl" })).toBe(false);
  });
});
