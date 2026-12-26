import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leerVacacion: vi.fn(),
  leerAprobadas: vi.fn(),
  update: vi.fn(),
  getTrabajador: vi.fn(),
  getOrg: vi.fn(),
  diasUsados: vi.fn(),
  generarPdf: vi.fn(),
  notificar: vi.fn(),
}));

const REF_VACACION = vi.hoisted(() => ({ __ref: "vacacion" }));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => {
  // Consulta encadenable: cualquier .where() devuelve la misma consulta.
  const consulta: { where: () => unknown; __consulta: boolean } = {
    where: () => consulta,
    __consulta: true,
  };
  return {
    adminAuth: () => ({}),
    adminDb: () => ({
      collection: (nombre: string) => ({
        doc: () => ({ ...REF_VACACION, get: () => m.leerVacacion(nombre) }),
        where: () => consulta,
      }),
      runTransaction: async (fn: (t: unknown) => Promise<void>) =>
        fn({
          get: (objetivo: { __consulta?: boolean }) =>
            objetivo.__consulta ? m.leerAprobadas() : m.leerVacacion("vacaciones"),
          update: m.update,
        }),
    }),
  };
});
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    getTrabajador: m.getTrabajador,
    getOrganizacionCompleta: m.getOrg,
    diasFeriadoUsados: m.diasUsados,
  },
}));
vi.mock("@/lib/services/pdf/comprobanteFeriadoPdfService", () => ({
  generarYSubirComprobanteFeriado: m.generarPdf,
}));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: () => ({ nombre: "Constructora Ejemplo", rut: "76.000.000-0", representante: "Rep Ejemplo" }),
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarVacacionesAprobadas: m.notificar }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite, getClientIp: () => "10.0.0.1" }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST } from "../route";

const llamar = (id = "vac1", cuerpo: unknown = {}) =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/vacaciones/${id}/aprobar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const snap = (datos: Record<string, unknown> | null) => ({
  exists: datos !== null,
  data: () => datos ?? undefined,
});

const vacacionBase = {
  organizationId: "org1",
  trabajadorId: "t1",
  estado: "Pendiente",
  tipo: "Vacaciones",
  dias: 5,
  fechaInicio: "2027-01-05",
  fechaFin: "2027-01-11",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH", email: "rrhh@ejemplo.test" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.leerVacacion.mockResolvedValue(snap(vacacionBase));
  m.leerAprobadas.mockResolvedValue({ docs: [] });
  m.update.mockReturnValue(undefined);
  m.getTrabajador.mockResolvedValue({
    id: "t1",
    nombres: "Ana",
    apellidos: "Prueba",
    rut: "11.111.111-1",
    fechaIngreso: "2010-01-01",
    emailPersonal: "ana@ejemplo.test",
  });
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora Ejemplo" });
  m.diasUsados.mockResolvedValue(0);
  m.generarPdf.mockResolvedValue({ almacenado: true, storagePath: "ruta/comprobante.pdf", pdfHash: "hash-1" });
  m.notificar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/vacaciones/[id]/aprobar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leerVacacion).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("sin sesión: 401 y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("id vacío: 400 y no escribe", async () => {
    const res = await llamar("");
    expect(res.status).toBe(400);
    expect(m.leerVacacion).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no escribe", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("límite de aprobaciones superado: 429 y no escribe", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.leerVacacion).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud inexistente: 404 y no escribe", async () => {
    m.leerVacacion.mockResolvedValue(snap(null));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud de otra organización: 404 (no revela que existe) y no genera PDF ni escribe", async () => {
    m.leerVacacion.mockResolvedValue(snap({ ...vacacionBase, organizationId: "orgAjena" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain("no pertenece a tu organización");
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud ya aprobada: 400 y no escribe", async () => {
    m.leerVacacion.mockResolvedValue(snap({ ...vacacionBase, estado: "Aprobado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud rechazada: 409 (no se revive) y no escribe", async () => {
    m.leerVacacion.mockResolvedValue(snap({ ...vacacionBase, estado: "Rechazado" }));
    const res = await llamar();
    expect(res.status).toBe(409);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("trabajador inexistente o de otra organización: 404 y no escribe", async () => {
    m.getTrabajador.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.getTrabajador).toHaveBeenCalledWith("t1", "org1");
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("trabajador sin fecha de ingreso: 400 y no escribe", async () => {
    m.getTrabajador.mockResolvedValue({ id: "t1", nombres: "Ana", apellidos: "Prueba" });
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("saldo insuficiente: 400, sin PDF y sin escribir", async () => {
    m.leerVacacion.mockResolvedValue(snap({ ...vacacionBase, dias: 9999 }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("saldo suficiente");
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("saldo que se agota entre la lectura y el commit: 409 y no escribe", async () => {
    // Otra aprobación en paralelo ya consumió casi todo el feriado.
    m.leerAprobadas.mockResolvedValue({
      docs: [{ data: () => ({ tipo: "Vacaciones", dias: 9999 }) }],
    });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("ya no tiene saldo suficiente");
    expect(m.update).not.toHaveBeenCalled();
  });

  it("la solicitud cambia a aprobada durante la transacción: 400 y no escribe", async () => {
    m.leerVacacion
      .mockResolvedValueOnce(snap(vacacionBase))
      .mockResolvedValueOnce(snap({ ...vacacionBase, estado: "Aprobado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("camino feliz: aprueba con el autor de la sesión, ignorando el cuerpo, y descuenta el saldo", async () => {
    const res = await llamar("vac1", { organizationId: "orgAjena", aprobadoPor: "otro", estado: "Rechazado", dias: 1 });
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo.ok).toBe(true);
    expect(cuerpo.comprobanteUrl).toBe("/api/rrhh/vacaciones/vac1/comprobante");

    expect(m.update).toHaveBeenCalledTimes(1);
    const cambios = m.update.mock.calls[0][1];
    expect(cambios).toMatchObject({
      estado: "Aprobado",
      aprobadoPor: "u1",
      aprobadoEn: "TS",
      comprobanteUrl: "/api/rrhh/vacaciones/vac1/comprobante",
      comprobantePath: "ruta/comprobante.pdf",
      comprobantePdfHash: "hash-1",
    });
    // El saldo descontado son los días de la SOLICITUD guardada (5), no los del cuerpo (1).
    expect(cambios.saldoAntes - cambios.saldoDespues).toBe(5);
    expect(cuerpo.saldoRestante).toBe(cambios.saldoDespues);
    expect(JSON.stringify(cambios)).not.toContain("orgAjena");

    const pdfArg = m.generarPdf.mock.calls[0][0];
    expect(pdfArg).toMatchObject({ organizationId: "org1", solicitudId: "vac1", aprobadoPorNombre: "rrhh@ejemplo.test", diasHabiles: 5 });
    expect(m.diasUsados).toHaveBeenCalledWith("t1", "org1");
  });

  it("un permiso que no es feriado se aprueba sin descontar saldo ni exigirlo", async () => {
    m.leerVacacion.mockResolvedValue(snap({ ...vacacionBase, tipo: "Permiso sin goce", dias: 9999 }));
    const res = await llamar();
    expect(res.status).toBe(200);
    const cambios = m.update.mock.calls[0][1];
    expect(cambios.saldoAntes).toBe(cambios.saldoDespues);
  });

  it("avisa al trabajador por correo, pero si el correo falla la aprobación igual queda", async () => {
    m.notificar.mockRejectedValue(new Error("smtp caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.notificar).toHaveBeenCalledTimes(1);
    expect(m.notificar.mock.calls[0][0]).toMatchObject({ destinatario: "ana@ejemplo.test" });
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.generarPdf.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.update).not.toHaveBeenCalled();
  });
});
