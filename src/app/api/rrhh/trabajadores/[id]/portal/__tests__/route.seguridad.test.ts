import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  invitar: vi.fn(),
  porRut: vi.fn(),
  revocar: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/services/portalTrabajadorService", () => ({
  portalTrabajadorService: { invitar: m.invitar, habilitarPorRut: m.porRut, revocar: m.revocar },
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "10.0.0.1",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST, DELETE } from "../route";

const post = (cuerpo: unknown, crudo = false, id = "t1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/portal`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const borrar = (id = "t1") =>
  DELETE(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/portal`, {
      method: "DELETE",
      headers: { Authorization: "Bearer t" },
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
  m.invitar.mockResolvedValue({
    ok: true,
    portalUid: "portal-1",
    correoEnviado: true,
    errorCorreo: undefined,
    linkActivacion: "https://app.ejemplo.test/activar/abc",
  });
  m.porRut.mockResolvedValue({ ok: true, claveInicial: "clave-de-prueba" });
  m.revocar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/trabajadores/[id]/portal", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await post({ email: "a@ejemplo.test" });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no habilita nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await post({ email: "a@ejemplo.test" });
    expect(res.status).toBe(403);
    expect(m.invitar).not.toHaveBeenCalled();
    expect(m.porRut).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no habilita nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await post({ modo: "rut" });
    expect(res.status).toBe(401);
    expect(m.porRut).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no habilita nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await post({ email: "a@ejemplo.test" });
    expect(res.status).toBe(402);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("límite de invitaciones superado: 429 y no habilita nada", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await post({ email: "a@ejemplo.test" });
    expect(res.status).toBe(429);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400 y no habilita nada", async () => {
    const res = await post("{roto", true);
    expect(res.status).toBe(400);
    expect(m.invitar).not.toHaveBeenCalled();
    expect(m.porRut).not.toHaveBeenCalled();
  });

  it.each([
    ["sin correo", {}],
    ["correo vacío", { email: "" }],
    ["correo solo espacios", { email: "   " }],
  ])("modo correo, %s: 400 y no invita", async (_n, cuerpo) => {
    const res = await post(cuerpo);
    expect(res.status).toBe(400);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("invitación por correo: usa la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await post({
      email: "  persona@ejemplo.test  ",
      organizationId: "orgAjena",
      actorUid: "otro",
      actorRol: "SUPER_ADMIN",
      trabajadorId: "t-ajeno",
    });
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({ ok: true, portalUid: "portal-1", correoEnviado: true });
    expect(m.porRut).not.toHaveBeenCalled();
    const arg = m.invitar.mock.calls[0][0];
    expect(arg).toMatchObject({
      trabajadorId: "t1",
      organizationId: "org1",
      email: "persona@ejemplo.test",
      actorUid: "u1",
      actorRol: "RRHH",
      appOrigin: "https://app.ejemplo.test",
      ipCliente: "10.0.0.1",
    });
    expect(JSON.stringify(arg)).not.toContain("orgAjena");
    expect(JSON.stringify(arg)).not.toContain("t-ajeno");
  });

  it.each([
    ["trabajador_no_encontrado", 404],
    ["email_invalido", 400],
    ["email_pertenece_a_staff", 409],
    ["email_de_otro_trabajador", 409],
    ["email_cuenta_ajena", 409],
    ["rut_con_cuenta_en_otra_organizacion", 409],
    ["trabajador_inactivo", 409],
    ["motivo-no-previsto", 400],
  ])("invitación rechazada (%s): estado %i, sin filtrar el código interno", async (motivo, estado) => {
    m.invitar.mockResolvedValue({ ok: false, motivo });
    const res = await post({ email: "a@ejemplo.test" });
    expect(res.status).toBe(estado);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain(motivo);
  });

  it("modo RUT: habilita con la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await post({ modo: "rut", organizationId: "orgAjena", actorUid: "otro" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, modo: "rut", claveInicial: "clave-de-prueba" });
    expect(m.invitar).not.toHaveBeenCalled();
    const arg = m.porRut.mock.calls[0][0];
    expect(arg).toEqual({
      trabajadorId: "t1",
      organizationId: "org1",
      actorUid: "u1",
      actorRol: "RRHH",
      ipCliente: "10.0.0.1",
    });
  });

  it.each([
    ["trabajador_no_encontrado", 404],
    ["trabajador_inactivo", 409],
    ["trabajador_sin_rut", 400],
    ["rut_invalido", 400],
    ["rut_duplicado", 409],
    ["email_pertenece_a_staff", 409],
    ["rut_con_cuenta_en_otra_organizacion", 409],
    ["motivo-no-previsto", 400],
  ])("modo RUT rechazado (%s): estado %i, sin filtrar el código interno ni la clave", async (motivo, estado) => {
    m.porRut.mockResolvedValue({ ok: false, motivo, claveInicial: "no-debe-salir" });
    const res = await post({ modo: "rut" });
    expect(res.status).toBe(estado);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain(motivo);
    expect(texto).not.toContain("no-debe-salir");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.invitar.mockRejectedValue(new Error("secreto-interno"));
    const res = await post({ email: "a@ejemplo.test" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla interna en modo RUT: 500 genérico, sin filtrar el error", async () => {
    m.porRut.mockRejectedValue(new Error("secreto-interno"));
    const res = await post({ modo: "rut" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

describe("DELETE /api/rrhh/trabajadores/[id]/portal", () => {
  it("sin permiso: responde con el estado de la sesión y no revoca", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await borrar();
    expect(res.status).toBe(403);
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("exige los roles de nómina", async () => {
    await borrar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("plan sin el módulo RRHH: 402 y no revoca", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await borrar();
    expect(res.status).toBe(402);
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("trabajador de otra organización: 404", async () => {
    m.revocar.mockResolvedValue({ ok: false });
    const res = await borrar();
    expect(res.status).toBe(404);
  });

  it("camino feliz: revoca con la organización y el autor de la sesión", async () => {
    const res = await borrar("t9");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(m.revocar).toHaveBeenCalledWith({
      trabajadorId: "t9",
      organizationId: "org1",
      actorUid: "u1",
      actorRol: "RRHH",
      ipCliente: "10.0.0.1",
    });
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.revocar.mockRejectedValue(new Error("secreto-interno"));
    const res = await borrar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
