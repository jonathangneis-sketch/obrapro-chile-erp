import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  emitir: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: { emitirYNotificar: m.emitir },
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "10.0.0.1",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST } from "../route";

const llamar = (id = "liq1", cuerpo: unknown = {}, crudo = false) =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/emitir`, {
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
  m.emitir.mockResolvedValue({
    ok: true,
    liquidacionId: "liq1",
    codigoVerificacion: "COD-123",
    correo: { enviado: true },
  });
});

describe("POST /api/rrhh/liquidaciones/[id]/emitir", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no emite", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no emite", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("id vacío: 400 y no emite", async () => {
    const res = await llamar("");
    expect(res.status).toBe(400);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no emite", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("límite de emisiones superado: 429 y no emite", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("liquidación de otra organización (no encontrada): 404", async () => {
    m.emitir.mockResolvedValue({ ok: false, motivo: "no_encontrada" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain("no pertenece a tu organización");
  });

  it("liquidación ya firmada: 409 (no se re-emite)", async () => {
    m.emitir.mockResolvedValue({ ok: false, motivo: "ya_firmada" });
    const res = await llamar();
    expect(res.status).toBe(409);
  });

  it("faltan datos del trabajador: 422", async () => {
    m.emitir.mockResolvedValue({ ok: false, motivo: "sin_datos_trabajador" });
    const res = await llamar();
    expect(res.status).toBe(422);
  });

  it("motivo desconocido: 400 con mensaje fijo, sin filtrar el motivo interno", async () => {
    m.emitir.mockResolvedValue({ ok: false, motivo: "detalle-interno-raro" });
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno-raro");
  });

  it("camino feliz: delega con la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar("liq1", { organizationId: "orgAjena", actorUid: "otro", actorRol: "ADMIN" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      liquidacionId: "liq1",
      codigoVerificacion: "COD-123",
      correo: { enviado: true },
    });
    expect(m.emitir).toHaveBeenCalledTimes(1);
    const arg = m.emitir.mock.calls[0][0];
    expect(arg).toMatchObject({
      liquidacionId: "liq1",
      organizationId: "org1",
      actorUid: "u1",
      actorRol: "RRHH",
      appOrigin: "https://app.ejemplo.test",
      ipCliente: "10.0.0.1",
      notificar: true,
    });
    expect(JSON.stringify(arg)).not.toContain("orgAjena");
  });

  it("notificar=false en el cuerpo se respeta; un valor no booleano se ignora", async () => {
    await llamar("liq1", { notificar: false });
    expect(m.emitir.mock.calls[0][0].notificar).toBe(false);
    await llamar("liq1", { notificar: "no" });
    expect(m.emitir.mock.calls[1][0].notificar).toBe(true);
  });

  it("cuerpo ilegible: se emite igual con el valor por defecto (notificar)", async () => {
    const res = await llamar("liq1", "{roto", true);
    expect(res.status).toBe(200);
    expect(m.emitir.mock.calls[0][0].notificar).toBe(true);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.emitir.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
