import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Producción se reconoce por VERCEL_ENV: en *.vercel.app el middleware ya no
 * marca la landing con `X-Robots-Tag: noindex`. Preview y local siguen marcados.
 */
vi.mock("@/lib/auth/verifySession", () => ({
  verificarTokenEdge: vi.fn().mockResolvedValue(null),
  esTokenDePortal: vi.fn().mockReturnValue(false),
}));
vi.mock("@/lib/security/rateLimitRedis", () => ({
  isRateLimitConfigured: vi.fn().mockReturnValue(false),
  checkRateLimitRedis: vi.fn(),
}));

import { middleware } from "../middleware";

const pedirLanding = () =>
  middleware(
    new NextRequest(new URL("/", "https://obrapro-chile.vercel.app"), {
      headers: new Headers({ "x-real-ip": "5.5.5.5" }),
    }),
  );

afterEach(() => vi.unstubAllEnvs());

describe("middleware — indexación", () => {
  it("en producción de Vercel (sin dominio obrapro.cl) no pide a Google ocultar la página", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://obrapro-chile.vercel.app");
    vi.stubEnv("STAGING_PASSWORD", "");
    const res = await pedirLanding();
    expect(res.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("en una vista previa sigue marcando noindex", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://obrapro-chile.vercel.app");
    vi.stubEnv("STAGING_PASSWORD", "");
    const res = await pedirLanding();
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow, noarchive");
  });
});
