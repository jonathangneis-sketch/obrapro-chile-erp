import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * El copiloto debe cambiar de modelo ANTES de emitir texto. Si el principal
 * devuelve 503, el usuario tiene que recibir la respuesta del respaldo, no un
 * mensaje de saturación.
 */
const h = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
  consumirCuotaIA: vi.fn(),
  devolverCuotaIA: vi.fn(),
}));

// IA-01 (dic-2026): el copiloto descuenta cuota mensual. Se simula el contador
// (la lógica real está probada en src/lib/ai/asistentes/__tests__/cuota.test.ts).
vi.mock("@/lib/ai/asistentes/cuota", () => ({
  consumirCuotaIA: h.consumirCuotaIA,
  devolverCuotaIA: h.devolverCuotaIA,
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

vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({
    allowed: true,
    remaining: 59,
    resetIn: 0,
    limit: 60,
  }),
  rateLimitHeaders: () => ({}),
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

// El contexto del proyecto falla y la ruta sigue con el contexto de error:
// lo que se prueba acá es el fallback del stream, no Firestore.
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    throw new Error("Firestore no disponible en esta prueba");
  },
}));

import { POST as copiloto } from "@/app/api/copiloto/route";

const req = () =>
  new NextRequest("http://localhost/api/copiloto", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer token-de-prueba",
    },
    body: JSON.stringify({
      proyectoId: "proyecto-1",
      message: "¿Cómo va el presupuesto?",
    }),
  });

const sseOk =
  'data: {"candidates":[{"content":{"parts":[{"text":"Hola desde el respaldo"}]}}]}\n\n' +
  "data: [DONE]\n\n";

beforeEach(() => {
  h.getActivePlan.mockReset();
  h.consumirCuotaIA.mockReset();
  h.devolverCuotaIA.mockReset();
  h.consumirCuotaIA.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  h.devolverCuotaIA.mockResolvedValue(undefined);
  process.env.GEMINI_API_KEY = "test-key";
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Copiloto IA — fallback de modelo en streaming", () => {
  it("si 3.8 devuelve 503, transmite la respuesta del lite sin error", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");

    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("gemini-3.8-flash")) {
        return new Response("high demand", { status: 503 });
      }
      return new Response(sseOk, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await copiloto(req());
    expect(res.status).toBe(200);

    const body = await res.text();
    expect(body).toContain('"type":"text","text":"Hola desde el respaldo"');
    expect(body).toContain("data: [DONE]");
    expect(body).not.toContain('"type":"error"');

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls[0]).toContain("gemini-3.8-flash");
    expect(urls[1]).toContain("gemini-3.5-flash-lite");
  });

  it("si un modelo responde 200 pero sin texto, prueba el siguiente", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");

    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("gemini-3.8-flash")) {
        return new Response("data: [DONE]\n\n", { status: 200 });
      }
      return new Response(sseOk, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await copiloto(req());
    const body = await res.text();

    expect(body).toContain('"type":"text","text":"Hola desde el respaldo"');
    expect(body).not.toContain('"type":"error"');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("si la conexión queda abierta sin contenido, el reloj de primer contenido cambia de modelo", async () => {
    vi.useFakeTimers();
    h.getActivePlan.mockResolvedValueOnce("pro");

    let llamada = 0;
    const fetchMock = vi.fn(
      (url: string | URL | Request, init?: RequestInit) => {
        llamada++;
        if (llamada === 1) {
          return new Promise<Response>((_resolve, reject) => {
            const signal = init?.signal;
            if (!signal) return;
            if (signal.aborted) {
              reject(signal.reason);
              return;
            }
            signal.addEventListener(
              "abort",
              () => reject(signal.reason),
              { once: true },
            );
          });
        }
        return Promise.resolve(
          new Response(sseOk, {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          }),
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await copiloto(req());
    const texto = res.text();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(12_000);
    const body = await texto;

    expect(body).toContain('"type":"text","text":"Hola desde el respaldo"');
    expect(body).not.toContain('"type":"error"');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Copiloto IA — cuota mensual de IA (IA-01)", () => {
  const respuestaOk = () =>
    new Response(sseOk, { status: 200, headers: { "Content-Type": "text/event-stream" } });

  it("descuenta una consulta de la organización antes de llamar al modelo", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const fetchMock = vi.fn(async () => respuestaOk());
    vi.stubGlobal("fetch", fetchMock);

    const res = await copiloto(req());
    await res.text();

    expect(h.consumirCuotaIA).toHaveBeenCalledTimes(1);
    expect(h.consumirCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", plan: "pro", uid: "u1" }),
    );
    expect(h.devolverCuotaIA).not.toHaveBeenCalled();
  });

  it("cuota agotada: 429 en español y el modelo no se llama", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    h.getActivePlan.mockResolvedValueOnce("pro");
    h.consumirCuotaIA.mockRejectedValueOnce(
      new ErrorAsistente("cuota_agotada", "Tu organización agotó las 500 consultas de IA de este mes."),
    );
    const fetchMock = vi.fn(async () => respuestaOk());
    vi.stubGlobal("fetch", fetchMock);

    const res = await copiloto(req());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/agotó/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("si todos los modelos fallan sin entregar texto, la cuota se devuelve", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("high demand", { status: 503 })));

    const res = await copiloto(req());
    const body = await res.text();

    expect(body).toContain('"type":"error"');
    expect(h.devolverCuotaIA).toHaveBeenCalledTimes(1);
    expect(h.devolverCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", uid: "u1" }),
    );
  });

  it("el health score (sin IA) no consume cuota", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await copiloto(
      new NextRequest("http://localhost/api/copiloto", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer t" },
        body: JSON.stringify({ proyectoId: "proyecto-1", action: "health_score" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });
});

describe("Copiloto IA — contexto incompleto (IA-05)", () => {
  it("si Firestore falla, avisa al modelo que el contexto está incompleto y lo registra", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    let cuerpoModelo = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        cuerpoModelo = String(init?.body ?? "");
        return new Response(sseOk, { status: 200, headers: { "Content-Type": "text/event-stream" } });
      }),
    );

    const res = await copiloto(req());
    await res.text();

    expect(cuerpoModelo).toContain("CONTEXTO INCOMPLETO");
    expect(cuerpoModelo).toContain("los APUs");
    expect(cuerpoModelo).toContain("los partes diarios");
    expect(cuerpoModelo).toContain("los RDIs");
    expect(cuerpoModelo).toContain("los estados de pago");
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("No se pudo leer"),
      expect.anything(),
    );
  });
});

