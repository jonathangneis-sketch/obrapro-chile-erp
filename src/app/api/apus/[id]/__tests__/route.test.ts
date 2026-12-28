import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  getById: vi.fn(),
  batchUpdate: vi.fn(),
  batchSet: vi.fn(),
  batchDelete: vi.fn(),
  commit: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", async (original) => ({
  ...(await original<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: m.auth,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true }),
  getClientIp: () => "1.1.1.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));
vi.mock("@/lib/repositories/APUAdminRepository", () => ({
  apuAdminRepository: { getById: m.getById, delete: vi.fn() },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: () => ({
        collection: () => ({ get: async () => ({ docs: [] }), doc: () => ({}) }),
      }),
    }),
    batch: () => ({ update: m.batchUpdate, set: m.batchSet, delete: m.batchDelete, commit: m.commit }),
  }),
}));

import { PUT } from "../route";

const existente = {
  id: "apu1",
  organizationId: "org1",
  codigo: "APU-1",
  version: 1,
  estado: "BORRADOR",
  descripcion: "Radier",
  unidad: "m2",
  rendimientoDiario: 10,
  leyesSocialesPct: 0,
  detalles: [],
  recursosIds: [],
  costoDirecto: 0,
  creadoEn: "2026-01-01T00:00:00.000Z",
  actualizadoEn: "2026-01-01T00:00:00.000Z",
};

const llamar = (body: unknown) =>
  PUT(new Request("http://localhost/api/apus/apu1", { method: "PUT", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "apu1" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.mockResolvedValue({ error: null, uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "PRESUPUESTADOR" });
  m.getById.mockResolvedValue(existente);
  m.commit.mockResolvedValue(undefined);
});

describe("PUT /api/apus/[id] — lista blanca de campos", () => {
  it("un body con organizationId ajeno no cambia la organización", async () => {
    const res = await llamar({ organizationId: "org-ajena", id: "otro", creadoEn: "x", descripcion: "Radier 10 cm" });
    expect(res.status).toBe(200);
    const escrito = m.batchUpdate.mock.calls[0][1] as Record<string, unknown>;
    expect(escrito.descripcion).toBe("Radier 10 cm");
    expect(escrito).not.toHaveProperty("organizationId");
    expect(escrito).not.toHaveProperty("id");
    expect(escrito).not.toHaveProperty("creadoEn");
    const devuelto = await res.json();
    expect(devuelto.organizationId).toBe("org1");
    expect(devuelto.id).toBe("apu1");
  });

  it("el costo directo no lo fija el cliente: lo recalcula el servidor", async () => {
    await llamar({ costoDirecto: 999999, recursosIds: ["x"] });
    const escrito = m.batchUpdate.mock.calls[0][1] as Record<string, unknown>;
    expect(escrito.costoDirecto).toBe(0);
    expect(escrito.recursosIds).toEqual([]);
  });

  it("APU de otra organización: 404 y no escribe", async () => {
    m.getById.mockResolvedValue(null);
    const res = await llamar({ descripcion: "x" });
    expect(res.status).toBe(404);
    expect(m.commit).not.toHaveBeenCalled();
  });
});

describe("PUT /api/apus/[id] — números inválidos", () => {
  const linea = (extra: Record<string, unknown> = {}, recurso: Record<string, unknown> = {}) => ({
    id: "d1",
    rendimiento: 2,
    factorAjuste: 1.05,
    recurso: { recursoId: "r1", categoria: "MATERIAL", precioSnapshot: 1000, ...recurso },
    ...extra,
  });

  it.each([
    ["leyesSocialesPct texto", { leyesSocialesPct: "abc" }, "leyesSocialesPct"],
    ["rendimiento inválido", { detalles: [linea({ rendimiento: Number.NaN })] }, "rendimiento inválido"],
    ["rendimiento texto", { detalles: [linea({ rendimiento: "dos" })] }, "rendimiento inválido"],
    ["factorAjuste en 0", { detalles: [linea({ factorAjuste: 0 })] }, "factorAjuste inválido"],
    ["precioSnapshot texto", { detalles: [linea({}, { precioSnapshot: "mil" })] }, "precioSnapshot inválido"],
  ])("400 y no guarda con %s", async (_n, body, texto) => {
    const res = await llamar(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain(texto);
    expect(m.commit).not.toHaveBeenCalled();
    expect(m.batchUpdate).not.toHaveBeenCalled();
  });
});

