import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  actualizar: vi.fn(),
  auditoria: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/repositories/AsistenciaAdminRepository", () => ({
  asistenciaAdminRepository: { actualizarEstadoHorasExtra: m.actualizar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "10.0.0.1",
}));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false, id = "jor1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/conciliacion/${id}/aprobar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.actualizar.mockResolvedValue({
    anterior: { estadoHorasExtra: "pendiente", horasExtra: 3, horasExtraAprobadas: 0, trabajadorId: "t1", fecha: "2026-12-01" },
    horasAplicadas: 2,
  });
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/conciliacion/[id]/aprobar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar({ estado: "aprobado", horasAprobadas: 2 });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 2 });
    expect(res.status).toBe(403);
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar({ estado: "aprobado" });
    expect(res.status).toBe(401);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no escribe", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar({ estado: "aprobado" });
    expect(res.status).toBe(402);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("límite de aprobaciones superado: 429 y no escribe", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar({ estado: "aprobado" });
    expect(res.status).toBe(429);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400 y no escribe", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it.each([
    ["sin estado", {}],
    ["estado desconocido", { estado: "pendiente" }],
    ["estado con otra capitalización", { estado: "Aprobado" }],
    ["estado no textual", { estado: true }],
  ])("estado inválido (%s): 400 y no escribe", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("jornada inexistente o de otra organización: 404 y sin auditoría", async () => {
    m.actualizar.mockResolvedValue(null);
    const res = await llamar({ estado: "aprobado", horasAprobadas: 2 });
    expect(res.status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("camino feliz: escribe con la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar({ estado: "aprobado", horasAprobadas: 2, organizationId: "orgAjena", realizadoPor: "otro" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, estado: "aprobado", horasAprobadas: 2, recortadaAlMarcaje: false });
    expect(m.actualizar).toHaveBeenCalledWith("org1", "jor1", "aprobado", 2);

    const aud = m.auditoria.mock.calls[0][0];
    expect(aud).toMatchObject({
      organizationId: "org1",
      entidad: "resumen_jornada",
      entidadId: "jor1",
      accion: "horas_extra_aprobadas",
      realizadoPor: "u1",
      rolUsuario: "RRHH",
      valorAnterior: { estadoHorasExtra: "pendiente", horasExtraAprobadas: 0 },
      valorNuevo: { estadoHorasExtra: "aprobado", horasExtraAprobadas: 2, horasExtraRegistradas: 3, trabajadorId: "t1", fecha: "2026-12-01" },
      ipCliente: "10.0.0.1",
    });
    expect(JSON.stringify(aud)).not.toContain("orgAjena");
  });

  it("informa cuando las horas se recortaron al marcaje real", async () => {
    // Se piden 10 horas pero el repositorio solo aplica 3 (lo marcado).
    m.actualizar.mockResolvedValue({ anterior: { horasExtra: 3 }, horasAplicadas: 3 });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 10 });
    const cuerpo = await res.json();
    expect(cuerpo.horasAprobadas).toBe(3);
    expect(cuerpo.recortadaAlMarcaje).toBe(true);
  });

  it("horasAprobadas no numérico se trata como 0", async () => {
    await llamar({ estado: "aprobado", horasAprobadas: "muchas" });
    expect(m.actualizar).toHaveBeenCalledWith("org1", "jor1", "aprobado", 0);
  });

  it("rechazo: audita la acción de rechazo", async () => {
    m.actualizar.mockResolvedValue({ anterior: { horasExtra: 3 }, horasAplicadas: 0 });
    const res = await llamar({ estado: "rechazado", horasAprobadas: 2 });
    expect(res.status).toBe(200);
    expect(m.auditoria.mock.calls[0][0]).toMatchObject({
      accion: "horas_extra_rechazadas",
      valorNuevo: { estadoHorasExtra: "rechazado", horasExtraAprobadas: 0 },
    });
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ estado: "aprobado", horasAprobadas: 1 });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
