import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), limite: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", () => ({ verifyRequestAuth: m.auth }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { AI: {} },
}));
vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return { generateContent: async () => ({ response: { text: () => "respuesta" } }) };
    }
  },
}));

import { POST } from "../route";

const req = () =>
  new Request("http://x/api/gemini/chat", {
    method: "POST",
    body: JSON.stringify({ prompt: "hola", subject: "x" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
  process.env.GEMINI_API_KEY = "k";
});

describe("POST /api/gemini/chat — quién puede gastar cuota de IA", () => {
  it("sin token válido: se devuelve el error de la verificación", async () => {
    m.auth.mockResolvedValue({ uid: null, payload: null, error: NextResponse.json({ error: "no" }, { status: 401 }) });
    expect((await POST(req())).status).toBe(401);
  });

  it("una sesión sin organización (invitado/anónimo) recibe 403 y no consume el rate limit", async () => {
    m.auth.mockResolvedValue({ uid: "anon1", organizationId: undefined, payload: {}, error: null });
    const res = await POST(req());
    expect(res.status).toBe(403);
    expect(m.limite).not.toHaveBeenCalled();
  });

  it("una cuenta con organización pasa la puerta", async () => {
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", payload: {}, error: null });
    const res = await POST(req());
    expect(res.status).not.toBe(403);
    expect(m.limite).toHaveBeenCalled();
  });
});
