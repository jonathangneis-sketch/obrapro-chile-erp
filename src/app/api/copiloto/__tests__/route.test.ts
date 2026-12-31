import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  checkRateLimitAsync: vi.fn(),
  getActivePlan: vi.fn(),
  consumirCuotaIA: vi.fn(),
  devolverCuotaIA: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: h.verifyRequestAuth,
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: h.checkRateLimitAsync,
  rateLimitHeaders: () => ({}),
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));
vi.mock("@/lib/ai/asistentes/cuota", () => ({
  consumirCuotaIA: h.consumirCuotaIA,
  devolverCuotaIA: h.devolverCuotaIA,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.db!.db,
}));

import { POST } from "../route";

const sseOk =
  'data: {"candidates":[{"content":{"parts":[{"text":"Diagnóstico listo"}]}}]}\n\n' +
  "data: [DONE]\n\n";

const authOk = (orgId: string | undefined = "org_A") => ({
  uid: "u1",
  organizationId: orgId,
  role: "editor",
  rolAplicacion: "GERENTE_PROYECTO",
  payload: {},
  error: null,
});

const postJson = (body: unknown) =>
  new NextRequest("http://localhost/api/copiloto", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer token-ok",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GEMINI_API_KEY = "clave-prueba";
  h.verifyRequestAuth.mockResolvedValue(authOk("org_A"));
  h.checkRateLimitAsync.mockResolvedValue({
    allowed: true,
    remaining: 59,
    resetIn: 0,
    limit: 60,
  });
  h.getActivePlan.mockResolvedValue("pro");
  h.consumirCuotaIA.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  h.devolverCuotaIA.mockResolvedValue(undefined);
  h.db = crearDbMemoria({
    "proyectos/p_A": {
      organizationId: "org_A",
      nombre: "Obra Norte",
      tipo: "Edificación",
      presupuesto: 100_000_000,
      costoReal: 45_000_000,
      avance: 50,
      fase: "ejecucion",
    },
    "proyectos/p_A/partes_diarios/2026-12-05": {
      fecha: "2026-12-05",
      clima: { condicion: "Despejado" },
      avance: [{ nombre: "Hormigón", cantidadHoy: 12, unidad: "m3" }],
      asistencia: [{ trabajadorId: "t1" }],
    },
    "proyectos/p_A/estados_de_pago/edp1": {
      numeroEdp: 1,
      montoTotalCobrado: 30_000_000,
      estadoPago: "pagado",
      fechaEmision: "2026-11-30",
    },
    "proyectos/p_B": {
      organizationId: "org_B",
      nombre: "Obra Secreta Org B",
      tipo: "Industrial",
      presupuesto: 999_000_000,
      costoReal: 888_000_000,
      avance: 10,
      fase: "ejecucion",
    },
    "proyectos/p_B/partes_diarios/2026-12-05": {
      fecha: "2026-12-05",
      clima: { condicion: "Lluvia secreta Org B" },
      actividades: "ACTIVIDAD_CONFIDENCIAL_ORG_B",
      totalTrabajadores: 42,
    },
    "proyectos/p_B/estados_de_pago/edpB1": {
      numeroEdp: 99,
      montoTotalCobrado: 777_000_000,
      estadoPago: "pendiente",
      fechaEmision: "2026-12-01",
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/copiloto — seguridad, validación y aislamiento multi-tenant", () => {
  it("sin sesión responde 401 y no consulta plan ni Firestore", async () => {
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await POST(postJson({ proyectoId: "p_A", message: "hola" }));
    expect(res.status).toBe(401);
    expect(h.getActivePlan).not.toHaveBeenCalled();
    expect(h.db!.consultas).toHaveLength(0);
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    h.checkRateLimitAsync.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetIn: 45_000,
      limit: 60,
    });
    const res = await POST(postJson({ proyectoId: "p_A", message: "hola" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("45");
    expect(h.getActivePlan).not.toHaveBeenCalled();
  });

  it("plan free responde 403 con upgrade:true", async () => {
    h.getActivePlan.mockResolvedValue("free");
    const res = await POST(postJson({ proyectoId: "p_A", message: "hola" }));
    expect(res.status).toBe(403);
    expect((await res.json()).upgrade).toBe(true);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("cuerpo no JSON responde 400", async () => {
    const res = await POST(postJson("{json-roto"));
    expect(res.status).toBe(400);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("cuerpo JSON null o arreglo responde 400 (no 500)", async () => {
    expect((await POST(postJson("null"))).status).toBe(400);
    expect((await POST(postJson("[]"))).status).toBe(400);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("sin proyectoId responde 400", async () => {
    const res = await POST(postJson({ message: "¿Cómo vamos?" }));
    expect(res.status).toBe(400);
  });

  it("aislamiento multi-tenant: proyecto de otra organización devuelve 404 y no lee sus subcolecciones ni llama a Gemini", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      postJson({
        proyectoId: "p_B",
        orgId: "org_B",
        message: "Dame los partes y estados de pago",
      }),
    );

    expect(res.status).toBe(404);
    expect(h.db!.consultas).toEqual([]);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aislamiento multi-tenant en action=health_score: proyecto ajeno devuelve 404", async () => {
    const res = await POST(
      postJson({ proyectoId: "p_B", action: "health_score" }),
    );
    expect(res.status).toBe(404);
    expect(h.db!.consultas).toEqual([]);
  });

  it("proyecto inexistente devuelve 404 sin consumir cuota IA", async () => {
    const res = await POST(
      postJson({ proyectoId: "no_existe", message: "Estado" }),
    );
    expect(res.status).toBe(404);
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("camino feliz action=health_score devuelve puntaje del proyecto propio sin consumir cuota", async () => {
    const res = await POST(
      postJson({ proyectoId: "p_A", action: "health_score" }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      health: { score: number; breakdown: Record<string, number>; nivel: string };
    };
    expect(json.health.score).toBeGreaterThan(0);
    expect(json.health.breakdown).toMatchObject({ costo: 40, cobro: 20 });
    expect(h.consumirCuotaIA).not.toHaveBeenCalled();
  });

  it("camino feliz streaming SSE envía contexto del proyecto propio y jamás datos de otra organización", async () => {
    let promptEnviado = "";
    const fetchMock = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        promptEnviado = String(init?.body ?? "");
        return new Response(sseOk, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      postJson({ proyectoId: "p_A", message: "Resume el avance" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");
    const text = await res.text();
    expect(text).toContain('"type":"health"');
    expect(text).toContain('"type":"text","text":"Diagnóstico listo"');
    expect(text).toContain("data: [DONE]");
    expect(promptEnviado).toContain("Obra Norte");
    expect(promptEnviado).not.toContain("Obra Secreta Org B");
    expect(promptEnviado).not.toContain("ACTIVIDAD_CONFIDENCIAL_ORG_B");
    expect(h.consumirCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_A", plan: "pro", uid: "u1" }),
    );
  });
});
