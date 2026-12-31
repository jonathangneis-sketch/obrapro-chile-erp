import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El Asistente IA Normativo global es una feature de plan. El gate vive en el
 * route handler: esconder el menú no basta si un cliente puede llamar /api/ai
 * directamente.
 */
const h = vi.hoisted(() => ({ getActivePlan: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: async () => ({
    uid: "u1",
    organizationId: "org_A",
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
    payload: {},
    error: null,
  }),
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  rateLimiter: {
    checkLimit: async () => ({ allowed: true, remaining: 9, resetInMs: 0 }),
  },
  getClientIp: () => "test-ip",
  RATE_LIMIT_CONFIGS: {
    AI: { maxRequests: 10, windowMs: 60_000 },
  },
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

import { POST as asistente } from "@/app/api/ai/route";

const req = () =>
  new NextRequest("http://localhost/api/ai", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer token-de-prueba",
    },
    body: JSON.stringify({ query: "¿Qué exige la RIC para puesta a tierra?" }),
  });

beforeEach(() => {
  h.getActivePlan.mockReset();
  delete process.env.GEMINI_API_KEY;
});

describe("Asistente IA Normativo — enforcement de plan", () => {
  it("plan free devuelve 403 con upgrade y no llama a Gemini", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    const res = await asistente(req());
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.upgrade).toBe(true);
  });

  it("plan pro supera el gate (sin API key responde 500, nunca 403)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await asistente(req());
    expect(res.status).not.toBe(403);
  });

  it("una consulta vacía se rechaza con 400 después del gate", async () => {
    h.getActivePlan.mockResolvedValueOnce("enterprise");
    process.env.GEMINI_API_KEY = "test-key";
    const res = await asistente(
      new NextRequest("http://localhost/api/ai", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer token-de-prueba",
        },
        body: JSON.stringify({ query: "   " }),
      }),
    );
    expect(res.status).toBe(400);
  });
});
