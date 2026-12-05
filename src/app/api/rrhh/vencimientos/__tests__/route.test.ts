import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  get: vi.fn(),
  where: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: () => ({ where: m.where }) }),
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    diasFeriadoUsadosPorOrganizacion: async () => ({}),
    contratosPreviosPorOrganizacion: async () => ({}),
  },
}));

import { GET } from "../route";

const llamar = (qs = "") =>
  GET(new NextRequest(`http://localhost/api/rrhh/vencimientos${qs}`, { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  m.where.mockReturnValue({ get: m.get });
  m.get.mockResolvedValue({ docs: [] });
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" } });
});

describe("GET /api/rrhh/vencimientos — acceso", () => {
  it("pide sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("un miembro sin rol de nómina recibe 403 y no se lee la nómina", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.where).not.toHaveBeenCalled();
  });

  it("sin sesión válida: 401", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida o expirada." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.where).not.toHaveBeenCalled();
  });

  it("con rol de nómina: lee solo la organización del token", async () => {
    const res = await llamar("?resumen=1");
    expect(res.status).toBe(200);
    expect(m.where).toHaveBeenCalledWith("organizationId", "==", "org1");
    const body = await res.json();
    expect(body).toHaveProperty("resumen");
    expect(body).not.toHaveProperty("alertas");
  });
});
