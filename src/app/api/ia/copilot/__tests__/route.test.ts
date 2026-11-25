import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), limite: vi.fn(), plan: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", () => ({ verifyRequestAuth: m.auth }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));

import { POST } from "../route";

const req = () =>
  new NextRequest("http://x/api/ia/copilot", {
    method: "POST",
    body: JSON.stringify({ toolId: "memoria", input: "revisa esto" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", payload: {}, error: null });
  m.limite.mockResolvedValue({ allowed: true });
  m.plan.mockResolvedValue("pro");
  process.env.ANTHROPIC_API_KEY = "clave-de-prueba";
});
afterEach(() => vi.unstubAllGlobals());

describe("POST /api/ia/copilot — errores del proveedor", () => {
  it("no reenvía al navegador el cuerpo del error de Anthropic", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response('{"error":{"message":"org org_secreta sin crédito, request_id req_123"}}', { status: 400 })),
    );
    const res = await POST(req());
    expect(res.status).toBe(502);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain("org_secreta");
    expect(texto).not.toContain("req_123");
  });

  it("una sobrecarga del proveedor se informa como 429 con mensaje propio", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("overloaded", { status: 529 })));
    const res = await POST(req());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/demanda/i);
  });
});
