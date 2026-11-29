import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  modulo: vi.fn(),
  leer: vi.fn(),
  txUpdate: vi.fn(),
  auditoria: vi.fn(),
  notificar: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({ ruta: `${col}/${id}`, get: () => m.leer(`${col}/${id}`) }),
    }),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        get: (ref: { ruta: string }) => m.leer(ref.ruta),
        update: (ref: { ruta: string }, datos: unknown) => m.txUpdate(ref.ruta, datos),
      }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));
// Sesión de staff REAL con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ getClientIp: () => "1.2.3.4" }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarSolicitudArcopResuelta: m.notificar }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));

import { PATCH } from "../route";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

const TRABAJADOR = "15000000-9";
const haceDias = (dias: number) => ({ toDate: () => new Date(Date.now() - dias * 86_400_000) });

const llamar = (
  cuerpo: unknown = { accion: "responder", respuesta: "Se corrigió su dirección." },
  id = "s1",
  auth: string | null = "Bearer t",
) =>
  PATCH(
    new NextRequest(`http://localhost/api/rrhh/derechos-arcop/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const tokenStaff = (rolAplicacion = "RRHH") => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion,
  email: "rrhh@empresa.cl",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
});

const solicitud = (extra: Datos = {}): Datos => ({
  organizationId: "org1",
  trabajadorId: TRABAJADOR,
  trabajadorNombre: "Ana Pérez",
  derecho: "rectificacion",
  estado: "pendiente",
  creadoEn: haceDias(5),
  ...extra,
});

const sinCambios = () => {
  expect(m.txUpdate).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
  expect(m.notificar).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  docs = new Map<string, Datos>([
    ["solicitudes_arcop/s1", solicitud()],
    [`trabajadores/${TRABAJADOR}`, { portalEmail: "ana@correo.cl", emailPersonal: "otra@correo.cl" }],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.token.mockResolvedValue(tokenStaff());
  m.modulo.mockResolvedValue({ ok: true });
  m.txUpdate.mockResolvedValue(undefined);
  m.auditoria.mockResolvedValue(undefined);
  m.notificar.mockResolvedValue({ ok: true });
});

describe("PATCH /api/rrhh/derechos-arcop/[id]", () => {
  it("sin token: 401", async () => {
    expect((await llamar(undefined, "s1", null)).status).toBe(401);
    sinCambios();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: TRABAJADOR });
    expect((await llamar()).status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("CONTADOR u otro rol: 403", async () => {
    for (const rol of ["CONTADOR", "GERENTE_PROYECTO"]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(403);
    }
    expect(m.leer).not.toHaveBeenCalled();
    sinCambios();
  });

  it("módulo RRHH fuera del plan: 402", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(402);
    sinCambios();
  });

  it("acción no reconocida: 400", async () => {
    expect((await llamar({ accion: "borrar" })).status).toBe(400);
    expect((await llamar({})).status).toBe(400);
    sinCambios();
  });

  // Corregido en la Parte 32: antes respondía 500.
  it("body que no es JSON: 400", async () => {
    const res = await llamar("{no-json");
    expect(res.status).toBe(400);
  });

  it("solicitud de otra organización: 404 idéntico al inexistente, sin tocarla", async () => {
    docs.set("solicitudes_arcop/ajena", solicitud({ organizationId: "org2" }));
    const resAjena = await llamar(undefined, "ajena");
    const resInexistente = await llamar(undefined, "no-existe");
    expect(resAjena.status).toBe(404);
    expect(resInexistente.status).toBe(404);
    expect(await resAjena.json()).toEqual(await resInexistente.json());
    sinCambios();
  });

  describe("prorrogar", () => {
    it("dentro de plazo: transacción, auditoría y 200", async () => {
      const res = await llamar({ accion: "prorrogar" });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, estado: "prorrogada" });
      expect(m.txUpdate).toHaveBeenCalledWith("solicitudes_arcop/s1", {
        estado: "prorrogada",
        prorrogadaEn: "SERVER_TS",
      });
      expect(m.auditoria).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: "org1",
          entidad: "solicitud_arcop",
          entidadId: "s1",
          accion: "prorrogada",
          realizadoPor: "u1",
          rolUsuario: "RRHH",
          ipCliente: "1.2.3.4",
        }),
      );
    });

    it("ya prorrogada, vencida o cerrada: 400", async () => {
      docs.set("solicitudes_arcop/s1", solicitud({ estado: "prorrogada" }));
      expect((await llamar({ accion: "prorrogar" })).status).toBe(400);
      docs.set("solicitudes_arcop/s1", solicitud({ creadoEn: haceDias(40) }));
      expect((await llamar({ accion: "prorrogar" })).status).toBe(400);
      docs.set("solicitudes_arcop/s1", solicitud({ estado: "respondida" }));
      expect((await llamar({ accion: "prorrogar" })).status).toBe(400);
      sinCambios();
    });

    it("carrera: otro usuario la cerró antes de la transacción → 409", async () => {
      m.leer
        .mockImplementationOnce(async () => ({ exists: true, data: () => solicitud() }))
        .mockImplementationOnce(async () => ({ exists: true, data: () => solicitud({ estado: "respondida" }) }));
      expect((await llamar({ accion: "prorrogar" })).status).toBe(409);
      sinCambios();
    });
  });

  describe("responder / rechazar", () => {
    it("respuesta demasiado corta: 400", async () => {
      expect((await llamar({ accion: "responder", respuesta: "  ok  " })).status).toBe(400);
      expect((await llamar({ accion: "rechazar" })).status).toBe(400);
      sinCambios();
    });

    it("solicitud ya cerrada: 400", async () => {
      docs.set("solicitudes_arcop/s1", solicitud({ estado: "rechazada" }));
      expect((await llamar()).status).toBe(400);
      sinCambios();
    });

    it("responder: guarda respuesta y quién respondió (de la sesión), audita y notifica", async () => {
      const res = await llamar({
        accion: "responder",
        respuesta: "  Se corrigió su dirección.  ",
        respondidoPorEmail: "falso@x.cl",
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, estado: "respondida", notificado: true });
      expect(m.txUpdate).toHaveBeenCalledWith("solicitudes_arcop/s1", {
        estado: "respondida",
        respuesta: "Se corrigió su dirección.",
        respondidoPorEmail: "rrhh@empresa.cl",
        respondidoEn: "SERVER_TS",
      });
      expect(m.auditoria).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: "org1",
          entidadId: "s1",
          accion: "respondida",
          realizadoPor: "u1",
          valorNuevo: { estado: "respondida", respuesta: "Se corrigió su dirección." },
        }),
      );
      expect(m.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          destinatario: "ana@correo.cl",
          acogida: true,
          portalUrl: "https://app.test/portal/derechos-arcop",
        }),
      );
    });

    it("una solicitud prorrogada sí se puede rechazar", async () => {
      docs.set("solicitudes_arcop/s1", solicitud({ estado: "prorrogada", creadoEn: haceDias(45) }));
      const res = await llamar({ accion: "rechazar", respuesta: "Dato necesario por obligación legal." });
      expect(res.status).toBe(200);
      expect((await res.json()).estado).toBe("rechazada");
      expect(m.notificar).toHaveBeenCalledWith(expect.objectContaining({ acogida: false }));
    });

    it("carrera: ya resuelta dentro de la transacción → 409", async () => {
      m.leer
        .mockImplementationOnce(async () => ({ exists: true, data: () => solicitud() }))
        .mockImplementationOnce(async () => ({ exists: true, data: () => solicitud({ estado: "respondida" }) }));
      expect((await llamar()).status).toBe(409);
      sinCambios();
    });

    it("el correo es best-effort: si falla o no hay correo, igual responde 200 con notificado:false", async () => {
      m.notificar.mockResolvedValueOnce({ ok: false, error: "smtp" });
      const res1 = await llamar();
      expect(res1.status).toBe(200);
      expect((await res1.json()).notificado).toBe(false);

      docs.set("solicitudes_arcop/s1", solicitud());
      docs.set(`trabajadores/${TRABAJADOR}`, {});
      const res2 = await llamar();
      expect(res2.status).toBe(200);
      expect((await res2.json()).notificado).toBe(false);

      m.notificar.mockRejectedValueOnce(new Error("caído"));
      docs.set(`trabajadores/${TRABAJADOR}`, { emailEmpresa: "ana@empresa.cl" });
      const res3 = await llamar();
      expect(res3.status).toBe(200);
      expect((await res3.json()).notificado).toBe(false);
    });
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.leer.mockRejectedValueOnce(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
