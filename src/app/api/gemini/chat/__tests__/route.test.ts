import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  limite: vi.fn(),
  plan: vi.fn(),
  consumir: vi.fn(),
  devolver: vi.fn(),
  generar: vi.fn(),
}));

// IA-02 (dic-2026): la ruta exige plan con IA y descuenta cuota mensual.
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));
vi.mock("@/lib/ai/asistentes/cuota", () => ({ consumirCuotaIA: m.consumir, devolverCuotaIA: m.devolver }));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: m.auth,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { AI: {} },
}));
vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return { generateContent: m.generar };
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
  m.plan.mockResolvedValue("pro");
  m.consumir.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  m.devolver.mockResolvedValue(undefined);
  m.generar.mockResolvedValue({ response: { text: () => "respuesta" } });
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
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
    const res = await POST(req());
    expect(res.status).not.toBe(403);
    expect(m.limite).toHaveBeenCalled();
  });
});

describe("POST /api/gemini/chat — plan, cuota y tamaño de la consulta (IA-02)", () => {
  const conCuerpo = (cuerpo: unknown) =>
    new Request("http://x/api/gemini/chat", { method: "POST", body: JSON.stringify(cuerpo) });

  beforeEach(() => {
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
  });

  it("descuenta una consulta de la organización antes de llamar al modelo", async () => {
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(m.consumir).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "o1", plan: "pro", uid: "u1" }),
    );
    expect(m.devolver).not.toHaveBeenCalled();
  });

  it("plan sin IA: 402 y no se llama al modelo", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    m.plan.mockResolvedValueOnce("free");
    m.consumir.mockRejectedValueOnce(new ErrorAsistente("plan_sin_ia", "Plan sin IA."));
    const res = await POST(req());
    expect(res.status).toBe(402);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("cuota agotada: 429 en español y no se llama al modelo", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    m.consumir.mockRejectedValueOnce(
      new ErrorAsistente("cuota_agotada", "Tu organización agotó las 500 consultas de IA de este mes."),
    );
    const res = await POST(req());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/agotó/);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("si el modelo falla, la cuota se devuelve", async () => {
    m.generar.mockRejectedValueOnce(new Error("Gemini caído"));
    const res = await POST(req());
    expect(res.status).toBe(500);
    expect(m.devolver).toHaveBeenCalledTimes(1);
  });

  it("una consulta de más de 8.000 caracteres se rechaza con 400 antes de gastar cuota", async () => {
    const res = await POST(conCuerpo({ prompt: "a".repeat(8_001), subject: "x" }));
    expect(res.status).toBe(400);
    expect(m.consumir).not.toHaveBeenCalled();
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("sanitiza la consulta y la materia antes de armar el prompt", async () => {
    await POST(conCuerpo({ prompt: "hola <script>alert(1)</script>mundo", subject: "Hormigón <b>armado</b>" }));
    const contenido = String(m.generar.mock.calls[0][0]);
    expect(contenido).not.toContain("<script");
    expect(contenido).not.toContain("<b>");
    expect(contenido).toContain("Hormigón armado");
  });

  it("un prompt que no es texto se rechaza con 400", async () => {
    const res = await POST(conCuerpo({ prompt: { a: 1 } }));
    expect(res.status).toBe(400);
    expect(m.consumir).not.toHaveBeenCalled();
  });
});

describe("POST /api/gemini/chat — cuerpo que no es JSON", () => {
  it("responde 400 (no 500) y no descuenta cuota", async () => {
    m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
    const res = await POST(new Request("http://x/api/gemini/chat", { method: "POST", body: "no-es-json" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("se esperaba JSON");
    expect(m.consumir).not.toHaveBeenCalled();
  });
});
