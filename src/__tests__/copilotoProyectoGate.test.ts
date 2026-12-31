import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El Copiloto IA de una obra también es una feature de plan. El endpoint debe
 * rechazar antes de leer Firestore o llamar a Gemini cuando la organización no
 * tiene IA habilitada.
 */
const h = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
  /** Claim `organizationId` del token simulado; `undefined` = usuario legacy. */
  organizationId: "org_A" as string | undefined,
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: async () => ({
    uid: "u1",
    organizationId: h.organizationId,
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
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
  h.organizationId = "org_A";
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

describe("Copiloto IA de obra — falla cerrado sin organización", () => {
  it("sin organizationId en el claim responde 403, sin consultar plan ni llamar a Gemini", async () => {
    h.organizationId = undefined;
    // Con clave configurada, un camino fail-open llegaría hasta Gemini.
    process.env.GEMINI_API_KEY = "test-key";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      const res = await copiloto(req());
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error).toMatch(/organización activa/);
      // No es un problema de plan: la UI no debe ofrecer mejora de plan.
      expect(json.upgrade).toBeUndefined();
      expect(h.getActivePlan).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("el rechazo no depende de que el body traiga o no proyectoId", async () => {
    h.organizationId = undefined;
    const sinProyecto = new NextRequest("http://localhost/api/copiloto", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer token-de-prueba",
      },
      body: JSON.stringify({ message: "hola" }),
    });
    const res = await copiloto(sinProyecto);
    expect(res.status).toBe(403);
  });
});
