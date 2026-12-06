import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  checkRateLimitAsync: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: h.verifyRequestAuth,
}));

vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: h.checkRateLimitAsync,
  rateLimitHeaders: () => ({ "X-RateLimit-Remaining": "19" }),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.db!.db,
}));

import { GET } from "../route";

const getReq = (qs = "") =>
  new NextRequest(`http://localhost/api/integraciones/openweather${qs}`, {
    headers: { authorization: "Bearer tok" },
  });

const respuestaOwmOk = () =>
  new Response(
    JSON.stringify({
      weather: [{ id: 800, description: "cielo claro", icon: "01d" }],
      main: { temp: 22.6, feels_like: 21.4, humidity: 45, pressure: 1015 },
      wind: { speed: 5 },
      visibility: 10_000,
      name: "Santiago",
      sys: { country: "CL" },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.OPENWEATHER_API_KEY;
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
    remaining: 19,
    resetIn: 0,
    limit: 20,
  });
  h.db = crearDbMemoria({
    "organizaciones/org_A/integraciones/openweather": {
      apiKey: "key-org-A",
    },
    "organizaciones/org_B/integraciones/openweather": {
      apiKey: "key-secreta-org-B",
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/integraciones/openweather", () => {
  it("sin sesión responde 401 y no llama a OpenWeather", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });

    const res = await GET(getReq("?lat=-33.45&lng=-70.66"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    h.checkRateLimitAsync.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetIn: 15_000,
      limit: 20,
    });
    const res = await GET(getReq("?lat=-33.45&lng=-70.66"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("15");
  });

  it("sin coordenadas o en (0, 0) responde 400", async () => {
    expect((await GET(getReq())).status).toBe(400);
    expect((await GET(getReq("?lat=0&lng=0"))).status).toBe(400);
  });

  it("aislamiento multi-tenant: usa solo la API key de la org del token y nunca la de otra org", async () => {
    h.db = crearDbMemoria({
      "organizaciones/org_B/integraciones/openweather": {
        apiKey: "key-secreta-org-B",
      },
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    // org_A no tiene clave configurada y tampoco hay env var → 503 (no toma la de org_B)
    const res = await GET(getReq("?lat=-33.45&lng=-70.66&organizationId=org_B"));
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("camino feliz usa clave de org_A y transforma unidades para Parte Diario", async () => {
    let url = "";
    const fetchMock = vi.fn(async (u: string | URL | Request) => {
      url = String(u);
      return respuestaOwmOk();
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(getReq("?lat=-33.45&lng=-70.66"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=900");
    const json = (await res.json()) as {
      condicion: string;
      temperatura: number;
      viento: number;
      visibilidad: number;
      ciudad: string;
    };
    expect(json).toMatchObject({
      condicion: "Despejado",
      temperatura: 23,
      viento: 18,
      visibilidad: 10,
      ciudad: "Santiago",
    });

    expect(url).toContain("appid=key-org-A");
    expect(url).not.toContain("key-secreta-org-B");
  });

  it("error HTTP de OpenWeather devuelve 502 sin filtrar mensaje del proveedor", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ message: "Invalid API key secreto-xyz" }), {
          status: 401,
        }),
      ),
    );
    const res = await GET(getReq("?lat=-33.45&lng=-70.66"));
    spy.mockRestore();
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-xyz");
  });

  it("fallo de red devuelve 503 sin detalles internos", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("socket hang up interno");
      }),
    );
    const res = await GET(getReq("?lat=-33.45&lng=-70.66"));
    spy.mockRestore();
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("socket hang up");
  });
});
