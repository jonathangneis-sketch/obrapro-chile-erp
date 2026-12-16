import { afterEach, describe, expect, it, vi } from "vitest";
import { InMemoryRateLimiter } from "../inMemoryRateLimiter";

const CFG = { maxRequests: 2, windowMs: 1_000 };
afterEach(() => vi.useRealTimers());

describe("InMemoryRateLimiter", () => {
  it("limita por clave dentro de la ventana", () => {
    const rl = new InMemoryRateLimiter();
    expect(rl.checkLimit("a", CFG).allowed).toBe(true);
    expect(rl.checkLimit("a", CFG).allowed).toBe(true);
    expect(rl.checkLimit("a", CFG).allowed).toBe(false);
    expect(rl.checkLimit("b", CFG).allowed).toBe(true);
  });

  it("libera las claves vencidas (no crece para siempre)", () => {
    vi.useFakeTimers();
    const rl = new InMemoryRateLimiter();
    for (let i = 0; i < 50; i++) rl.checkLimit(`ip-${i}`, CFG);
    expect((rl as unknown as { store: Map<string, unknown> }).store.size).toBe(50);
    vi.advanceTimersByTime(2_500);
    rl.checkLimit("nueva", CFG);
    expect((rl as unknown as { store: Map<string, unknown> }).store.size).toBe(1);
  });

  it("respeta un tope de tamaño aunque nada haya vencido", () => {
    const rl = new InMemoryRateLimiter();
    const tope = InMemoryRateLimiter.MAX_CLAVES;
    const grande = { maxRequests: 1, windowMs: 3_600_000 };
    for (let i = 0; i < tope + 50; i++) rl.checkLimit(`k-${i}`, grande);
    rl.checkLimit("extra", grande);
    expect((rl as unknown as { store: Map<string, unknown> }).store.size).toBeLessThanOrEqual(tope + 1);
  });

  it("una clave aún vigente conserva su conteo tras la limpieza", () => {
    vi.useFakeTimers();
    const rl = new InMemoryRateLimiter();
    rl.checkLimit("fija", CFG);
    rl.checkLimit("fija", CFG);
    vi.advanceTimersByTime(600);
    rl.checkLimit("otra", CFG); // dispara limpieza (solo con tiempo vencido)
    expect(rl.checkLimit("fija", CFG).allowed).toBe(false);
  });
});
