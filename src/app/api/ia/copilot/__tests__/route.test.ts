import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  limite: vi.fn(),
  plan: vi.fn(),
  consumir: vi.fn(),
  devolver: vi.fn(),
}));

// IA-01 (dic-2026): la ruta descuenta cuota mensual; el contador se simula acá.
vi.mock("@/lib/ai/asistentes/cuota", () => ({ consumirCuotaIA: m.consumir, devolverCuotaIA: m.devolver }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: vi.fn(async () => ({ alertaNueva: true, correoEnviado: false })) }));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: m.auth,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));

import { POST } from "../route";
import { reiniciarInterruptores } from "@/lib/infrastructure/fetchConTimeout";

const req = () =>
  new NextRequest("http://x/api/ia/copilot", {
    method: "POST",
    body: JSON.stringify({ toolId: "memoria", input: "revisa esto" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarInterruptores();
  m.auth.mockResolvedValue({ uid: "u1", organizationId: "o1", rolAplicacion: "ADMIN", payload: {}, error: null });
  m.limite.mockResolvedValue({ allowed: true });
  m.plan.mockResolvedValue("pro");
  m.consumir.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  m.devolver.mockResolvedValue(undefined);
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

describe("POST /api/ia/copilot — Anthropic lento o caído (EST-09)", () => {
  it("si Anthropic no responde a tiempo: 503 amigable y la cuota se devuelve", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: unknown, init?: RequestInit) =>
        new Promise<Response>((_ok, rechazar) => {
          init?.signal?.addEventListener("abort", () => {
            const e = new Error("aborted");
            e.name = "AbortError";
            rechazar(e);
          });
        }),
      ),
    );
    vi.useFakeTimers();
    const pendiente = POST(req());
    await vi.advanceTimersByTimeAsync(31_000);
    const res = await pendiente;
    vi.useRealTimers();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/no está disponible/i);
    expect(m.devolver).toHaveBeenCalledTimes(1);
  });

  it("tras fallas seguidas del proveedor corta al instante sin llamar a Anthropic", async () => {
    const f = vi.fn(async () => new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", f);
    for (let i = 0; i < 5; i++) await POST(req());
    expect(f).toHaveBeenCalledTimes(5);
    const res = await POST(req());
    expect(res.status).toBe(503);
    expect(f).toHaveBeenCalledTimes(5);
    expect(m.devolver).toHaveBeenCalledTimes(6);
  });
});

describe("POST /api/ia/copilot — cuota mensual de IA (IA-01)", () => {
  it("descuenta una consulta de la organización antes de llamar a Anthropic", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("data: [DONE]\n\n", { status: 200 })));
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(m.consumir).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "o1", plan: "pro", uid: "u1" }),
    );
    expect(m.devolver).not.toHaveBeenCalled();
  });

  it("cuota agotada: 429 en español y no se llama a Anthropic", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    m.consumir.mockRejectedValueOnce(
      new ErrorAsistente("cuota_agotada", "Tu organización agotó las 500 consultas de IA de este mes."),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(req());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/agotó/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("si Anthropic falla, la cuota se devuelve", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    const res = await POST(req());
    expect(res.status).toBe(502);
    expect(m.devolver).toHaveBeenCalledTimes(1);
  });

  it("sin clave de Anthropic: 503 genérico, sin consumir cuota", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const res = await POST(req());
    expect(res.status).toBe(503);
    expect(m.consumir).not.toHaveBeenCalled();
  });
});

