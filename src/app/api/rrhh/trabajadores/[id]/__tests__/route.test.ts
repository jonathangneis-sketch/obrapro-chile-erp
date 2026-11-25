import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  limite: vi.fn(),
  obtener: vi.fn(),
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
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getTrabajador: m.obtener, actualizarTrabajador: m.actualizar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { PATCH } from "../route";

const llamar = (cuerpo: unknown, id = "t1") =>
  PATCH(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}`, {
      method: "PATCH",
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
  m.obtener.mockResolvedValue({ id: "t1", organizationId: "org1", sueldoBase: 500000, afp: "Habitat" });
  m.actualizar.mockResolvedValue(true);
  m.auditoria.mockResolvedValue(undefined);
});

describe("PATCH /api/rrhh/trabajadores/[id]", () => {
  it("exige roles de nómina y no de bodega ni terreno", async () => {
    await llamar({ sueldoBase: 600000 });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
    expect(roles).not.toContain("ITO");
  });

  it("sin permiso: responde con el estado de la sesión y no lee ni escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(403);
    expect(m.obtener).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("módulo RRHH fuera del plan: 402", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "rrhh");
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("límite de cambios: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(429);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión; una enviada en el cuerpo no se escribe", async () => {
    const res = await llamar({ sueldoBase: 600000, organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.obtener).toHaveBeenCalledWith("t1", "org1");
    expect(m.actualizar).toHaveBeenCalledWith("t1", "org1", { sueldoBase: 600000 });
  });

  it("descarta campos que no son editables (portal, PIN, marcas del sistema)", async () => {
    const res = await llamar({
      afp: "Capital",
      portalUid: "x",
      pinFirmaHash: "h",
      creadoEn: "ayer",
      id: "otro",
    });
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("t1", "org1", { afp: "Capital" });
    expect((await res.json()).camposActualizados).toEqual(["afp"]);
  });

  it("sin ningún campo editable: 400 y no toca nada", async () => {
    const res = await llamar({ portalUid: "x", organizationId: "orgAjena" });
    expect(res.status).toBe(400);
    expect(m.obtener).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("cuerpo que no es JSON: 400", async () => {
    const res = await llamar("{no-json");
    expect(res.status).toBe(400);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it.each([
    ["RUT con dígito verificador malo", { rut: "12345678-9" }],
    ["RUT que no es texto", { rut: 12345678 }],
    ["nombres vacíos", { nombres: "   " }],
    ["apellidos que no son texto", { apellidos: 5 }],
    ["sueldo negativo", { sueldoBase: -1 }],
    ["sueldo como texto", { sueldoBase: "600000" }],
    ["años previos fuera de rango", { aniosTrabajoPrevios: 11 }],
    ["años previos decimales", { aniosTrabajoPrevios: 2.5 }],
  ])("rechaza datos inválidos (%s) con 400 sin leer ni escribir", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.obtener).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("acepta un RUT válido", async () => {
    const res = await llamar({ rut: "12345678-5" });
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("t1", "org1", { rut: "12345678-5" });
  });

  it("trabajador inexistente o de otra organización: 404 sin escribir ni auditar", async () => {
    m.obtener.mockResolvedValue(null);
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(404);
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("el repositorio rechaza la escritura: 409 sin auditoría", async () => {
    m.actualizar.mockResolvedValue(false);
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(409);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("camino feliz: audita solo los campos tocados con valor anterior y nuevo", async () => {
    const res = await llamar({ sueldoBase: 600000, afp: "Capital", cargoId: "Maestro" });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true, camposActualizados: ["cargoId", "sueldoBase", "afp"] });
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "trabajador",
        entidadId: "t1",
        accion: "datos_actualizados",
        realizadoPor: "u1",
        rolUsuario: "RRHH",
        valorAnterior: { cargoId: null, sueldoBase: 500000, afp: "Habitat" },
        valorNuevo: { cargoId: "Maestro", sueldoBase: 600000, afp: "Capital" },
      }),
    );
  });

  it("la respuesta no devuelve la ficha del trabajador", async () => {
    const res = await llamar({ sueldoBase: 600000 });
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain("Habitat");
    expect(texto).not.toContain("500000");
  });

  it("falla al leer: 500 genérico sin filtrar el error", async () => {
    m.obtener.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla al escribir: 500 genérico, sin auditoría y sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ sueldoBase: 600000 });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
