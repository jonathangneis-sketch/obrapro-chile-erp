import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Test del enforcement de plan en el copiloto IA (server-side, a prueba de bypass).
 * El copiloto es feature Pro: un usuario en plan free debe recibir 403, sin que la
 * petición llegue a Anthropic.
 */
const h = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
  avisarFalla: vi.fn(async () => ({ alertaNueva: true, correoEnviado: false })),
}));
// avisarFalla arrastra firebase-admin (valida entorno al cargarse): se simula.
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));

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
  h.avisarFalla.mockClear();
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

  it("plan pro → pasa el gate (sin API key responde 503, nunca 403)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await copilot(req({ toolId: "memoria", input: "revisa esto" }));
    expect(res.status).not.toBe(403);
    expect(res.status).toBe(503);
  });

  // IA-04: antes respondía 200 con instrucciones de .env.local al usuario final.
  it("sin API key: mensaje genérico al usuario (sin jerga de .env) y aviso al administrador", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await copilot(req({ toolId: "memoria", input: "revisa esto" }));
    expect(res.status).toBe(503);
    const texto = JSON.stringify(await res.json());
    expect(texto).toContain("El asistente no está disponible en este momento.");
    expect(texto).not.toMatch(/\.env|ANTHROPIC_API_KEY|npm run dev/);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    const [falla] = h.avisarFalla.mock.calls[0] as unknown as [{ gravedad?: string; detalle: string[] }];
    expect(falla.gravedad).toBe("aviso");
    expect(falla.detalle.join(" ")).toContain("ANTHROPIC_API_KEY");
  });
});
