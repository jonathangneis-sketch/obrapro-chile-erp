import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  marcarPagada: vi.fn(),
  auditoria: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { marcarPagada: m.marcarPagada },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "10.0.0.1",
}));

import { POST } from "../route";

const llamar = (id = "liq1", cuerpo: unknown = {}) =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/pagar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "CONTADOR" },
  });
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

  it("sin permiso: responde con el estado de la sesión y no paga", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Sin permiso." });
    expect(m.marcarPagada).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no paga", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("id vacío: 400 y no paga", async () => {
    const res = await llamar("");
    expect(res.status).toBe(400);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no paga", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("límite de solicitudes superado: 429 y no paga", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.marcarPagada).not.toHaveBeenCalled();
  });

  it("liquidación de otra organización (no encontrada): 404 y sin auditoría", async () => {
    m.marcarPagada.mockResolvedValue({ ok: false, motivo: "no_encontrada" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain("no pertenece a tu organización");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("estado no pagable (p. ej. borrador): 409 con el detalle y sin auditoría", async () => {
    m.marcarPagada.mockResolvedValue({ ok: false, motivo: "estado_invalido", detalle: "está en borrador" });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("está en borrador");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("camino feliz: usa la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar("liq1", { organizationId: "orgAjena", realizadoPor: "otro", pagadaEn: "1999-01-01" });
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(true);
    expect(m.marcarPagada).toHaveBeenCalledTimes(1);
    const [id, org, pagadaEn] = m.marcarPagada.mock.calls[0];
    expect(id).toBe("liq1");
    expect(org).toBe("org1");
    expect(pagadaEn).toBe(cuerpo.pagadaEn);
    expect(pagadaEn).not.toBe("1999-01-01");

    expect(m.auditoria).toHaveBeenCalledTimes(1);
    const aud = m.auditoria.mock.calls[0][0];
    expect(aud).toMatchObject({
      organizationId: "org1",
      entidad: "liquidacion_sueldo",
      entidadId: "liq1",
      accion: "pagada",
      realizadoPor: "u1",
      rolUsuario: "CONTADOR",
      ipCliente: "10.0.0.1",
    });
    expect(JSON.stringify(aud)).not.toContain("orgAjena");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.marcarPagada.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
