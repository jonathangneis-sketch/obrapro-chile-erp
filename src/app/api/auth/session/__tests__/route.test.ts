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
const { registrarAccesoPanel } = vi.hoisted(() => ({ registrarAccesoPanel: vi.fn() }));
vi.mock("@/lib/services/accesoPanelService", () => ({
  COOKIE_DISPOSITIVO: "op_dispositivo",
  FORMATO_DISPOSITIVO: /^[a-f0-9]{32}$/,
  nuevoIdDispositivo: () => "b".repeat(32),
  registrarAccesoPanel,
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
  registrarAccesoPanel.mockResolvedValue({ acceso: null, dispositivoId: "b".repeat(32), avisoEnviado: false });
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

  it("conserva la cookie del navegador (HttpOnly, un año) y pasa auth_time, organización y ubicación al registro", async () => {
    vi.stubEnv("VERCEL", "1");
    verificarTokenEdge.mockResolvedValue({
      sub: "uid-1",
      email: "persona@empresa.cl",
      email_verified: true,
      auth_time: 1_800_000_000,
      organizationId: "org-9",
      firebase: { sign_in_provider: "google.com" },
    });
    const res = await POST(
      new NextRequest("http://localhost/api/auth/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `op_dispositivo=${"c".repeat(32)}`,
          "x-vercel-ip-city": "Vi%C3%B1a%20del%20Mar",
          "x-vercel-ip-country": "CL",
        },
        body: JSON.stringify({ idToken: "token-valido" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(registrarAccesoPanel).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: "uid-1",
        authTime: 1_800_000_000,
        organizationId: "org-9",
        proveedor: "google.com",
        emailVerificado: true,
        dispositivoId: "c".repeat(32),
        ubicacion: "Viña del Mar, Chile",
      }),
    );
    vi.unstubAllEnvs();
    const disp = res.cookies.get("op_dispositivo");
    expect(disp?.value).toBe("c".repeat(32));
    expect(disp?.httpOnly).toBe(true);
    expect(disp?.maxAge).toBe(60 * 60 * 24 * 365);
  });

  it("sin cookie, entrega un identificador nuevo; si el registro falla, el inicio de sesión sigue igual", async () => {
    registrarAccesoPanel.mockRejectedValue(new Error("firestore caído"));
    const res = await post();
    expect(res.status).toBe(200);
    expect(res.cookies.get("__session")?.value).toBe("token-valido");
    expect(res.cookies.get("op_dispositivo")?.value).toBe("b".repeat(32));
  });

  it("fuera de Vercel no confía en las cabeceras de ubicación", async () => {
    vi.stubEnv("VERCEL", "");
    await POST(
      new NextRequest("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json", "x-vercel-ip-city": "Sitio%20falso", "x-vercel-ip-country": "CL" },
        body: JSON.stringify({ idToken: "token-valido" }),
      }),
    );
    expect(registrarAccesoPanel).toHaveBeenCalledWith(expect.objectContaining({ ubicacion: null }));
    vi.unstubAllEnvs();
  });
});
