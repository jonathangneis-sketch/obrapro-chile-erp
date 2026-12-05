import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionStaff, listarAccesos } = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  listarAccesos: vi.fn(),
}));

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff,
  ROLES_NOMINA: ["admin"],
}));
vi.mock("@/lib/repositories/PortalSeguridadRepository", () => ({
  portalSeguridadRepository: { listarAccesos },
}));

import { GET } from "../route";

const llamar = () =>
  GET(new NextRequest("http://localhost/api/rrhh/trabajadores/t1/accesos"), {
    params: Promise.resolve({ id: "t1" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionStaff.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1" },
  });
  listarAccesos.mockResolvedValue([{ resultado: "ok" }]);
});

describe("GET /api/rrhh/trabajadores/[id]/accesos", () => {
  it("lee solo de la organización de la sesión", async () => {
    const r = await llamar();
    expect(r.status).toBe(200);
    expect(listarAccesos).toHaveBeenCalledWith("org1", "t1", 20);
    expect((await r.json()).accesos).toHaveLength(1);
  });

  it("respeta el rechazo de la sesión", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 403, error: "No" });
    const r = await llamar();
    expect(r.status).toBe(403);
    expect(listarAccesos).not.toHaveBeenCalled();
  });

  it("devuelve 500 si falla la lectura", async () => {
    listarAccesos.mockRejectedValue(new Error("boom"));
    expect((await llamar()).status).toBe(500);
  });
});
