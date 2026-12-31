import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), limite: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: m.auth,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { AI: {} },
}));
vi.mock("@/lib/ai/rag-engine", () => ({ ragEngine: { audit: vi.fn(), query: vi.fn() } }));

import { POST } from "../route";

const req = () =>
  new Request("http://x/api/ai/audit", { method: "POST", body: JSON.stringify({ contexto: "x" }) });

beforeEach(() => {
  vi.clearAllMocks();
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
});

describe("POST /api/ai/audit — quién puede gastar cuota de IA", () => {
  it("sin token válido: se devuelve el error de la verificación", async () => {
    m.auth.mockResolvedValue({ uid: null, payload: null, error: NextResponse.json({ error: "no" }, { status: 401 }) });
    expect((await POST(req())).status).toBe(401);
  });

  it("una sesión sin organización recibe 403 y no consume el rate limit", async () => {
    m.auth.mockResolvedValue({ uid: "anon1", organizationId: undefined, payload: {}, error: null });
    const res = await POST(req());
    expect(res.status).toBe(403);
    expect(m.limite).not.toHaveBeenCalled();
  });

  it("una cuenta con organización pasa la puerta", async () => {
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
    await POST(req());
    expect(m.limite).toHaveBeenCalled();
  });
});

describe("POST /api/ai/audit — cuerpo que no es JSON", () => {
  it("responde 400 (no 500) para una sesión válida", async () => {
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
    const res = await POST(new Request("http://x/api/ai/audit", { method: "POST", body: "no-es-json" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("se esperaba JSON");
  });
});
