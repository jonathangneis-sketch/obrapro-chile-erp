import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EST-08: el módulo del middleware lee las mismas variables que la fábrica de
 * rutas (UPSTASH_* o KV_*) y, si Redis falla, avisa "degradado" (el middleware
 * aplica entonces su límite en memoria) en vez de dejar pasar sin control.
 */
const h = vi.hoisted(() => ({ limit: vi.fn() }));
vi.mock("@upstash/redis", () => ({ Redis: vi.fn() }));
vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    static slidingWindow() {
      return {};
    }
    limit = h.limit;
  }
  return { Ratelimit };
});

import {
  checkRateLimitRedis,
  isRateLimitConfigured,
  reiniciarEstadoRateLimitRedis,
} from "../rateLimitRedis";

const VARS = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"];

beforeEach(() => {
  reiniciarEstadoRateLimitRedis();
  h.limit.mockReset();
  for (const v of VARS) vi.stubEnv(v, "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("rateLimitRedis — variables", () => {
  it("sin ninguna variable: no configurado y degradado", async () => {
    expect(isRateLimitConfigured()).toBe(false);
    expect((await checkRateLimitRedis("1.1.1.1", "/api/x")).degraded).toBe(true);
  });

  it("reconoce solo las KV_* (el caso que antes dejaba al middleware sin Redis)", () => {
    vi.stubEnv("KV_REST_API_URL", "https://k.test");
    vi.stubEnv("KV_REST_API_TOKEN", "tok");
    expect(isRateLimitConfigured()).toBe(true);
  });

  it("reconoce las UPSTASH_*", () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://u.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok");
    expect(isRateLimitConfigured()).toBe(true);
  });
});

describe("rateLimitRedis — comportamiento si Redis no responde", () => {
  beforeEach(() => {
    vi.stubEnv("KV_REST_API_URL", "https://k.test");
    vi.stubEnv("KV_REST_API_TOKEN", "tok");
  });

  it("respuesta normal: no degradado y respeta el bloqueo", async () => {
    h.limit.mockResolvedValue({ success: false, reset: Date.now() + 30_000 });
    const r = await checkRateLimitRedis("1.1.1.1", "/api/auth/login");
    expect(r.allowed).toBe(false);
    expect(r.degraded).toBe(false);
    expect(r.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("si Redis lanza error: degradado (el middleware aplica límite en memoria)", async () => {
    h.limit.mockRejectedValue(new Error("ECONNREFUSED"));
    const r = await checkRateLimitRedis("1.1.1.1", "/api/auth/login");
    expect(r.degraded).toBe(true);
  });

  it("si Redis se cuelga: corta a los 1,5 s y queda degradado", async () => {
    vi.useFakeTimers();
    h.limit.mockReturnValue(new Promise(() => {}));
    const p = checkRateLimitRedis("1.1.1.1", "/api/auth/login");
    await vi.advanceTimersByTimeAsync(1_600);
    expect((await p).degraded).toBe(true);
  });

  it("tras una falla se salta Redis 30 s (no vuelve a esperar el timeout)", async () => {
    h.limit.mockRejectedValue(new Error("boom"));
    await checkRateLimitRedis("1.1.1.1", "/api/x");
    h.limit.mockClear();
    const r = await checkRateLimitRedis("1.1.1.1", "/api/x");
    expect(r.degraded).toBe(true);
    expect(h.limit).not.toHaveBeenCalled();
  });
});
