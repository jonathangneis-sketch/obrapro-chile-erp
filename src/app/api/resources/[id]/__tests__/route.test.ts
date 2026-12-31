import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  getResource: vi.fn(),
  updateResource: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: m.auth,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true }),
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));
vi.mock("@/lib/services/ResourceService", () => ({
  ResourceService: class {
    getResource = m.getResource;
    updateResource = m.updateResource;
    activateResource = m.activate;
    deactivateResource = m.deactivate;
  },
}));

import { PUT } from "../route";

const llamar = (body: unknown) =>
  PUT(new Request("http://localhost/api/resources/r1", { method: "PUT", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "r1" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "ADMIN" });
  m.getResource.mockResolvedValue({ id: "r1", organizationId: "org1" });
  m.updateResource.mockResolvedValue(undefined);
});

describe("PUT /api/resources/[id] — lista blanca de campos", () => {
  it("un body con organizationId ajeno no llega a update()", async () => {
    const res = await llamar({
      organizationId: "org-ajena",
      id: "otro",
      codigo: "MAT-9999",
      activo: false,
      actualizadoEn: "x",
      descripcion: "Cemento",
      precioBase: 5000,
    });
    expect(res.status).toBe(200);
    const [org, id, cambios] = m.updateResource.mock.calls[0];
    expect(org).toBe("org1");
    expect(id).toBe("r1");
    expect(cambios).toEqual({ descripcion: "Cemento", precioBase: 5000 });
  });

  it("recurso de otra organización: 404 y no actualiza", async () => {
    m.getResource.mockResolvedValue({ id: "r1", organizationId: "org-ajena" });
    const res = await llamar({ descripcion: "x" });
    expect(res.status).toBe(404);
    expect(m.updateResource).not.toHaveBeenCalled();
  });

  it("action deactivate sigue funcionando", async () => {
    const res = await llamar({ action: "deactivate" });
    expect(res.status).toBe(200);
    expect(m.deactivate).toHaveBeenCalledWith("org1", "r1");
  });

  it("precioBase inválido: 400 y no actualiza", async () => {
    for (const precioBase of ["5000", -1, null]) {
      const res = await llamar({ descripcion: "Cemento", precioBase });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toContain("precioBase inválido");
    }
    expect(m.updateResource).not.toHaveBeenCalled();
  });
});

describe("PUT /api/resources/[id] — bodeguero", () => {
  it.each([{ action: "activate" }, { action: "deactivate" }, { precioBase: 10 }])("sigue pudiendo: %j", async (body) => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "BODEGUERO" });
    expect((await llamar(body)).status).toBe(200);
  });

  it("contabilidad no modifica el catálogo", async () => {
    m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "CONTADOR" });
    expect((await llamar({ precioBase: 10 })).status).toBe(403);
  });
});
