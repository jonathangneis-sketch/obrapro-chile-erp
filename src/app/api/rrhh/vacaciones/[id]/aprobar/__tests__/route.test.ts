import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  collection: vi.fn(),
  runTransaction: vi.fn(),
  getTrabajador: vi.fn(),
  getOrg: vi.fn(),
  diasUsados: vi.fn(),
  saldo: vi.fn(),
  esFeriado: vi.fn(),
  generarPdf: vi.fn(),
  notificar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: m.collection, runTransaction: m.runTransaction }),
  adminAuth: () => ({}),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/utils/fechaChile", () => ({ fechaISOChile: () => "2026-11-25" }));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: () => ({ nombre: "Constructora SpA", rut: "76.000.000-0", representante: "Rep Legal" }),
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    getTrabajador: m.getTrabajador,
    getOrganizacionCompleta: m.getOrg,
    diasFeriadoUsados: m.diasUsados,
  },
}));
vi.mock("@/lib/domain/hr/feriadoLegal", () => ({
  saldoFeriado: m.saldo,
  esSolicitudDeFeriado: m.esFeriado,
}));
vi.mock("@/lib/services/pdf/comprobanteFeriadoPdfService", () => ({
  generarYSubirComprobanteFeriado: m.generarPdf,
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({
  notificarVacacionesAprobadas: m.notificar,
}));

import { POST } from "../route";

const llamar = (id = "vac1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/vacaciones/${id}/aprobar`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

type Datos = Record<string, unknown>;
const snap = (datos: Datos | null) => ({
  exists: datos !== null,
  data: () => datos ?? undefined,
});
const solicitud = (extra: Datos = {}): Datos => ({
  organizationId: "org1",
  estado: "Pendiente",
  trabajadorId: "t1",
  trabajadorNombre: "Ana Pérez",
  trabajadorRut: "11111111-1",
  fechaInicio: "2026-12-01",
  fechaFin: "2026-12-05",
  dias: 5,
  tipo: "Feriado Legal",
  ...extra,
});

let vacacionRef: { get: ReturnType<typeof vi.fn>; id: string };
let tUpdate: ReturnType<typeof vi.fn>;
let tGetFresh: ReturnType<typeof vi.fn<() => unknown>>;
let tGetQuery: ReturnType<typeof vi.fn<() => unknown>>;
let consulta: { where: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);

  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", email: "rrhh@empresa.cl", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.modulo.mockResolvedValue({ ok: true });

  vacacionRef = { id: "vac1", get: vi.fn().mockResolvedValue(snap(solicitud())) };
  consulta = { where: vi.fn() };
  consulta.where.mockReturnValue(consulta);
  m.collection.mockReturnValue({ doc: () => vacacionRef, where: consulta.where });

  tUpdate = vi.fn();
  tGetFresh = vi.fn<() => unknown>().mockResolvedValue(snap(solicitud()));
  tGetQuery = vi.fn<() => unknown>().mockResolvedValue({ docs: [] });
  m.runTransaction.mockImplementation(async (fn: (t: unknown) => Promise<unknown>) =>
    fn({
      get: (objetivo: unknown) => (objetivo === vacacionRef ? tGetFresh() : tGetQuery()),
      update: tUpdate,
    }),
  );

  m.getTrabajador.mockResolvedValue({
    nombres: "Ana",
    apellidos: "Pérez",
    rut: "11111111-1",
    cargoId: "c1",
    fechaIngreso: "2020-01-01",
    emailPersonal: "ana@correo.cl",
    aniosTrabajoPrevios: 0,
  });
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora SpA" });
  m.diasUsados.mockResolvedValue(3);
  m.saldo.mockReturnValue({ disponibles: 10 });
  m.esFeriado.mockReturnValue(true);
  m.generarPdf.mockResolvedValue({ almacenado: true, storagePath: "org/vac1.pdf", pdfHash: "h1" });
  m.notificar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/vacaciones/[id]/aprobar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe ni genera PDF", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.collection).not.toHaveBeenCalled();
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("módulo RRHH fuera del plan: 402 y no aprueba", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "rrhh");
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("solicitud inexistente: 404", async () => {
    vacacionRef.get.mockResolvedValue(snap(null));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("solicitud de otra organización: 404 (no confirma que exista) sin generar PDF ni escribir", async () => {
    vacacionRef.get.mockResolvedValue(snap(solicitud({ organizationId: "otraOrg" })));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.getTrabajador).not.toHaveBeenCalled();
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("ya aprobada: 400", async () => {
    vacacionRef.get.mockResolvedValue(snap(solicitud({ estado: "Aprobado" })));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("busca trabajador y organización con la organización de la sesión", async () => {
    await llamar();
    expect(m.getTrabajador).toHaveBeenCalledWith("t1", "org1");
    expect(m.getOrg).toHaveBeenCalledWith("org1");
    expect(m.diasUsados).toHaveBeenCalledWith("t1", "org1");
  });

  it("trabajador inexistente: 404 sin generar PDF", async () => {
    m.getTrabajador.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("trabajador sin fecha de ingreso: 400 sin calcular saldo", async () => {
    m.getTrabajador.mockResolvedValue({ nombres: "Ana", apellidos: "Pérez" });
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.saldo).not.toHaveBeenCalled();
    expect(m.generarPdf).not.toHaveBeenCalled();
  });

  it("saldo insuficiente: 400 con el detalle y sin PDF ni descuento", async () => {
    m.saldo.mockReturnValue({ disponibles: 2 });
    const res = await llamar();
    expect(res.status).toBe(400);
    const { error } = await res.json();
    expect(error).toContain("Saldo: 2");
    expect(error).toContain("Solicita: 5");
    expect(m.generarPdf).not.toHaveBeenCalled();
    expect(tUpdate).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("calcula el saldo con los días ya usados y la fecha de ingreso reales", async () => {
    await llamar();
    expect(m.saldo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ diasUsados: 3, fechaIngreso: expect.any(Date) }),
    );
  });

  it("aprobación: descuenta saldo, escribe en transacción y devuelve el resumen", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.saldoRestante).toBe(5);
    expect(body.comprobanteUrl).toBe("/api/rrhh/vacaciones/vac1/comprobante");
    expect(tUpdate).toHaveBeenCalledTimes(1);
    expect(tUpdate).toHaveBeenCalledWith(vacacionRef, {
      estado: "Aprobado",
      aprobadoPor: "u1",
      aprobadoEn: "SERVER_TS",
      comprobanteUrl: "/api/rrhh/vacaciones/vac1/comprobante",
      comprobantePath: "org/vac1.pdf",
      comprobantePdfHash: "h1",
      saldoAntes: 10,
      saldoDespues: 5,
    });
  });

  it("la transacción filtra las aprobadas por la organización de la sesión", async () => {
    await llamar();
    expect(consulta.where).toHaveBeenCalledWith("organizationId", "==", "org1");
    expect(consulta.where).toHaveBeenCalledWith("trabajadorId", "==", "t1");
    expect(consulta.where).toHaveBeenCalledWith("estado", "==", "Aprobado");
  });

  it("el comprobante se genera con la organización y el aprobador de la sesión", async () => {
    await llamar();
    expect(m.generarPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        solicitudId: "vac1",
        aprobadoPorNombre: "rrhh@empresa.cl",
        diasHabiles: 5,
        saldoAnterior: 10,
        saldoRestante: 5,
        aprobadoEn: "2026-11-25",
      }),
    );
  });

  it("si el PDF no quedó almacenado, no se guarda comprobantePath", async () => {
    m.generarPdf.mockResolvedValue({ almacenado: false, pdfHash: "h2" });
    const res = await llamar();
    expect(res.status).toBe(200);
    const cambios = tUpdate.mock.calls[0][1] as Datos;
    expect(cambios).not.toHaveProperty("comprobantePath");
    expect(cambios.comprobantePdfHash).toBe("h2");
  });

  it("envía el aviso al correo real del trabajador con el enlace al comprobante", async () => {
    await llamar();
    expect(m.notificar).toHaveBeenCalledTimes(1);
    expect(m.notificar).toHaveBeenCalledWith(
      expect.objectContaining({
        destinatario: "ana@correo.cl",
        nombreTrabajador: "Ana Pérez",
        diasHabiles: 5,
        saldoRestante: 5,
        comprobanteUrl: "https://app.test/api/rrhh/vacaciones/vac1/comprobante",
      }),
    );
  });

  it("trabajador sin correo real: aprueba pero no envía correo", async () => {
    m.getTrabajador.mockResolvedValue({
      nombres: "Ana",
      apellidos: "Pérez",
      fechaIngreso: "2020-01-01",
      portalEmail: "111111111@portal.obrapro.cl",
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(tUpdate).toHaveBeenCalledTimes(1);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("si el correo falla, la aprobación ya registrada se mantiene (200)", async () => {
    m.notificar.mockRejectedValue(new Error("smtp caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(tUpdate).toHaveBeenCalledTimes(1);
  });

  it("carrera: aprobada en paralelo antes del commit: 400 sin escribir ni notificar", async () => {
    tGetFresh.mockResolvedValue(snap(solicitud({ estado: "Aprobado" })));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(tUpdate).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("carrera: la solicitud desapareció antes del commit: 404", async () => {
    tGetFresh.mockResolvedValue(snap(null));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(tUpdate).not.toHaveBeenCalled();
  });

  it("carrera: otra aprobación consumió el saldo al commit: 409 sin escribir ni notificar", async () => {
    m.saldo.mockReturnValueOnce({ disponibles: 10 }).mockReturnValueOnce({ disponibles: 1 });
    tGetQuery.mockResolvedValue({
      docs: [{ data: () => ({ tipo: "Feriado Legal", dias: 9 }) }],
    });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("ya no tiene saldo suficiente");
    expect(tUpdate).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("al commit solo suman las solicitudes de feriado con días válidos", async () => {
    m.esFeriado.mockImplementation((tipo: string) => tipo === "Feriado Legal");
    tGetQuery.mockResolvedValue({
      docs: [
        { data: () => ({ tipo: "Feriado Legal", dias: 4 }) },
        { data: () => ({ tipo: "Permiso Sin Goce", dias: 20 }) },
        { data: () => ({ tipo: "Feriado Legal", dias: -3 }) },
        { data: () => ({ tipo: "Feriado Legal", dias: "abc" }) },
      ],
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.saldo).toHaveBeenLastCalledWith(expect.objectContaining({ diasUsados: 4 }));
  });

  it("falla interna: 500 genérico, sin filtrar el error ni escribir", async () => {
    m.generarPdf.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(tUpdate).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("falla de la transacción: 500 genérico, sin filtrar el error", async () => {
    m.runTransaction.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.notificar).not.toHaveBeenCalled();
  });
});
