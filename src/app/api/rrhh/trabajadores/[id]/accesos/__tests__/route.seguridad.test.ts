import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  listar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/repositories/PortalSeguridadRepository", () => ({
  portalSeguridadRepository: { listarAccesos: m.listar },
}));

import { GET } from "../route";

const llamar = (id = "t1") =>
  GET(new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/accesos`, { headers: { Authorization: "Bearer t" } }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.listar.mockResolvedValue([{ resultado: "ok" }]);
});

describe("GET /api/rrhh/trabajadores/[id]/accesos (seguridad)", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin sesión: 401 y no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.listar).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no lee nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.listar).not.toHaveBeenCalled();
  });

  it("lee con la organización de la sesión y el trabajador de la URL, con tope de 20", async () => {
    const res = await llamar("t9");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accesos: [{ resultado: "ok" }] });
    expect(m.listar).toHaveBeenCalledWith("org1", "t9", 20);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.listar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
