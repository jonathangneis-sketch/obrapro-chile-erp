/**
 * POST /api/auth/session — cookie de sesión del ERP.
 *
 * Regresiones que fija esta prueba:
 *  1. `__session` es HttpOnly (el proxy la usa como llave del panel).
 *  2. Se emite además `session_active`, legible por el cliente, para que
 *     /login sepa que la cookie ya existe antes de navegar. Sin esa marca,
 *     un fallo o retraso del POST producía un bucle /dashboard → /login.
 *  3. Un token del Portal del Trabajador no obtiene sesión del ERP.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkRateLimit, verificarTokenEdge, esTokenDePortal, verifyIdToken } =
  vi.hoisted(() => ({
    checkRateLimit: vi.fn(),
    verificarTokenEdge: vi.fn(),
    esTokenDePortal: vi.fn(),
    verifyIdToken: vi.fn(),
  }));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/auth/verifySession", () => ({
  verificarTokenEdge,
  esTokenDePortal,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken, revokeRefreshTokens: vi.fn() }),
}));
vi.mock("@/lib/services/accesoPanelService", () => ({
  registrarAccesoPanel: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from "../route";

function post(idToken: unknown = "token-valido") {
  return POST(
    new NextRequest("http://localhost/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken }),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 0 });
  esTokenDePortal.mockReturnValue(false);
  verificarTokenEdge.mockResolvedValue({
    sub: "uid-1",
    email: "persona@empresa.cl",
    firebase: { sign_in_provider: "password" },
  });
});

describe("POST /api/auth/session", () => {
  it("emite __session HttpOnly y la marca legible session_active", async () => {
    const res = await post();

    expect(res.status).toBe(200);
    const sesion = res.cookies.get("__session");
    const marca = res.cookies.get("session_active");
    expect(sesion?.value).toBe("token-valido");
    expect(sesion?.httpOnly).toBe(true);
    expect(marca?.value).toBe("1");
    expect(marca?.httpOnly).toBe(false);
  });

  it("rechaza tokens del Portal del Trabajador sin emitir cookies", async () => {
    esTokenDePortal.mockReturnValue(true);

    const res = await post();

    expect(res.status).toBe(403);
    expect(res.cookies.get("__session")).toBeUndefined();
    expect(res.cookies.get("session_active")).toBeUndefined();
  });

  it("rechaza un token que no se puede verificar", async () => {
    verificarTokenEdge.mockResolvedValue(null);

    const res = await post();

    expect(res.status).toBe(401);
    expect(res.cookies.get("__session")).toBeUndefined();
  });

  it("responde 429 sin tocar cookies cuando se agota el límite", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 30_000 });

    const res = await post();

    expect(res.status).toBe(429);
    expect(res.cookies.get("__session")).toBeUndefined();
    expect(res.cookies.get("session_active")).toBeUndefined();
  });
});
