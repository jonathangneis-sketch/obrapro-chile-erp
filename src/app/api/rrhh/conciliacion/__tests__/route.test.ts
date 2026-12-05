import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  listar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/repositories/AsistenciaAdminRepository", () => ({
  asistenciaAdminRepository: { listConHorasExtra: m.listar },
}));

import { GET } from "../route";

const llamar = (query = "") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/conciliacion${query}`, {
      headers: { Authorization: "Bearer t" },
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.listar.mockResolvedValue([{ id: "j1", horasExtra: 3 }]);
});

describe("GET /api/rrhh/conciliacion", () => {
  it("exige roles de nómina, no los de bodega ni terreno", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("sin permiso: responde con el estado de la sesión y no consulta jornadas", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.listar).not.toHaveBeenCalled();
  });

  it("lista las jornadas de la organización del token e ignora una organización en la URL", async () => {
    const res = await llamar("?organizationId=orgAjena");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: "j1", horasExtra: 3 }]);
    expect(m.listar).toHaveBeenCalledWith("org1");
    expect(m.listar).not.toHaveBeenCalledWith("orgAjena");
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.listar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
