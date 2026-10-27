import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El Asistente IA Normativo no puede depender de que `gemini-3.8-flash` tenga
 * capacidad en ese minuto. Si Google responde 503/429, la ruta prueba el
 * siguiente modelo de la cadena y solo devuelve error si TODOS fallan.
 */
const h = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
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

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({
    uid: "u1",
    organizationId: "org_A",
    role: "owner",
    rolAplicacion: "owner",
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
