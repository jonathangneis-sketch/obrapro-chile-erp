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
  leerTrabajador: vi.fn(),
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
    collection: (nombre: string) => ({ doc: (id: string) => ({ get: () => m.leerTrabajador(nombre, id) }) }),
  }),
}));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: { getFiniquito: m.getFiniquito },
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getOrganizacionCompleta: m.getOrg },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarFiniquito: m.notificar }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite, getClientIp: () => "10.0.0.1" }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST } from "../route";

const llamar = (id = "fin1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/finiquitos/${id}/notificar`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

const trabajadorSnap = (datos: Record<string, unknown> | null) => ({
  exists: datos !== null,
  id: "t1",
  data: () => datos ?? undefined,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.getFiniquito.mockResolvedValue({ trabajadorId: "t1", causal: "161_1", total: 1234567, fechaTermino: undefined });
  m.leerTrabajador.mockResolvedValue(
    trabajadorSnap({ organizationId: "org1", nombres: "Ana", apellidos: "Prueba", emailPersonal: "ana@ejemplo.test" }),
  );
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora Ejemplo" });
  m.notificar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/finiquitos/[id]/notificar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no envía nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.getFiniquito).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no envía nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no envía nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("límite de envíos superado: 429 y no envía nada", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.getFiniquito).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("finiquito inexistente o de otra organización: 404 y no envía nada", async () => {
    m.getFiniquito.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.getFiniquito).toHaveBeenCalledWith("fin1", "org1");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: 404 y no envía nada", async () => {
    m.leerTrabajador.mockResolvedValue(trabajadorSnap(null));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador de otra organización: 404 y no le envía el correo", async () => {
    m.leerTrabajador.mockResolvedValue(
      trabajadorSnap({ organizationId: "orgAjena", nombres: "Ana", apellidos: "Prueba", emailPersonal: "ana@ejemplo.test" }),
    );
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador sin correo: 422 y no envía nada", async () => {
    m.leerTrabajador.mockResolvedValue(trabajadorSnap({ organizationId: "org1", nombres: "Ana", apellidos: "Prueba" }));
    const res = await llamar();
    expect(res.status).toBe(422);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("camino feliz: avisa al correo del trabajador de la propia organización", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(true);
    expect(cuerpo.mensaje).toContain("ana@ejemplo.test");
    expect(m.leerTrabajador).toHaveBeenCalledWith("trabajadores", "t1");
    expect(m.getOrg).toHaveBeenCalledWith("org1");
    expect(m.notificar).toHaveBeenCalledTimes(1);
    expect(m.notificar.mock.calls[0][0]).toMatchObject({
      destinatario: "ana@ejemplo.test",
      nombreTrabajador: "Ana Prueba",
      empresaNombre: "Constructora Ejemplo",
      montoTotal: 1234567,
      portalUrl: "https://app.ejemplo.test/portal/documentos",
    });
  });

  it("falla del envío: 502 con mensaje fijo, sin filtrar el detalle del proveedor", async () => {
    m.notificar.mockResolvedValue({ ok: false, error: "smtp.interno.test usuario=secreto" });
    const res = await llamar();
    expect(res.status).toBe(502);
    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(false);
    expect(JSON.stringify(cuerpo)).not.toContain("secreto");
    expect(JSON.stringify(cuerpo)).not.toContain("smtp.interno.test");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.getFiniquito.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.notificar).not.toHaveBeenCalled();
  });
});
