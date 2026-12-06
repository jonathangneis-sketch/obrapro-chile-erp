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
  rateLimitHeaders: () => ({ "X-RateLimit-Remaining": "9" }),
  GEOCODE_RATE_LIMIT: { windowMs: 60_000, max: 10 },
}));

import { GET } from "../route";

const getReq = (qs = "") =>
  new NextRequest(`http://localhost/api/geocode${qs}`, {
    headers: { authorization: "Bearer tok" },
  });

beforeEach(() => {
  vi.clearAllMocks();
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
    remaining: 9,
    resetIn: 0,
    limit: 10,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/geocode", () => {
  it("sin sesión responde 401 y no llama al servicio externo", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });

    const res = await GET(getReq("?q=Providencia%201234"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    h.checkRateLimitAsync.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetIn: 20_000,
      limit: 10,
    });

    const res = await GET(getReq("?q=Providencia%201234"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("20");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dirección ausente o menor a 3 caracteres responde 400", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect((await GET(getReq())).status).toBe(400);
    expect((await GET(getReq("?q=ab"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("camino feliz reenvía consulta saneada a Nominatim con filtro Chile", async () => {
    const mockData = [
      { display_name: "Providencia 1234, Santiago, Chile", lat: "-33.43", lon: "-70.62" },
    ];
    let urlLlamada = "";
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      urlLlamada = String(url);
      return new Response(JSON.stringify(mockData), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(getReq("?q=Providencia%201234"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=300");
    expect(await res.json()).toEqual(mockData);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(urlLlamada).toContain("nominatim.openstreetmap.org/search");
    expect(urlLlamada).toContain("countrycodes=cl");
    expect(urlLlamada).toContain("limit=5");
  });

  it("error HTTP de Nominatim responde 502 y error de red responde 503 sin filtrar detalles", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("err", { status: 500 })));
    expect((await GET(getReq("?q=Las%20Condes"))).status).toBe(502);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED detalle interno");
      }),
    );
    const res503 = await GET(getReq("?q=Las%20Condes"));
    spy.mockRestore();
    expect(res503.status).toBe(503);
    expect(JSON.stringify(await res503.json())).not.toContain("ECONNREFUSED");
  });
});
