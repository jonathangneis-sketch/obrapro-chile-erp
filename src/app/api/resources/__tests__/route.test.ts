import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  listActive: vi.fn(),
  listInactive: vi.fn(),
  createResource: vi.fn(),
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
vi.mock("@/lib/services/ResourceService", () => ({
  ResourceService: class {
    listActiveResources = m.listActive;
    listInactiveResources = m.listInactive;
    createResource = m.createResource;
  },
}));

import { GET, POST } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.auth.mockResolvedValue({
    error: null,
    uid: "u1",
    organizationId: "org-1",
    role: "editor",
    rolAplicacion: "ADMIN",
  });
  m.listActive.mockResolvedValue([]);
  m.listInactive.mockResolvedValue([]);
  m.createResource.mockImplementation(async (data: Record<string, unknown>) => ({
    ...data,
    codigo: "MAT-001",
    activo: true,
  }));
});

describe("GET /api/resources", () => {
  it("401 sin sesión", async () => {
    m.auth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    expect((await GET(new Request("http://localhost/api/resources"))).status).toBe(401);
  });

  it("200 lista activos por defecto e inactivos con status=inactive, siempre por org del token", async () => {
    expect((await GET(new Request("http://localhost/api/resources"))).status).toBe(200);
    expect(m.listActive).toHaveBeenCalledWith("org-1");

    expect((await GET(new Request("http://localhost/api/resources?status=inactive"))).status).toBe(200);
    expect(m.listInactive).toHaveBeenCalledWith("org-1");
  });

  it("500 sin filtrar e.message crudo", async () => {
    m.listActive.mockRejectedValue(new Error("INTERNAL_SECRET_STACK_777"));
    const res = await GET(new Request("http://localhost/api/resources"));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("INTERNAL_SECRET_STACK_777");
  });
});

describe("POST /api/resources", () => {
  it("401 sin sesión y 403 para rol lector", async () => {
    m.auth.mockResolvedValueOnce({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    expect((await POST(new Request("http://localhost/api/resources", { method: "POST", body: "{}" }))).status).toBe(401);

    m.auth.mockResolvedValueOnce({
      error: null,
      uid: "u-lec",
      organizationId: "org-1",
      role: "lector",
    });
    expect((await POST(new Request("http://localhost/api/resources", { method: "POST", body: "{}" }))).status).toBe(403);
    expect(m.createResource).not.toHaveBeenCalled();
  });

  it("400 con body no JSON", async () => {
    const res = await POST(
      new Request("http://localhost/api/resources", { method: "POST", body: "{roto" }),
    );
    expect(res.status).toBe(400);
  });

  it("201 pisa organizationId/tenantId del body con la org del token", async () => {
    const res = await POST(
      new Request("http://localhost/api/resources", {
        method: "POST",
        body: JSON.stringify({
          organizationId: "org-ajena",
          tenantId: "org-ajena",
          nombre: "Cemento Especial",
          unidad: "saco",
          categoria: "MATERIAL",
          precioUnitario: 4800,
        }),
      }),
    );
    expect(res.status).toBe(201);
    const pasado = m.createResource.mock.calls[0][0] as Record<string, unknown>;
    expect(pasado.organizationId).toBe("org-1");
    expect(pasado).not.toHaveProperty("tenantId");
  });

  it.each([
    ["texto", "4800"],
    ["negativo", -1],
    ["null", null],
  ])("400 y no crea con precioBase %s", async (_n, precioBase) => {
    const res = await POST(
      new Request("http://localhost/api/resources", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Cemento", categoria: "MATERIAL", precioBase }),
      }),
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain("precioBase inválido");
    expect(m.createResource).not.toHaveBeenCalled();
  });

  it("201 con precioBase válido", async () => {
    const res = await POST(
      new Request("http://localhost/api/resources", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Cemento", categoria: "MATERIAL", precioBase: 4800 }),
      }),
    );
    expect(res.status).toBe(201);
  });

  it("solo llegan los campos de la lista blanca", async () => {
    await POST(
      new Request("http://localhost/api/resources", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Cemento", categoria: "MATERIAL", precioBase: 1, activo: false, codigo: "X", inyectado: 1 }),
      }),
    );
    const pasado = m.createResource.mock.calls[0][0] as Record<string, unknown>;
    expect(pasado).not.toHaveProperty("inyectado");
    expect(pasado).not.toHaveProperty("codigo");
    expect(pasado).not.toHaveProperty("activo");
  });
});

describe("POST /api/resources — quién mantiene el catálogo", () => {
  const crear = (rolAplicacion: string, role = "editor") => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org-1", role, rolAplicacion });
    return POST(
      new Request("http://localhost/api/resources", {
        method: "POST",
        body: JSON.stringify({ descripcion: "Cemento", categoria: "MATERIAL", precioBase: 1 }),
      }),
    );
  };

  it("el bodeguero sigue creando recursos", async () => {
    expect((await crear("BODEGUERO")).status).toBe(201);
  });

  it.each<[string, string?]>([["RRHH"], ["CONTADOR"], ["ITO"], ["BODEGUERO", "lector"]])("%s %s no crea", async (rol, role) => {
    expect((await crear(rol, role)).status).toBe(403);
    expect(m.createResource).not.toHaveBeenCalled();
  });
});
