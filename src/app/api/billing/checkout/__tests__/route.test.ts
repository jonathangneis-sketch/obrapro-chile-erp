import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  crearPago: vi.fn(),
  orgGet: vi.fn(),
  orderSet: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaffPorIdToken: m.sesion }));
vi.mock("@/lib/services/flowService", () => ({
  flowConfigured: () => true,
  createFlowPayment: m.crearPago,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      doc: () => (nombre === "billing_orders" ? { set: m.orderSet } : { get: m.orgGet }),
    }),
  }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  EXPORT_RATE_LIMIT: {},
}));
vi.mock("@/lib/security/apiAuth", () => ({
  getClientIP: () => "1.1.1.1",
  rateLimitedResponse: () => new Response("rl", { status: 429 }),
}));

import { POST } from "../route";

const llamar = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("http://localhost/api/billing/checkout", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );

const staff = (role: string, rolAplicacion: string) => ({
  ok: true,
  sesion: { uid: "u1", organizationId: "org_abc12345", role, rolAplicacion, email: "a@b.cl" },
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_APP_URL = "https://app.ejemplo.cl";
  m.sesion.mockResolvedValue(staff("owner", "SUPER_ADMIN"));
  m.orgGet.mockResolvedValue({ exists: true });
  m.crearPago.mockResolvedValue({ token: "ftok", redirectUrl: "https://flow.cl/pay" });
});

describe("POST /api/billing/checkout", () => {
  it("un miembro sin rol de administración no puede iniciar el pago (403)", async () => {
    m.sesion.mockResolvedValue(staff("editor", "BODEGUERO"));
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(403);
    expect(m.crearPago).not.toHaveBeenCalled();
  });

  it("sesión inválida: se propaga el estado", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida o expirada." });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(401);
  });

  it("el dueño inicia el pago y se guarda la orden", async () => {
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
    expect(m.orderSet).toHaveBeenCalledTimes(1);
    expect((await res.json()).redirectUrl).toBe("https://flow.cl/pay");
  });

  it("las URL de confirmación y retorno salen de la configuración, no de la cabecera Origin", async () => {
    await llamar({ idToken: "t", plan: "pro" }, { origin: "https://atacante.example" });
    const args = m.crearPago.mock.calls[0][0] as { urlConfirmation: string; urlReturn: string };
    expect(args.urlConfirmation).toBe("https://app.ejemplo.cl/api/billing/webhook");
    expect(args.urlReturn.startsWith("https://app.ejemplo.cl/")).toBe(true);
    expect(JSON.stringify(args)).not.toContain("atacante");
  });

  it("un plan que no se paga online se rechaza (400)", async () => {
    const res = await llamar({ idToken: "t", plan: "free" });
    expect(res.status).toBe(400);
  });
});
