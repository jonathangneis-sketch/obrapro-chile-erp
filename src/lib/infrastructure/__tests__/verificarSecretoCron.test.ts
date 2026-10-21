/**
 * Tests unitarios para verificarSecretoCron (apiError.ts).
 *
 * Cubre: timing-safe comparison, manejo de secreto ausente, modo producción.
 */
import { describe, expect, it, vi, afterEach } from "vitest";
import { verificarSecretoCron } from "../apiError";

function makeReq(authHeader?: string) {
  return {
    headers: {
      get: (name: string) =>
        name === "authorization" ? (authHeader ?? null) : null,
    },
  };
}

describe("verificarSecretoCron", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("devuelve true en desarrollo local cuando no hay secreto configurado", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CRON_SECRET", "");
    expect(verificarSecretoCron(makeReq())).toBe(true);
  });

  it("devuelve false en modo test/producción si CRON_SECRET no está configurado", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("CRON_SECRET", "");
    expect(verificarSecretoCron(makeReq("Bearer cualquier"))).toBe(false);
  });

  it("devuelve false en producción si no hay header Authorization", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secreto-seguro-32-caracteres-xyz");
    expect(verificarSecretoCron(makeReq())).toBe(false);
  });

  it("devuelve false en producción si el token no coincide", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secreto-seguro-32-caracteres-xyz");
    expect(
      verificarSecretoCron(makeReq("Bearer token-equivocado-32-caracteres")),
    ).toBe(false);
  });

  it("devuelve true en producción si el token coincide exactamente", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secreto-seguro-32-caracteres-xyz");
    expect(
      verificarSecretoCron(makeReq("Bearer secreto-seguro-32-caracteres-xyz")),
    ).toBe(true);
  });

  it("devuelve false si el token tiene distinta longitud que el secreto", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secreto-largo-con-32-caracteres-x");
    expect(verificarSecretoCron(makeReq("Bearer corto"))).toBe(false);
  });
});
