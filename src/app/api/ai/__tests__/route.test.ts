import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const h = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  checkLimit: vi.fn(),
  getActivePlan: vi.fn(),
  consumirCuotaIA: vi.fn(),
  devolverCuotaIA: vi.fn(),
  generateContent: vi.fn(),
}));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return { generateContent: h.generateContent };
    }
  },
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: h.verifyRequestAuth,
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  rateLimiter: { checkLimit: h.checkLimit },
  getClientIp: () => "198.51.100.4",
  RATE_LIMIT_CONFIGS: { AI: { maxRequests: 10, windowMs: 60_000 } },
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

vi.mock("@/lib/ai/asistentes/cuota", () => ({
  consumirCuotaIA: h.consumirCuotaIA,
  devolverCuotaIA: h.devolverCuotaIA,
}));

import { POST } from "../route";

const postReq = (body: unknown) =>
  new Request("http://localhost/api/ai", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer tok",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GEMINI_API_KEY = "clave-prueba";
  h.verifyRequestAuth.mockResolvedValue({
    uid: "u1",
    organizationId: "org_A",
    role: "editor",
    rolAplicacion: "PRESUPUESTADOR",
    payload: {},
    error: null,
  });
  h.checkLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 0 });
  h.getActivePlan.mockResolvedValue("pro");
  h.consumirCuotaIA.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  h.devolverCuotaIA.mockResolvedValue(undefined);
  h.generateContent.mockResolvedValue({
    response: { text: () => "Según RIC N°06, la puesta a tierra..." },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/ai — seguridad, validación y aislamiento multi-tenant", () => {
  it("sin sesión responde 401 y no consulta plan ni Gemini", async () => {
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await POST(postReq({ query: "¿Qué exige la RIC?" }));
    expect(res.status).toBe(401);
    expect(h.checkLimit).not.toHaveBeenCalled();
    expect(h.getActivePlan).not.toHaveBeenCalled();
    expect(h.generateContent).not.toHaveBeenCalled();
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    h.checkLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 30_000,
    });
    const res = await POST(postReq({ query: "¿Qué exige la RIC?" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(h.getActivePlan).not.toHaveBeenCalled();
  });

  it("plan sin IA (free) responde 403 con upgrade:true", async () => {
    h.getActivePlan.mockResolvedValue("free");
    const res = await POST(postReq({ query: "¿Qué exige la RIC?" }));
    expect(res.status).toBe(403);
    expect((await res.json()).upgrade).toBe(true);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("sin GEMINI_API_KEY responde 500 sin exponer detalles técnicos", async () => {
    delete process.env.GEMINI_API_KEY;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(postReq({ query: "¿Qué exige la RIC?" }));
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("GEMINI_API_KEY");
  });

  it("cuerpo no JSON o null o consulta vacía o excesivamente larga responde 400", async () => {
    expect((await POST(postReq("{roto"))).status).toBe(400);
    expect((await POST(postReq("null"))).status).toBe(400);
    expect((await POST(postReq({ query: "   " }))).status).toBe(400);
    expect((await POST(postReq({ query: "x".repeat(4_001) }))).status).toBe(400);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("aislamiento multi-tenant: usa organizationId del token verificado e ignora el del cuerpo", async () => {
    const res = await POST(
      postReq({
        query: "¿Qué exige el DS 66?",
        organizationId: "org_AJENA",
      }),
    );
    expect(res.status).toBe(200);
    expect(h.getActivePlan).toHaveBeenCalledWith("org_A");
    expect(h.consumirCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", uid: "u1", plan: "pro" }),
    );
    expect(h.devolverCuotaIA).not.toHaveBeenCalled();
  });

  it("si falla el modelo con error no transitorio devuelve 500 sin detalles crudos y reembolsa la cuota", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.generateContent.mockRejectedValue(
      Object.assign(new Error("secreto-api-key-123"), { status: 400 }),
    );
    const res = await POST(postReq({ query: "¿Qué exige la OGUC?" }));
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-api-key-123");
    expect(h.devolverCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", uid: "u1" }),
    );
  });
});
