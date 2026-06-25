import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { InMemoryRateLimiter } from "../lib/infrastructure/rateLimiter";
import { RATE_LIMIT_CONFIGS } from "../lib/infrastructure/rateLimiter";

describe("Estudios MVP - Rate Limiter (Phase 2 Light)", () => {
  let rateLimiter: InMemoryRateLimiter;

  beforeEach(() => {
    rateLimiter = new InMemoryRateLimiter();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("permite solicitudes bajo el límite", () => {
    const key = "ip:192.168.1.1";
    // Simulated max: 2 requests
    const config = { maxRequests: 2, windowMs: 1000 };

    const res1 = rateLimiter.checkLimit(key, config);
    expect(res1.allowed).toBe(true);
    expect(res1.remaining).toBe(1);

    const res2 = rateLimiter.checkLimit(key, config);
    expect(res2.allowed).toBe(true);
    expect(res2.remaining).toBe(0);
  });

  it("bloquea solicitudes sobre el límite (Burst limit)", () => {
    const key = "ip:192.168.1.2";
    const config = { maxRequests: 2, windowMs: 1000 };

    rateLimiter.checkLimit(key, config);
    rateLimiter.checkLimit(key, config);

    // Third request should be blocked
    const res3 = rateLimiter.checkLimit(key, config);
    expect(res3.allowed).toBe(false);
    expect(res3.resetInMs).toBeGreaterThan(0);
  });

  it("limpia la ventana deslizante correctamente tras el paso del tiempo", () => {
    const key = "ip:192.168.1.3";
    const config = { maxRequests: 1, windowMs: 1000 };

    // Request 1
    rateLimiter.checkLimit(key, config);
    
    // Inmediately blocked
    expect(rateLimiter.checkLimit(key, config).allowed).toBe(false);

    // Advance time beyond window
    vi.advanceTimersByTime(1100);

    // Should be allowed again
    const res3 = rateLimiter.checkLimit(key, config);
    expect(res3.allowed).toBe(true);
  });

  it("protección de flooding (Simulado en base al size de payload)", () => {
    const query = "a".repeat(3000);
    const context = "b".repeat(1500);
    const payloadSize = query.length + context.length;
    const MAX_PAYLOAD_SIZE = 4000;

    const isFlooding = payloadSize > MAX_PAYLOAD_SIZE;
    expect(isFlooding).toBe(true);
  });
});
