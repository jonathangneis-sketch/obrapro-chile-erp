import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  modulo: vi.fn(),
  gets: { trabajadores: vi.fn(), liquidaciones_sueldo: vi.fn() } as Record<string, ReturnType<typeof vi.fn<() => unknown>>>,
  donde: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => {
      const consulta: { where: (...a: unknown[]) => unknown; limit: () => unknown; get: () => unknown } = {
        where: (...a: unknown[]) => {
          m.donde(nombre, ...a);
          return consulta;
        },
        limit: () => consulta,
        get: () => m.gets[nombre](),
      };
      return consulta;
    },
  }),
}));

import { GET } from "../route";

const llamar = () =>
  GET(new NextRequest("http://localhost/api/finanzas/nomina-proyectada", { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "GERENTE_PROYECTO" } });
  m.limite.mockResolvedValue({ allowed: true });
  m.modulo.mockResolvedValue({ ok: true });
  m.gets.trabajadores.mockResolvedValue({
    docs: [
      { id: "a", data: () => ({ sueldoBase: 800000, nombres: "Ana" }) },
      { id: "b", data: () => ({ nombres: "Beto" }) },
    ],
  });
  m.gets.liquidaciones_sueldo.mockResolvedValue({ docs: [] });
});

describe("GET /api/finanzas/nomina-proyectada", () => {
  it("lo ven nómina y gerente de proyecto, no jefe de terreno ni bodeguero", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR", "GERENTE_PROYECTO"]));
    expect(roles).not.toContain("JEFE_TERRENO");
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin Finanzas en el plan responde 402 y no lee sueldos", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Finanzas no está incluido en el plan actual." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "finanzas");
    expect(m.gets.trabajadores).not.toHaveBeenCalled();
  });

  it("sin permiso: no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.gets.trabajadores).not.toHaveBeenCalled();
  });

  it("devuelve una cifra agregada, sin nombres ni sueldos individuales", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["sinSueldo", "totalMensual", "trabajadoresActivos"]);
    expect(body.totalMensual).toBeGreaterThan(800000);
    expect(body.trabajadoresActivos).toBe(2);
    expect(body.sinSueldo).toBe(1);
    const texto = JSON.stringify(body);
    expect(texto).not.toContain("Ana");
    expect(texto).not.toContain("Beto");
  });

  it("lee trabajadores y liquidaciones solo de la organización del token", async () => {
    await llamar();
    expect(m.donde).toHaveBeenCalledWith("trabajadores", "organizationId", "==", "org1");
    expect(m.donde).toHaveBeenCalledWith("liquidaciones_sueldo", "organizationId", "==", "org1");
    expect(m.donde).toHaveBeenCalledWith("trabajadores", "estado", "==", "activo");
  });

  it("busca liquidaciones solo de los períodos recientes (actual y 3 meses atrás, hora de Chile)", async () => {
    // 1-feb-2027 01:00 UTC = 31-ene-2027 22:00 en Chile: el período actual es 2027-01.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-02-01T01:00:00Z"));
    try {
      await llamar();
    } finally {
      vi.useRealTimers();
    }
    expect(m.donde).toHaveBeenCalledWith("liquidaciones_sueldo", "periodo", "in", [
      "2027-01",
      "2026-12",
      "2026-11",
      "2026-10",
    ]);
  });

  it("límite de solicitudes: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    expect((await llamar()).status).toBe(429);
    expect(m.gets.trabajadores).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el error", async () => {
    m.gets.trabajadores.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
