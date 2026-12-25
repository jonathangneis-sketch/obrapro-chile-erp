import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionStaff, verificarModuloDelPlan, checkRateLimit, imputar } = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  verificarModuloDelPlan: vi.fn(),
  checkRateLimit: vi.fn(),
  imputar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff, ROLES_NOMINA: ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"] }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit }));
vi.mock("@/lib/services/costoLaboralLiquidacionService", () => ({ imputarCostoLaboralLiquidacion: imputar }));

import { POST } from "../route";

const llamar = (id = "t1_2026-11") =>
  POST(new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/costo`, { method: "POST" }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  verificarSesionStaff.mockResolvedValue({ ok: true, sesion: { uid: "uRRHH", organizationId: "orgA", rolAplicacion: "RRHH" } });
  verificarModuloDelPlan.mockResolvedValue({ ok: true });
  checkRateLimit.mockResolvedValue({ allowed: true });
  imputar.mockResolvedValue({ ok: true, costoEmpresa: 1, destinos: [], asientosEscritos: 1, estimacionAsistenciaRetirada: 0, cuentasPorPagar: {}, avisos: [] });
});

describe("POST /api/rrhh/liquidaciones/[id]/costo", () => {
  it("un RR.HH. SÍ puede registrar el costo (lo hace el servidor, las reglas del navegador no se aflojan)", async () => {
    const r = await llamar();
    expect(r.status).toBe(200);
    expect(verificarSesionStaff).toHaveBeenCalledWith(expect.anything(), ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]);
    // La organización sale de la sesión, nunca del request.
    expect(imputar).toHaveBeenCalledWith({ organizationId: "orgA", liquidacionId: "t1_2026-11", actorUid: "uRRHH" });
  });

  it("sin sesión o con rol sin acceso a nómina: no ejecuta nada", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 403, error: "No tienes permiso." });
    const r = await llamar();
    expect(r.status).toBe(403);
    expect(imputar).not.toHaveBeenCalled();
  });

  it("plan sin el módulo de RR.HH.: 402 y no escribe", async () => {
    verificarModuloDelPlan.mockResolvedValue({ ok: false, status: 402, error: "Tu plan no incluye RR.HH." });
    const r = await llamar();
    expect(r.status).toBe(402);
    expect(imputar).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    expect((await llamar()).status).toBe(429);
    expect(imputar).not.toHaveBeenCalled();
  });

  it("liquidación ajena o inexistente: 404", async () => {
    imputar.mockResolvedValue({ ok: false, motivo: "no_encontrada", error: "La liquidación no existe o no pertenece a tu organización." });
    expect((await llamar()).status).toBe(404);
  });

  it("error inesperado: mensaje en español, sin detalles técnicos", async () => {
    imputar.mockRejectedValue(new Error("DEADLINE_EXCEEDED"));
    const r = await llamar();
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toMatch(/DEADLINE/);
  });
});
