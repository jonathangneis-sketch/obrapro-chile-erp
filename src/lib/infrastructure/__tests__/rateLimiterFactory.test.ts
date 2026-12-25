import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: vi.fn(async () => ({})) }));

import { createRateLimiter } from "../rateLimiterFactory";
import { InMemoryRateLimiter } from "../inMemoryRateLimiter";
import { UpstashRateLimiter } from "../upstashRateLimiter";

const VARS = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"];
function limpiar() {
  for (const v of VARS) vi.stubEnv(v, "");
}
afterEach(() => vi.unstubAllEnvs());

describe("createRateLimiter", () => {
  it("sin variables: memoria", () => {
    limpiar();
    expect(createRateLimiter()).toBeInstanceOf(InMemoryRateLimiter);
  });
  it("solo KV_*: Upstash (mismo criterio que el middleware)", () => {
    limpiar();
    vi.stubEnv("KV_REST_API_URL", "https://k.test");
    vi.stubEnv("KV_REST_API_TOKEN", "t");
    expect(createRateLimiter()).toBeInstanceOf(UpstashRateLimiter);
  });
  it("UPSTASH_* con valor PENDIENTE no cuenta", () => {
    limpiar();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "PENDIENTE");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "PENDIENTE");
    expect(createRateLimiter()).toBeInstanceOf(InMemoryRateLimiter);
  });
});
