import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  getFiniquito: vi.fn(),
  getOrg: vi.fn(),
  notificar: vi.fn(),
  tGet: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: m.collection }),
  adminAuth: () => ({}),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: { getFiniquito: m.getFiniquito },
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getOrganizacionCompleta: m.getOrg },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarFiniquito: m.notificar }));

import { POST } from "../route";

const llamar = (id = "fin1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/finiquitos/${id}/notificar`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

const trabajadorDoc = (datos: Record<string, unknown>) => ({
  exists: true,
  id: "t1",
  data: () => datos,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.getFiniquito.mockResolvedValue({
    id: "fin1",
    trabajadorId: "t1",
    causal: "renuncia_voluntaria",
    total: 1234567,
    fechaTermino: { toDate: () => new Date("2026-10-31T15:00:00Z") },
  });
  m.collection.mockReturnValue({ doc: m.doc });
  m.doc.mockReturnValue({ get: m.tGet });
  m.tGet.mockResolvedValue(
    trabajadorDoc({
      organizationId: "org1",
      nombres: "Ana",
      apellidos: "Pérez",
      emailPersonal: "ana@correo.cl",
    }),
  );
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora SpA", nombre: "Constructora" });
  m.notificar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/finiquitos/[id]/notificar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("plan sin el módulo RRHH: 402 y no procesa nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "Tu plan no incluye RRHH." });
  });

  it("sin permiso: responde con el estado de la sesión y no envía nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.getFiniquito).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("límite de envíos: 429 y no envía", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite).toHaveBeenCalledWith("notificar-finiquito:u1", expect.any(Object));
    expect(m.getFiniquito).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión, nunca del cliente", async () => {
    await llamar("finX");
    expect(m.getFiniquito).toHaveBeenCalledWith("finX", "org1");
    expect(m.getOrg).toHaveBeenCalledWith("org1");
  });

  it("finiquito inexistente o de otra organización: 404 sin enviar", async () => {
    m.getFiniquito.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: 404 sin enviar", async () => {
    m.tGet.mockResolvedValue({ exists: false, id: "t1", data: () => undefined });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.collection).toHaveBeenCalledWith("trabajadores");
    expect(m.doc).toHaveBeenCalledWith("t1");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador de otra organización: 404 sin enviar (no se avisa a ajenos)", async () => {
    m.tGet.mockResolvedValue(
      trabajadorDoc({ organizationId: "otraOrg", nombres: "X", apellidos: "Y", emailPersonal: "x@y.cl" }),
    );
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador sin organizationId: 404 sin enviar", async () => {
    m.tGet.mockResolvedValue(trabajadorDoc({ nombres: "X", apellidos: "Y", emailPersonal: "x@y.cl" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("sin correo real: 422 sin enviar", async () => {
    m.tGet.mockResolvedValue(trabajadorDoc({ organizationId: "org1", nombres: "Ana", apellidos: "Pérez" }));
    const res = await llamar();
    expect(res.status).toBe(422);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("solo correo sintético del portal: 422 (no es un buzón real)", async () => {
    m.tGet.mockResolvedValue(
      trabajadorDoc({
        organizationId: "org1",
        nombres: "Ana",
        apellidos: "Pérez",
        portalEmail: "111111111@portal.obrapro.cl",
      }),
    );
    const res = await llamar();
    expect(res.status).toBe(422);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("camino feliz: envía al correo personal con los datos del finiquito", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.mensaje).toContain("ana@correo.cl");
    expect(m.notificar).toHaveBeenCalledTimes(1);
    expect(m.notificar).toHaveBeenCalledWith(
      expect.objectContaining({
        destinatario: "ana@correo.cl",
        nombreTrabajador: "Ana Pérez",
        empresaNombre: "Constructora SpA",
        montoTotal: 1234567,
        fechaTermino: "2026-10-31",
        portalUrl: "https://app.test/portal/documentos",
      }),
    );
  });

  it("el destinatario sale de la ficha del trabajador, no del cliente", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/rrhh/finiquitos/fin1/notificar?email=atacante@mal.cl", {
        method: "POST",
        headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
        body: JSON.stringify({ destinatario: "atacante@mal.cl" }),
      }),
      { params: Promise.resolve({ id: "fin1" }) },
    );
    expect(res.status).toBe(200);
    expect(m.notificar.mock.calls[0][0].destinatario).toBe("ana@correo.cl");
  });

  it("sin fecha de término ni nombre de empresa usa valores de respaldo", async () => {
    m.getFiniquito.mockResolvedValue({
      id: "fin1",
      trabajadorId: "t1",
      causal: "causal_inexistente",
      total: 10,
    });
    m.getOrg.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.notificar).toHaveBeenCalledWith(
      expect.objectContaining({
        fechaTermino: "—",
        empresaNombre: "Tu empleador",
        causalLabel: "causal_inexistente",
      }),
    );
  });

  it("falla del proveedor de correo: 502 con ok=false", async () => {
    m.notificar.mockResolvedValue({ ok: false, error: "Proveedor caído" });
    const res = await llamar();
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.ok).toBe(false);
    // El detalle del proveedor no sale al navegador.
    expect(body.error).not.toContain("Proveedor caído");
    expect(body.error).toContain("No se pudo enviar el correo");
  });

  it("falla del proveedor sin detalle: 502 con mensaje genérico", async () => {
    m.notificar.mockResolvedValue({ ok: false });
    const res = await llamar();
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain("No se pudo enviar el correo");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.getFiniquito.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("el correo lanza una excepción: 500 genérico, sin filtrar el error", async () => {
    m.notificar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
