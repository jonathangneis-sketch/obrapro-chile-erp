import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  limite: vi.fn(),
  actualizar: vi.fn(),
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
vi.mock("@/lib/repositories/AsistenciaAdminRepository", () => ({
  asistenciaAdminRepository: { actualizarEstadoHorasExtra: m.actualizar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, id = "j1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/conciliacion/${id}/aprobar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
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
  m.modulo.mockResolvedValue({ ok: true });
  m.limite.mockResolvedValue({ allowed: true });
  m.actualizar.mockResolvedValue({
    anterior: { id: "j1", horasExtra: 4, trabajadorId: "t1", fecha: "2026-11-01" },
    horasAplicadas: 3,
  });
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/conciliacion/[id]/aprobar", () => {
  it("exige roles de nómina, no los de bodega ni terreno", async () => {
    await llamar({ estado: "aprobado", horasAprobadas: 3 });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    expect(res.status).toBe(403);
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("módulo RRHH fuera del plan: 402", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "rrhh");
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("límite de aprobaciones: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    expect(res.status).toBe(429);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it.each([
    ["estado desconocido", { estado: "pendiente" }],
    ["estado en mayúsculas", { estado: "APROBADO" }],
    ["sin estado", { horasAprobadas: 3 }],
    ["estado que no es texto", { estado: true }],
    ["cuerpo vacío", {}],
    ["cuerpo no JSON", "{no-json"],
  ])("rechaza %s con 400 sin escribir", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión; una enviada en el cuerpo se ignora", async () => {
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3, organizationId: "orgAjena" }, "jX");
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("org1", "jX", "aprobado", 3);
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "org1" }));
  });

  it("aprueba y audita con valor anterior, nuevo y actor", async () => {
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true, estado: "aprobado", horasAprobadas: 3, recortadaAlMarcaje: false });
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        entidad: "resumen_jornada",
        entidadId: "j1",
        accion: "horas_extra_aprobadas",
        realizadoPor: "u1",
        rolUsuario: "RRHH",
        valorAnterior: { estadoHorasExtra: "pendiente", horasExtraAprobadas: 0 },
        valorNuevo: {
          estadoHorasExtra: "aprobado",
          horasExtraAprobadas: 3,
          horasExtraRegistradas: 4,
          trabajadorId: "t1",
          fecha: "2026-11-01",
        },
        ipCliente: "1.2.3.4",
      }),
    );
  });

  it("informa cuando se recortó al marcaje real", async () => {
    m.actualizar.mockResolvedValue({ anterior: { id: "j1", horasExtra: 2 }, horasAplicadas: 2 });
    const res = await llamar({ estado: "aprobado", horasAprobadas: 10 });
    const body = await res.json();
    expect(body.horasAprobadas).toBe(2);
    expect(body.recortadaAlMarcaje).toBe(true);
  });

  it("rechazo: acción de auditoría de rechazo y 0 horas", async () => {
    m.actualizar.mockResolvedValue({
      anterior: { id: "j1", horasExtra: 4, estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 },
      horasAplicadas: 0,
    });
    const res = await llamar({ estado: "rechazado" });
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("org1", "j1", "rechazado", 0);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: "horas_extra_rechazadas",
        valorAnterior: { estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 },
      }),
    );
  });

  it.each([
    ["texto no numérico", "abc"],
    ["ausente", undefined],
  ])("horas %s se tratan como 0", async (_n, horas) => {
    await llamar({ estado: "aprobado", horasAprobadas: horas });
    expect(m.actualizar).toHaveBeenCalledWith("org1", "j1", "aprobado", 0);
  });

  it("jornada inexistente o de otra organización: 404 sin auditoría", async () => {
    m.actualizar.mockResolvedValue(null);
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    expect(res.status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ estado: "aprobado", horasAprobadas: 3 });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
