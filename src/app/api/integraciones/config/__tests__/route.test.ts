import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  sesion: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: h.sesion }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  API_RATE_LIMIT: {},
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db!.db }));

import { GET, PUT } from "../route";
import { leerSecretoIntegracion } from "@/lib/services/integraciones/secretosIntegracion";

const RUTA = "organizaciones/org_A/integraciones";
const req = (body?: unknown) =>
  new NextRequest("http://localhost/api/integraciones/config", {
    method: body ? "PUT" : "GET",
    headers: { authorization: "Bearer tok", "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const guardado = (id: string) => h.db!.docs.get(`${RUTA}/${id}`)!;

beforeEach(() => {
  vi.stubEnv("INTEGRACIONES_SECRET_KEY", "ab".repeat(32));
  h.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org_A", role: "owner" } });
  h.db = crearDbMemoria({
    [`${RUTA}/google-maps`]: { apiKey: "AIza-antigua-en-claro", restriccionDominio: "obrapro.cl" },
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("/api/integraciones/config", () => {
  it("guarda la clave cifrada y nunca la devuelve", async () => {
    const res = await PUT(req({ id: "openweather", values: { apiKey: "clave-nueva-123456", unidades: "metric" } }));
    expect(res.status).toBe(200);
    const d = guardado("openweather");
    expect(JSON.stringify(d)).not.toContain("clave-nueva-123456");
    expect(d.unidades).toBe("metric");
    const lista = await (await GET(req())).text();
    expect(lista).not.toContain("clave-nueva-123456");
    expect(lista).not.toContain("AIza-antigua-en-claro");
    expect(lista).toContain("••••3456");
    expect(await leerSecretoIntegracion("org_A", "openweather", "apiKey")).toBe("clave-nueva-123456");
  });

  it("una clave antigua en claro sigue sirviendo y queda cifrada al usarla", async () => {
    expect(await leerSecretoIntegracion("org_A", "google-maps", "apiKey")).toBe("AIza-antigua-en-claro");
    const d = guardado("google-maps");
    expect(d.apiKey).toBeUndefined();
    expect(d.restriccionDominio).toBe("obrapro.cl");
    expect(await leerSecretoIntegracion("org_A", "google-maps", "apiKey")).toBe("AIza-antigua-en-claro");
  });

  it("sin clave de cifrado lee lo antiguo pero no guarda nada nuevo", async () => {
    vi.stubEnv("INTEGRACIONES_SECRET_KEY", "");
    expect(await leerSecretoIntegracion("org_A", "google-maps", "apiKey")).toBe("AIza-antigua-en-claro");
    const res = await PUT(req({ id: "openweather", values: { apiKey: "clave-nueva-123456" } }));
    expect(res.status).toBe(409);
    expect(h.db!.docs.has(`${RUTA}/openweather`)).toBe(false);
  });

  it("una clave vacía conserva la anterior y los campos desconocidos se descartan", async () => {
    await PUT(req({ id: "openweather", values: { apiKey: "clave-nueva-123456" } }));
    await PUT(req({ id: "openweather", values: { apiKey: "", inventado: "x" } }));
    expect(await leerSecretoIntegracion("org_A", "openweather", "apiKey")).toBe("clave-nueva-123456");
    expect(guardado("openweather").inventado).toBeUndefined();
  });

  it("rechaza integraciones desconocidas y a quien no es administrador", async () => {
    expect((await PUT(req({ id: "openfactura", values: {} }))).status).toBe(400);
    h.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    expect((await GET(req())).status).toBe(403);
    expect(h.sesion).toHaveBeenLastCalledWith(expect.anything(), ["SUPER_ADMIN", "ADMIN"]);
  });
});
