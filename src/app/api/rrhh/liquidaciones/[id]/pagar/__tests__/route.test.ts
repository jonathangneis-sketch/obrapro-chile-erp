import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  limite: vi.fn(),
  marcarPagada: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { marcarPagada: m.marcarPagada },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const llamar = (id = "liq1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/pagar`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.modulo.mockResolvedValue({ ok: true });
  m.limite.mockResolvedValue({ allowed: true });
  m.marcarPagada.mockResolvedValue({ ok: true });
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/liquidaciones/[id]/pagar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no toca la liquidación", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.marcarPagada).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("módulo RRHH fuera del plan: 402 y no paga", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión, nunca del cliente", async () => {
    const res = await llamar("liqX");
    expect(res.status).toBe(200);
    expect(m.marcarPagada).toHaveBeenCalledWith("liqX", "org1", expect.any(String));
  });

  it("pago exitoso: deja rastro de auditoría con el actor", async () => {
    const res = await llamar();
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.pagadaEn).toEqual(expect.any(String));
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "liquidacion_sueldo",
        entidadId: "liq1",
        accion: "pagada",
        realizadoPor: "u1",
      }),
    );
  });

  it("liquidación inexistente o de otra organización: 404 sin auditoría", async () => {
    m.marcarPagada.mockResolvedValue({ ok: false, motivo: "no_encontrada" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("estado no pagable: 409 con el detalle", async () => {
    m.marcarPagada.mockResolvedValue({ ok: false, motivo: "estado", detalle: "ya está pagada" });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("ya está pagada");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.marcarPagada.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
