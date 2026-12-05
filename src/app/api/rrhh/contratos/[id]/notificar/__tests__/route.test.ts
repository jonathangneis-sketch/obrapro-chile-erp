import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leerDoc: vi.fn(),
  getOrg: vi.fn(),
  notificar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (nombre: string) => ({ doc: (id: string) => ({ get: () => m.leerDoc(nombre, id) }) }),
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getOrganizacionCompleta: m.getOrg },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarContratoCreado: m.notificar }));

import { POST } from "../route";

const llamar = (id = "c1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/contratos/${id}/notificar`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

const doc = (id: string, datos: Record<string, unknown>) => ({ exists: true, id, data: () => datos });

const contrato = (extra: Record<string, unknown> = {}) =>
  doc("c1", {
    organizationId: "org1",
    trabajadorId: "t1",
    estadoContrato: "pendiente_firma",
    tipoContrato: "indefinido",
    cargo: "Maestro",
    trabajadorNombre: "Ana Pérez",
    fechaInicio: { toDate: () => new Date("2026-12-01T00:00:00Z") },
    ...extra,
  });

const trabajador = (extra: Record<string, unknown> = {}) =>
  doc("t1", { organizationId: "org1", nombres: "Ana", apellidos: "Pérez", emailPersonal: "ana@correo.cl", ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.leerDoc.mockImplementation(async (coleccion: string) =>
    coleccion === "contratos_trabajo" ? contrato() : trabajador(),
  );
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora SpA", nombre: "Constructora" });
  m.notificar.mockResolvedValue({ ok: true });
});

const conContratoYTrabajador = (c: ReturnType<typeof contrato>, t: ReturnType<typeof trabajador>) =>
  m.leerDoc.mockImplementation(async (coleccion: string) => (coleccion === "contratos_trabajo" ? c : t));

describe("POST /api/rrhh/contratos/[id]/notificar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: no envía nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leerDoc).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("límite de envíos: 429 por usuario y no envía", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("notificar-contrato:u1");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("contrato inexistente: 404", async () => {
    m.leerDoc.mockResolvedValue({ exists: false, id: "c1", data: () => undefined });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("contrato de otra organización: 404 y no envía correo", async () => {
    conContratoYTrabajador(contrato({ organizationId: "orgAjena" }), trabajador());
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Contrato no encontrado.");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("contrato en borrador: 409 y no avisa al trabajador", async () => {
    conContratoYTrabajador(contrato({ estadoContrato: "borrador" }), trabajador());
    const res = await llamar();
    expect(res.status).toBe(409);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: 404", async () => {
    m.leerDoc.mockImplementation(async (coleccion: string) =>
      coleccion === "contratos_trabajo" ? contrato() : { exists: false, id: "t1", data: () => undefined },
    );
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador de otra organización: 404 y no envía correo", async () => {
    conContratoYTrabajador(contrato(), trabajador({ organizationId: "orgAjena" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador sin correo utilizable: 422", async () => {
    conContratoYTrabajador(contrato(), trabajador({ emailPersonal: "", portalEmail: "12345678@portal.obrapro.cl" }));
    const res = await llamar();
    expect(res.status).toBe(422);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("envía el aviso con los datos del contrato y la organización de la sesión", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.getOrg).toHaveBeenCalledWith("org1");
    expect(m.notificar).toHaveBeenCalledWith({
      destinatario: "ana@correo.cl",
      nombreTrabajador: "Ana Pérez",
      empresaNombre: "Constructora SpA",
      tipoContrato: "indefinido",
      cargo: "Maestro",
      fechaInicio: "2026-12-01",
      portalUrl: "https://app.test/portal/documentos",
    });
    expect(await res.json()).toEqual({ ok: true, mensaje: "Aviso enviado a ana@correo.cl." });
  });

  it("sin fecha de inicio ni nombre: usa valores de respaldo", async () => {
    conContratoYTrabajador(contrato({ fechaInicio: undefined, trabajadorNombre: "" }), trabajador());
    m.getOrg.mockResolvedValue(null);
    await llamar();
    expect(m.notificar.mock.calls[0][0]).toMatchObject({
      nombreTrabajador: "Ana Pérez",
      empresaNombre: "Tu empleador",
      fechaInicio: "—",
    });
  });

  it("el correo no se pudo enviar: 502 con ok false", async () => {
    m.notificar.mockResolvedValue({ ok: false, error: "proveedor caído" });
    const res = await llamar();
    expect(res.status).toBe(502);
    expect((await res.json()).ok).toBe(false);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.notificar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
