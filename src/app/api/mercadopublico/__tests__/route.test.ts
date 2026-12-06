import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const h = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  checkRateLimitAsync: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: h.verifyRequestAuth,
}));

vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: h.checkRateLimitAsync,
  rateLimitHeaders: () => ({ "X-RateLimit-Remaining": "99" }),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));

import { GET } from "../route";

const getReq = (qs = "") =>
  new NextRequest(`http://localhost/api/mercadopublico${qs}`, {
    headers: { authorization: "Bearer tok" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.MERCADO_PUBLICO_TICKET = "TICKET-SECRETO-TEST";
  h.verifyRequestAuth.mockResolvedValue({
    uid: "u1",
    organizationId: "org_A",
    role: "editor",
    rolAplicacion: "JEFE_TERRENO",
    payload: {},
    error: null,
  });
  h.checkRateLimitAsync.mockResolvedValue({
    allowed: true,
    remaining: 99,
    resetIn: 0,
    limit: 100,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/mercadopublico", () => {
  it("sin sesión responde 401 y no llama a ChileCompra", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });

    const res = await GET(getReq("?fecha=06122026"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    h.checkRateLimitAsync.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetIn: 40_000,
      limit: 100,
    });
    const res = await GET(getReq("?fecha=06122026"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("40");
  });

  it("sin MERCADO_PUBLICO_TICKET responde 503 con TICKET_MISSING", async () => {
    delete process.env.MERCADO_PUBLICO_TICKET;
    const res = await GET(getReq("?fecha=06122026"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("TICKET_MISSING");
  });

  it("fecha ausente o con formato distinto a 8 dígitos responde 400", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect((await GET(getReq())).status).toBe(400);
    expect((await GET(getReq("?fecha=1234"))).status).toBe(400);
    expect((await GET(getReq("?fecha=no-es-fecha"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("camino feliz consulta ChileCompra con fecha saneada y oculta el ticket en la respuesta", async () => {
    const licitaciones = { Cantidad: 1, Listado: [{ CodigoExterno: "1234-LP26" }] };
    let url = "";
    const fetchMock = vi.fn(async (u: string | URL | Request) => {
      url = String(u);
      return new Response(JSON.stringify(licitaciones), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(getReq("?fecha=06-12-2026"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=300");
    const cuerpo = await res.json();
    expect(cuerpo).toEqual(licitaciones);
    expect(JSON.stringify(cuerpo)).not.toContain("TICKET-SECRETO-TEST");

    expect(url).toContain("fecha=06122026");
    expect(url).toContain("ticket=TICKET-SECRETO-TEST");
  });

  it("error HTTP de Mercado Público responde 502 y error de red 503 sin filtrar ticket", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("fail", { status: 500 })));
    const r502 = await GET(getReq("?fecha=06122026"));
    expect(r502.status).toBe(502);
    expect(JSON.stringify(await r502.json())).not.toContain("TICKET-SECRETO-TEST");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("timeout con TICKET-SECRETO-TEST");
      }),
    );
    const r503 = await GET(getReq("?fecha=06122026"));
    spy.mockRestore();
    expect(r503.status).toBe(503);
    expect(JSON.stringify(await r503.json())).not.toContain("TICKET-SECRETO-TEST");
  });
});
