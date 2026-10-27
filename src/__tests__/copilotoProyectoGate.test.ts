import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El Copiloto IA de una obra también es una feature de plan. El endpoint debe
 * rechazar antes de leer Firestore o llamar a Gemini cuando la organización no
 * tiene IA habilitada.
 */
const h = vi.hoisted(() => ({ getActivePlan: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({
    uid: "u1",
    organizationId: "org_A",
    role: "owner",
    rolAplicacion: "owner",
    payload: {},
    error: null,
  }),
}));

vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({
    allowed: true,
    remaining: 59,
    resetIn: 0,
    limit: 60,
  }),
  rateLimitHeaders: () => ({}),
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    throw new Error("Firestore no debe tocarse si el plan no incluye IA");
  },
}));

vi.mock("@/lib/ai/asistentes/gemini", () => ({
  modeloActual: () => "gemini-de-prueba",
  modelosCandidatos: () => ["gemini-de-prueba"],
  debeProbarOtroModelo: () => true,
  TIMEOUT_POR_MODELO_MS: 12_000,
}));

import { POST as copiloto } from "@/app/api/copiloto/route";

const req = () =>
  new NextRequest("http://localhost/api/copiloto", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer token-de-prueba",
    },
    body: JSON.stringify({
      proyectoId: "proyecto-1",
      message: "¿Cómo va el presupuesto?",
    }),
  });

beforeEach(() => {
  h.getActivePlan.mockReset();
  delete process.env.GEMINI_API_KEY;
});

describe("Copiloto IA de obra — enforcement de plan", () => {
  it("plan free devuelve 403 con upgrade y no toca Firestore", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    const res = await copiloto(req());
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.upgrade).toBe(true);
  });

  it("plan estudio (sin IA) también queda bloqueado", async () => {
    h.getActivePlan.mockResolvedValueOnce("estudio");
    const res = await copiloto(req());
    expect(res.status).toBe(403);
  });

  it("plan pro supera el gate; sin API key responde 503, nunca 403", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await copiloto(req());
    expect(res.status).toBe(503);
  });
});
