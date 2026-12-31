import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El Asistente IA Normativo no puede depender de que `gemini-3.8-flash` tenga
 * capacidad en ese minuto. Si Google responde 503/429, la ruta prueba el
 * siguiente modelo de la cadena y solo devuelve error si TODOS fallan.
 */
const h = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
  consumirCuotaIA: vi.fn(),
  devolverCuotaIA: vi.fn(),
  modelos: [] as string[],
  opciones: [] as unknown[],
  fallarTodos: { valor: false },
}));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel(cfg: { model: string }) {
      return {
        generateContent: async (
          _contenido: unknown,
          opciones?: unknown,
        ) => {
          h.modelos.push(cfg.model);
          h.opciones.push(opciones);
          if (h.fallarTodos.valor || cfg.model === "gemini-3.8-flash") {
            throw Object.assign(new Error("503 Service Unavailable"), {
              status: 503,
            });
          }
          return {
            response: { text: () => "Respuesta del modelo de respaldo" },
          };
        },
      };
    }
  },
}));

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
  rateLimiter: {
    checkLimit: async () => ({ allowed: true, remaining: 9, resetInMs: 0 }),
  },
  getClientIp: () => "test-ip",
  RATE_LIMIT_CONFIGS: {
    AI: { maxRequests: 10, windowMs: 60_000 },
  },
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

// IA-01 (dic-2026): /api/ai descuenta cuota mensual; el contador se simula acá.
vi.mock("@/lib/ai/asistentes/cuota", () => ({
  consumirCuotaIA: h.consumirCuotaIA,
  devolverCuotaIA: h.devolverCuotaIA,
}));

import { POST as asistente } from "@/app/api/ai/route";

const req = () =>
  new NextRequest("http://localhost/api/ai", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer token-de-prueba",
    },
    body: JSON.stringify({ query: "¿Qué exige la RIC para puesta a tierra?" }),
  });

beforeEach(() => {
  h.getActivePlan.mockReset();
  h.consumirCuotaIA.mockReset();
  h.devolverCuotaIA.mockReset();
  h.consumirCuotaIA.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  h.devolverCuotaIA.mockResolvedValue(undefined);
  h.modelos.length = 0;
  h.opciones.length = 0;
  h.fallarTodos.valor = false;
  process.env.GEMINI_API_KEY = "test-key";
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("Asistente IA Normativo — fallback de modelo", () => {
  it("si el principal devuelve 503, responde con el siguiente modelo", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");

    const res = await asistente(req());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      text: "Respuesta del modelo de respaldo",
    });
    expect(h.modelos).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    expect(h.opciones[0]).toMatchObject({ timeout: 12_000 });
  });

  it("si toda la cadena falla, devuelve 503 amigable y no un 500 genérico", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    h.fallarTodos.valor = true;

    const res = await asistente(req());

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "unavailable" });
    expect(h.modelos.length).toBeGreaterThan(1);
  });
});

describe("Asistente IA Normativo — cuota mensual de IA (IA-01)", () => {
  it("descuenta una consulta y no la devuelve si el modelo responde", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await asistente(req());
    expect(res.status).toBe(200);
    expect(h.consumirCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", plan: "pro", uid: "u1" }),
    );
    expect(h.devolverCuotaIA).not.toHaveBeenCalled();
  });

  it("cuota agotada: 429 en español y no se llama al modelo", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    h.getActivePlan.mockResolvedValueOnce("pro");
    h.consumirCuotaIA.mockRejectedValueOnce(
      new ErrorAsistente("cuota_agotada", "Tu organización agotó las 500 consultas de IA de este mes."),
    );
    const res = await asistente(req());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/agotó/);
    expect(h.modelos).toEqual([]);
  });

  it("si toda la cadena de modelos falla, la cuota se devuelve", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    h.fallarTodos.valor = true;
    const res = await asistente(req());
    expect(res.status).toBe(503);
    expect(h.devolverCuotaIA).toHaveBeenCalledTimes(1);
  });
});

