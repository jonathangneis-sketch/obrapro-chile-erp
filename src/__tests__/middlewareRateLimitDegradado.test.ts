import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * EST-08: si Redis no responde, el middleware NO deja pasar todo: aplica el
 * límite en memoria (10 por minuto en /api/auth y /login).
 */
const h = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("@/lib/auth/verifySession", () => ({
  verificarTokenEdge: vi.fn().mockResolvedValue(null),
  esTokenDePortal: vi.fn().mockReturnValue(false),
}));
vi.mock("@/lib/security/rateLimitRedis", () => ({
  isRateLimitConfigured: vi.fn().mockReturnValue(true),
  checkRateLimitRedis: h.check,
}));

import { middleware } from "../middleware";

const pedir = (ruta: string, ip: string) =>
  middleware(
    new NextRequest(new URL(ruta, "https://obrapro.cl"), { headers: new Headers({ "x-real-ip": ip }) }),
  );

beforeEach(() => h.check.mockReset());

describe("middleware — Redis degradado", () => {
  it("con Redis caído, /api/auth se limita en memoria (no falla abierto)", async () => {
    h.check.mockResolvedValue({ allowed: true, retryAfterSeconds: 0, degraded: true });
    const estados: number[] = [];
    for (let i = 0; i < 12; i++) estados.push((await pedir("/api/auth/session", "9.9.9.9")).status);
    expect(estados.slice(0, 10).every((s) => s !== 429)).toBe(true);
    expect(estados[10]).toBe(429);
    expect(estados[11]).toBe(429);
  });

  it("con Redis sano manda lo que diga Redis", async () => {
    h.check.mockResolvedValue({ allowed: false, retryAfterSeconds: 42, degraded: false });
    const res = await pedir("/api/auth/session", "8.8.8.8");
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
  });

  it("con Redis sano y permitido, pasa", async () => {
    h.check.mockResolvedValue({ allowed: true, retryAfterSeconds: 0, degraded: false });
    expect((await pedir("/api/auth/session", "7.7.7.7")).status).not.toBe(429);
  });
});

describe("middleware — Server Actions", () => {
  const accion = (ip: string, cabeceras: Record<string, string> = { "next-action": "abc" }) =>
    middleware(
      new NextRequest(new URL("/denuncia-karin", "https://obrapro.cl"), {
        method: "POST",
        headers: new Headers({ "x-real-ip": ip, ...cabeceras }),
      }),
    );

  it("pasan por el límite con su propio cupo", async () => {
    h.check.mockResolvedValue({ allowed: false, retryAfterSeconds: 5, degraded: false });
    expect((await accion("6.6.6.6")).status).toBe(429);
    expect(h.check).toHaveBeenCalledWith("accion:6.6.6.6", "/");
  });

  it("el uso normal no se corta y un POST sin la cabecera no cuenta", async () => {
    h.check.mockResolvedValue({ allowed: true, retryAfterSeconds: 0, degraded: false });
    expect((await accion("5.5.5.5")).status).not.toBe(429);
    h.check.mockClear();
    await accion("5.5.5.5", {});
    expect(h.check).not.toHaveBeenCalled();
  });

  it("un formulario multipart sin la cabecera también es una acción y cuenta", async () => {
    h.check.mockResolvedValue({ allowed: false, retryAfterSeconds: 5, degraded: false });
    const res = await accion("4.4.4.4", { "content-type": "multipart/form-data; boundary=x" });
    expect(res.status).toBe(429);
    expect(h.check).toHaveBeenCalledWith("accion:4.4.4.4", "/");
  });
});
