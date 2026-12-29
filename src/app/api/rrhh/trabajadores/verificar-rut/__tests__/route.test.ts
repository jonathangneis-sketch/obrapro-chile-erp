import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({ sesion: vi.fn(), get: vi.fn(), donde: vi.fn() }));

vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion, ROLES_NOMINA: ["RRHH"] }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: vi.fn(async () => ({ allowed: true })) }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    const q = {
      where: (...a: unknown[]) => (m.donde(...a), q),
      select: () => q,
      get: m.get,
    };
    return { collection: () => q };
  },
}));

import { POST } from "../route";

const llamar = (rut: unknown) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/trabajadores/verificar-rut", {
      method: "POST",
      body: JSON.stringify({ rut, organizationId: "ajena" }),
    }),
  );
const ficha = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u", organizationId: "org1" } });
  m.get.mockResolvedValue({
    docs: [
      ficha("abc", { rut: "12.345.678-5", estado: "activo", nombres: "Ana", apellidos: "Soto" }),
      ficha("11222333-9", { estado: "finiquitado", nombres: "Luis", apellidos: "Paz" }),
    ],
  });
});

describe("POST /api/rrhh/trabajadores/verificar-rut", () => {
  it("detecta el duplicado aunque cambie el formato, solo en la organización del token", async () => {
    expect(await (await llamar("123456785")).json()).toEqual({ estado: "vigente", nombre: "Ana Soto" });
    expect(m.donde).toHaveBeenCalledWith("organizationId", "==", "org1");
  });

  it("distingue al desvinculado, incluso si el RUT solo está en el id", async () => {
    expect(await (await llamar("11.222.333-9")).json()).toEqual({ estado: "desvinculado", nombre: "Luis Paz" });
  });

  it("libre si no existe; 400 si el RUT no es válido", async () => {
    expect(await (await llamar("7.654.321-6")).json()).toEqual({ estado: "libre" });
    expect((await llamar("123")).status).toBe(400);
  });

  it("sin permiso no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "No." });
    expect((await llamar("12.345.678-5")).status).toBe(403);
    expect(m.get).not.toHaveBeenCalled();
  });
});
