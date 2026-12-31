import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  listByOrganization: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiAuth", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiAuth")>("@/lib/auth/apiAuth");
  return {
    ...real,
    verifyRequestAuth: m.auth,
  };
});
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));
vi.mock("@/lib/repositories/APUAdminRepository", () => ({
  apuAdminRepository: { listByOrganization: m.listByOrganization },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
}));

import { GET, POST } from "../route";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia/defaults";

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.auth.mockResolvedValue({
    error: null,
    uid: "u1",
    organizationId: "org-1",
    role: "editor",
    rolAplicacion: "PRESUPUESTADOR",
  });
  m.listByOrganization.mockResolvedValue([]);
  m.db = crearDbMemoria();
});

describe("GET /api/apus", () => {
  it("401 sin sesión", async () => {
    m.auth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await GET(new Request("http://localhost/api/apus"));
    expect(res.status).toBe(401);
  });

  it("429 cuando supera rate limit", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    const res = await GET(new Request("http://localhost/api/apus"));
    expect(res.status).toBe(429);
  });

  it("200 consulta solo con organizationId del token", async () => {
    m.listByOrganization.mockResolvedValue([{ id: "a1", organizationId: "org-1" }]);
    const res = await GET(new Request("http://localhost/api/apus?organizationId=org-ajena"));
    expect(res.status).toBe(200);
    expect(m.listByOrganization).toHaveBeenCalledWith("org-1");
  });

  it("500 sin exponer e.message crudo si el repositorio falla", async () => {
    m.listByOrganization.mockRejectedValue(new Error("SENSITIVE_DB_ERROR_999"));
    const res = await GET(new Request("http://localhost/api/apus"));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("SENSITIVE_DB_ERROR_999");
  });
});

describe("POST /api/apus", () => {
  it("401 sin sesión", async () => {
    m.auth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await POST(new Request("http://localhost/api/apus", { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
  });

  it("403 para rol lector", async () => {
    m.auth.mockResolvedValue({
      error: null,
      uid: "u-lec",
      organizationId: "org-1",
      role: "lector",
    });
    const res = await POST(
      new Request("http://localhost/api/apus", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Radier" }),
      }),
    );
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con body no JSON", async () => {
    const res = await POST(
      new Request("http://localhost/api/apus", { method: "POST", body: "{invalido" }),
    );
    expect(res.status).toBe(400);
  });

  it("201 estampa organizationId del token e ignora costoDirecto y recursosIds del cliente", async () => {
    const res = await POST(
      new Request("http://localhost/api/apus", {
        method: "POST",
        body: JSON.stringify({
          organizationId: "org-ajena",
          descripcion: "Hormigón H25",
          unidad: "m3",
          costoDirecto: 999999,
          recursosIds: ["hack"],
        }),
      }),
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      id: string;
      organizationId: string;
      costoDirecto: number;
      recursosIds: string[];
    };
    expect(data.organizationId).toBe("org-1");
    expect(data.costoDirecto).toBe(0);
    expect(data.recursosIds).toEqual([]);
    const doc = m.db!.docs.get(`apus/${data.id}`);
    expect(doc?.organizationId).toBe("org-1");
  });

  it("un APU nuevo sin leyes sociales parte con el valor por defecto, no con 0 %", async () => {
    const crear = async (cuerpo: object) =>
      (await (
        await POST(
          new Request("http://localhost/api/apus", { method: "POST", body: JSON.stringify(cuerpo) }),
        )
      ).json()) as { leyesSocialesPct: number };
    expect((await crear({})).leyesSocialesPct).toBe(CONFIGURACION_ECONOMICA_DEFAULT.leyesSocialesPct);
    expect((await crear({ leyesSocialesPct: 0 })).leyesSocialesPct).toBe(0);
  });

  const linea = (extra: Record<string, unknown> = {}, recurso: Record<string, unknown> = {}) => ({
    id: "d1",
    rendimiento: 2,
    factorAjuste: 1.05,
    recurso: { recursoId: "r1", categoria: "MATERIAL", precioSnapshot: 1000, ...recurso },
    ...extra,
  });
  const postear = (body: unknown) =>
    POST(new Request("http://localhost/api/apus", { method: "POST", body: JSON.stringify(body) }));

  it.each([
    ["leyesSocialesPct texto", { leyesSocialesPct: "abc" }, "leyesSocialesPct"],
    ["leyesSocialesPct negativo", { leyesSocialesPct: -1 }, "leyesSocialesPct"],
    ["rendimiento inválido", { detalles: [linea({ rendimiento: "x" })] }, "rendimiento inválido"],
    ["factorAjuste en 0", { detalles: [linea({ factorAjuste: 0 })] }, "factorAjuste inválido"],
    ["precioSnapshot negativo", { detalles: [linea({}, { precioSnapshot: -5 })] }, "precioSnapshot inválido"],
  ])("400 y no guarda con %s", async (_n, body, texto) => {
    const res = await postear(body);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain(texto);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("201 con detalles válidos calcula un costo finito", async () => {
    const res = await postear({ detalles: [linea()] });
    expect(res.status).toBe(201);
    const data = (await res.json()) as { costoDirecto: number };
    expect(Number.isFinite(data.costoDirecto)).toBe(true);
    expect(data.costoDirecto).toBe(2100);
  });
});

describe("POST /api/apus — rol", () => {
  const crear = () => POST(new Request("http://localhost/api/apus", { method: "POST", body: "{}" }));

  it.each(["BODEGUERO", "RRHH", "CONTADOR", "ITO", undefined])("editor con rol %s: 403 y no escribe", async (rolAplicacion) => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org-1", role: "editor", rolAplicacion });
    expect((await crear()).status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("dueño con token antiguo, sin rol de aplicación: no se le bloquea", async () => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org-1", role: "owner" });
    expect((await crear()).status).not.toBe(403);
  });

  it("token con empresa pero sin tenencia: 403", async () => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org-1" });
    expect((await crear()).status).toBe(403);
  });

  it("lector: 403 aunque su rol sea alto", async () => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org-1", role: "lector", rolAplicacion: "ADMIN" });
    expect((await crear()).status).toBe(403);
  });
});

describe("POST /api/apus — lista blanca", () => {
  it("no guarda campos que no sean editables", async () => {
    const res = await POST(
      new Request("http://localhost/api/apus", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Muro", inyectado: "x", creadoPor: "otro", costoDirecto: 999 }),
      }),
    );
    expect(res.status).toBe(201);
    const guardado = m.db!.escrituras.find((e) => e.ruta.startsWith("apus/"))!.data!;
    expect(guardado.descripcion).toBe("Muro");
    expect(guardado).not.toHaveProperty("inyectado");
    expect(guardado).not.toHaveProperty("creadoPor");
    expect(guardado.costoDirecto).not.toBe(999);
  });
});
