import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  limite: vi.fn(),
  emitir: vi.fn(),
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
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: { emitirYNotificar: m.emitir },
}));

import { POST } from "../route";

const llamar = (cuerpo?: unknown, id = "liq1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/emitir`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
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
  m.emitir.mockResolvedValue({
    ok: true,
    liquidacionId: "liq1",
    codigoVerificacion: "ABC123",
    correo: { enviado: true },
  });
});

describe("POST /api/rrhh/liquidaciones/[id]/emitir", () => {
  it("sin rol de nómina: no emite", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("pide los roles de nómina, no los de bodega ni terreno", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("módulo fuera del plan: 402", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(402);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("límite de emisiones: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    expect((await llamar()).status).toBe(429);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("por defecto notifica; la organización y el actor salen de la sesión", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.emitir).toHaveBeenCalledWith(
      expect.objectContaining({
        liquidacionId: "liq1",
        organizationId: "org1",
        actorUid: "u1",
        notificar: true,
      }),
    );
  });

  it("respeta notificar:false", async () => {
    await llamar({ notificar: false });
    expect(m.emitir).toHaveBeenCalledWith(expect.objectContaining({ notificar: false }));
  });

  it("ignora una organización enviada en el cuerpo", async () => {
    await llamar({ organizationId: "orgAjena" });
    expect(m.emitir).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "org1" }));
  });

  it("liquidación ya firmada: 409, no se re-emite", async () => {
    m.emitir.mockResolvedValue({ ok: false, motivo: "ya_firmada" });
    expect((await llamar()).status).toBe(409);
  });

  it("no encontrada: 404; sin datos del trabajador: 422; otro motivo: 400", async () => {
    m.emitir.mockResolvedValueOnce({ ok: false, motivo: "no_encontrada" });
    expect((await llamar()).status).toBe(404);
    m.emitir.mockResolvedValueOnce({ ok: false, motivo: "sin_datos_trabajador" });
    expect((await llamar()).status).toBe(422);
    m.emitir.mockResolvedValueOnce({ ok: false, motivo: "otro" });
    expect((await llamar()).status).toBe(400);
  });

  it("correo fallido sigue siendo 200 y lo informa", async () => {
    m.emitir.mockResolvedValue({
      ok: true,
      liquidacionId: "liq1",
      codigoVerificacion: "ABC123",
      correo: { enviado: false },
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect((await res.json()).correo.enviado).toBe(false);
  });

  it("falla interna: 500 sin filtrar el detalle", async () => {
    m.emitir.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
