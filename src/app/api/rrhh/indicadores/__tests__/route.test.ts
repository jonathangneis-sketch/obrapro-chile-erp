import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  indicadores: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/services/dtChileService", () => ({ obtenerIndicadoresLaborales: m.indicadores }));

import { GET } from "../route";

const datos = {
  imm: null,
  uf: 39000,
  utm: 68000,
  topeUF: 90,
  topeUFPesos: 3_510_000,
  fecha: "2026-11-25",
  fuente: "mindicador.cl",
};

const llamar = () =>
  GET(new NextRequest("http://localhost/api/rrhh/indicadores", { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.indicadores.mockResolvedValue(datos);
});

describe("GET /api/rrhh/indicadores", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no consulta la fuente externa", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.indicadores).not.toHaveBeenCalled();
  });

  it("entrega los indicadores con caché solo privada del navegador", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, indicadores: datos });
    const cache = res.headers.get("Cache-Control") ?? "";
    expect(cache).toContain("private");
    expect(cache).not.toContain("public");
    expect(cache).not.toContain("s-maxage");
    expect(res.headers.get("Vary")).toContain("Authorization");
  });

  it("falla de la fuente externa: 500 genérico, sin filtrar el error", async () => {
    m.indicadores.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
