import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Test del enforcement de plan en el copiloto IA (server-side, a prueba de bypass).
 * El copiloto es feature Pro: un usuario en plan free debe recibir 403, sin que la
 * petición llegue a Anthropic.
 */
const h = vi.hoisted(() => ({ getActivePlan: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({
    uid: "u1",
    organizationId: "org_A",
    payload: {},
    error: null,
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true, resetInMs: 0 }),
  getClientIp: () => "test-ip",
  RATE_LIMIT_CONFIGS: { DEFAULT: { maxRequests: 20, windowMs: 60_000 } },
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

import { POST as copilot } from "@/app/api/ia/copilot/route";

const req = (body: unknown) =>
  new NextRequest("http://localhost/api/ia/copilot", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  h.getActivePlan.mockReset();
  delete process.env.ANTHROPIC_API_KEY;
});

describe("Copiloto IA — enforcement de plan", () => {
  it("plan free → 403 con flag de upgrade (no llega a Anthropic)", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    const res = await copilot(req({ toolId: "memoria", input: "revisa esto" }));
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.upgrade).toBe(true);
  });

  it("plan pro → pasa el gate (sin API key responde 200 informativo, nunca 403)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await copilot(req({ toolId: "memoria", input: "revisa esto" }));
    expect(res.status).not.toBe(403);
  });
});
