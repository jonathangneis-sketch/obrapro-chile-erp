import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  invitar: vi.fn(),
  porRut: vi.fn(),
  revocar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/services/portalTrabajadorService", () => ({
  portalTrabajadorService: { invitar: m.invitar, habilitarPorRut: m.porRut, revocar: m.revocar },
}));

import { POST, DELETE } from "../route";

const post = (cuerpo?: unknown, id = "t1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/portal`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo ?? {}),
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
    portalUid: "p1",
    correoEnviado: true,
    linkActivacion: "https://app.test/activar",
  });
  m.porRut.mockResolvedValue({ ok: true, claveInicial: "Clave-123" });
  m.revocar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/trabajadores/[id]/portal", () => {
  it("exige roles de nómina, no los de bodega ni terreno", async () => {
    await post({ email: "a@b.cl" });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("sin permiso: responde con el estado de la sesión y no invita", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await post({ email: "a@b.cl" });
    expect(res.status).toBe(403);
    expect(m.invitar).not.toHaveBeenCalled();
    expect(m.porRut).not.toHaveBeenCalled();
  });

  it("límite de invitaciones: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await post({ email: "a@b.cl" });
    expect(res.status).toBe(429);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("cuerpo que no es JSON: 400", async () => {
    const res = await post("{no-json");
    expect(res.status).toBe(400);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("modo email sin correo: 400 sin invitar", async () => {
    const res = await post({ email: "   " });
    expect(res.status).toBe(400);
    expect(m.invitar).not.toHaveBeenCalled();
  });

  it("invita con la organización y el actor de la sesión; ignora la organización del cuerpo", async () => {
    const res = await post({ email: " a@b.cl ", organizationId: "orgAjena" }, "t9");
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(m.invitar).toHaveBeenCalledWith({
      trabajadorId: "t9",
      organizationId: "org1",
      email: "a@b.cl",
      actorUid: "u1",
      actorRol: "RRHH",
      appOrigin: "https://app.test",
      ipCliente: "1.2.3.4",
    });
    expect(body).toEqual(expect.objectContaining({ ok: true, portalUid: "p1", correoEnviado: true }));
  });

  it.each([
    ["trabajador_no_encontrado", 404],
    ["email_invalido", 400],
    ["email_pertenece_a_staff", 409],
    ["email_de_otro_trabajador", 409],
    ["trabajador_inactivo", 409],
    ["motivo_desconocido", 400],
  ])("motivo de rechazo %s: responde %i", async (motivo, status) => {
    m.invitar.mockResolvedValue({ ok: false, motivo });
    const res = await post({ email: "a@b.cl" });
    expect(res.status).toBe(status);
    expect(JSON.stringify(await res.json())).not.toContain(motivo);
  });

  it("modo rut: habilita sin correo con la organización del token", async () => {
    const res = await post({ modo: "rut", email: "ignorado@x.cl", organizationId: "orgAjena" });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(m.invitar).not.toHaveBeenCalled();
    expect(m.porRut).toHaveBeenCalledWith({
      trabajadorId: "t1",
      organizationId: "org1",
      actorUid: "u1",
      actorRol: "RRHH",
      ipCliente: "1.2.3.4",
    });
    expect(body).toEqual({ ok: true, modo: "rut", claveInicial: "Clave-123" });
  });

  it("modo rut con trabajador inexistente o de otra organización: 404 sin clave ni código interno", async () => {
    m.porRut.mockResolvedValue({ ok: false, motivo: "trabajador_no_encontrado" });
    const res = await post({ modo: "rut" });
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.claveInicial).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("trabajador_no_encontrado");
  });

  it("modo rut: traduce los demás motivos internos (409 / 400) sin exponer el código", async () => {
    for (const [motivo, status] of [
      ["trabajador_inactivo", 409],
      ["rut_duplicado", 409],
      ["trabajador_sin_rut", 400],
      ["rut_invalido", 400],
      ["motivo_desconocido", 400],
    ] as const) {
      m.porRut.mockResolvedValue({ ok: false, motivo });
      const res = await post({ modo: "rut" });
      expect(res.status).toBe(status);
      expect(JSON.stringify(await res.json())).not.toContain(motivo);
    }
  });

  it("falla interna al invitar: 500 sin filtrar el error", async () => {
    m.invitar.mockRejectedValue(new Error("secreto-interno"));
    const res = await post({ email: "a@b.cl" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla interna en modo rut: 500 sin filtrar el error", async () => {
    m.porRut.mockRejectedValue(new Error("secreto-interno"));
    const res = await post({ modo: "rut" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

describe("DELETE /api/rrhh/trabajadores/[id]/portal", () => {
  it("sin permiso: no revoca", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await borrar();
    expect(res.status).toBe(401);
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("exige roles de nómina", async () => {
    await borrar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("revoca con la organización y el actor de la sesión", async () => {
    const res = await borrar("t7");
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(m.revocar).toHaveBeenCalledWith({
      trabajadorId: "t7",
      organizationId: "org1",
      actorUid: "u1",
      actorRol: "RRHH",
      ipCliente: "1.2.3.4",
    });
  });

  it("trabajador inexistente o de otra organización: 404", async () => {
    m.revocar.mockResolvedValue({ ok: false, motivo: "trabajador_no_encontrado" });
    const res = await borrar();
    expect(res.status).toBe(404);
  });

  it("falla interna: 500 sin filtrar el error", async () => {
    m.revocar.mockRejectedValue(new Error("secreto-interno"));
    const res = await borrar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
