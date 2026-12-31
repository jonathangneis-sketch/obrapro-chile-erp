import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiAuth")>("@/lib/auth/apiAuth");
  return {
    ...real,
    verifyRequestAuth: m.auth,
  };
});
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { AI: {} },
}));

import { POST } from "../route";

const origWebhook = process.env.N8N_WEBHOOK_URL;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.N8N_WEBHOOK_URL = "https://n8n.ejemplo.cl/webhook/obrapro";
  vi.spyOn(globalThis, "fetch").mockImplementation(m.fetch);
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.auth.mockResolvedValue({
    error: null,
    uid: "u1",
    organizationId: "org-1",
    role: "editor",
    rolAplicacion: "ADMIN",
  });
  m.fetch.mockResolvedValue(new Response(null, { status: 200 }));
});

afterEach(() => {
  if (origWebhook === undefined) delete process.env.N8N_WEBHOOK_URL;
  else process.env.N8N_WEBHOOK_URL = origWebhook;
  vi.restoreAllMocks();
});

describe("POST /api/webhooks/n8n", () => {
  it("401 sin sesión", async () => {
    m.auth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
    expect(m.fetch).not.toHaveBeenCalled();
  });

  it("403 para rol lector", async () => {
    m.auth.mockResolvedValue({
      error: null,
      uid: "u-lec",
      organizationId: "org-1",
      role: "lector",
    });
    const res = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(res.status).toBe(403);
    expect(m.fetch).not.toHaveBeenCalled();
  });

  it("403 para una sesión sin organización (p. ej. anónima del QR)", async () => {
    m.auth.mockResolvedValue({ error: null, uid: "anon", organizationId: undefined, role: undefined });
    const res = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(res.status).toBe(403);
    expect(m.fetch).not.toHaveBeenCalled();
  });

  it("429 cuando supera rate limit", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 20_000 });
    const res = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(res.status).toBe(429);
  });

  it("503 si falta N8N_WEBHOOK_URL (nunca simula 200)", async () => {
    delete process.env.N8N_WEBHOOK_URL;
    const res = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(res.status).toBe(503);
    const data = (await res.json()) as { success: boolean; code: string };
    expect(data.success).toBe(false);
    expect(data.code).toBe("INTEGRATION_NOT_CONFIGURED");
  });

  it("400 con body no JSON", async () => {
    const res = await POST(
      new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{roto" }),
    );
    expect(res.status).toBe(400);
    expect(m.fetch).not.toHaveBeenCalled();
  });

  it("502 cuando n8n responde error HTTP o falla la red (sin filtrar e.message)", async () => {
    m.fetch.mockResolvedValueOnce({ ok: false, status: 500 });
    const r1 = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(r1.status).toBe(502);

    m.fetch.mockRejectedValueOnce(new Error("ECONNREFUSED_SECRET_INTERNAL_HOST"));
    const r2 = await POST(new Request("http://localhost/api/webhooks/n8n", { method: "POST", body: "{}" }));
    expect(r2.status).toBe(502);
    expect(await r2.text()).not.toContain("ECONNREFUSED_SECRET_INTERNAL_HOST");
  });

  it("200 envía emitidoPor y organizationId resueltos del token", async () => {
    const res = await POST(
      new Request("http://localhost/api/webhooks/n8n", {
        method: "POST",
        body: JSON.stringify({ proyecto: "Obra Norte" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(m.fetch).toHaveBeenCalledTimes(1);
    const init = m.fetch.mock.calls[0][1] as { body: string };
    const enviado = JSON.parse(init.body) as Record<string, unknown>;
    expect(enviado.emitidoPor).toBe("u1");
    expect(enviado.organizationId).toBe("org-1");
  });
});
