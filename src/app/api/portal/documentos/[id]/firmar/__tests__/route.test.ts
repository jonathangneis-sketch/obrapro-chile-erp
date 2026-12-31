/** POST /api/portal/documentos/[id]/firmar: firma simple con PIN, solo del documento propio y una sola vez. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, pin, limite, auditoria, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  pin: vi.fn(),
  limite: vi.fn(),
  auditoria: vi.fn(),
  estado: { docs: {} as Record<string, Record<string, unknown>>, actualizados: [] as { ruta: string; datos: Record<string, unknown> }[] },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/auth/pinFirma", () => ({ verificarPinFirma: pin }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: limite, getClientIp: () => "9.9.9.9" }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: auditoria }));
vi.mock("@/lib/firebaseAdmin", () => {
  const ref = (coleccion: string, id: string) => ({
    path: `${coleccion}/${id}`,
    get: async () => ({ exists: `${coleccion}/${id}` in estado.docs, data: () => estado.docs[`${coleccion}/${id}`] }),
  });
  return {
    adminDb: () => ({
      collection: (c: string) => ({ doc: (id: string) => ref(c, id) }),
      runTransaction: async (fn: (tx: unknown) => Promise<void>) =>
        fn({
          get: async (r: { get: () => Promise<unknown> }) => r.get(),
          update: (r: { path: string }, datos: Record<string, unknown>) => {
            estado.actualizados.push({ ruta: r.path, datos });
            estado.docs[r.path] = { ...estado.docs[r.path], ...datos };
          },
        }),
    }),
  };
});

import { POST } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const firmar = (id: string, cuerpo: Record<string, unknown>) =>
  POST(
    new NextRequest(`http://localhost/api/portal/documentos/${id}/firmar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  estado.actualizados = [];
  estado.docs = { "contratos_trabajo/c1": { organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "vigente" } };
  verificarSesionPortal.mockResolvedValue(SESION);
  limite.mockResolvedValue({ allowed: true });
  pin.mockResolvedValue({ ok: true });
});

describe("POST /api/portal/documentos/[id]/firmar", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await firmar("c1", { tipo: "contrato", pin: "1234" })).status).toBe(401);
    expect(estado.actualizados).toEqual([]);
  });

  it("no firma si el PIN no es válido", async () => {
    pin.mockResolvedValue({ ok: false, status: 401, error: "PIN incorrecto.", pinNoConfigurado: false });
    const r = await firmar("c1", { tipo: "contrato", pin: "0000" });
    expect(r.status).toBe(401);
    expect(estado.actualizados).toEqual([]);
  });

  it("firma el documento propio con fecha, IP y firmante puestos por el servidor", async () => {
    const r = await firmar("c1", { tipo: "contrato", pin: "1234", firmadaEn: "1999-01-01", firmaIp: "6.6.6.6" });
    expect(r.status).toBe(200);
    expect(pin).toHaveBeenCalledWith("trab1", "1234");
    const { datos } = estado.actualizados[0];
    expect(datos).toMatchObject({ firmado: true, firmaIp: "9.9.9.9", firmadoPorUid: "u1", firmadoPorId: "trab1" });
    expect(datos.firmadaEn).not.toBe("1999-01-01");
    expect(auditoria).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "orgA", accion: "firmado_por_trabajador" }));
  });

  it("404 para un documento de otra empresa y 403 para uno de otro trabajador", async () => {
    estado.docs["contratos_trabajo/ajeno"] = { organizationId: "orgB", trabajadorId: "trab1" };
    estado.docs["contratos_trabajo/deOtro"] = { organizationId: "orgA", trabajadorId: "otro" };
    expect((await firmar("ajeno", { tipo: "contrato", pin: "1234" })).status).toBe(404);
    expect((await firmar("deOtro", { tipo: "contrato", pin: "1234" })).status).toBe(403);
    expect((await firmar("noExiste", { tipo: "contrato", pin: "1234" })).status).toBe(404);
    expect(estado.actualizados).toEqual([]);
  });

  it("no deja firmar un contrato en borrador ni firmar dos veces", async () => {
    estado.docs["contratos_trabajo/borrador"] = { organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "borrador" };
    expect((await firmar("borrador", { tipo: "contrato", pin: "1234" })).status).toBe(409);
    expect((await firmar("c1", { tipo: "contrato", pin: "1234" })).status).toBe(200);
    const otra = await firmar("c1", { tipo: "contrato", pin: "1234" });
    expect(otra.status).toBe(409);
    expect((await otra.json()).yaFirmada).toBe(true);
  });

  it("no firma una liquidación en borrador o sin PDF", async () => {
    estado.docs["liquidaciones_sueldo/b"] = { organizationId: "orgA", trabajadorId: "trab1", estado: "borrador" };
    estado.docs["liquidaciones_sueldo/s"] = { organizationId: "orgA", trabajadorId: "trab1", estado: "emitida" };
    expect((await firmar("b", { tipo: "liquidacion", pin: "1234" })).status).toBe(409);
    expect((await firmar("s", { tipo: "liquidacion", pin: "1234" })).status).toBe(409);
    expect(estado.actualizados).toEqual([]);
  });

  it("un feriado solo se firma cuando está aprobado, y una sola vez", async () => {
    for (const estadoSolicitud of ["Pendiente", "Rechazado", undefined]) {
      estado.docs["vacaciones/v"] = { organizationId: "orgA", trabajadorId: "trab1", estado: estadoSolicitud };
      expect((await firmar("v", { tipo: "permiso", pin: "1234" })).status).toBe(409);
    }
    expect(estado.actualizados).toEqual([]);

    estado.docs["vacaciones/v"] = { organizationId: "orgA", trabajadorId: "trab1", estado: "Aprobado", aprobadoEn: "2026-12-01" };
    expect((await firmar("v", { tipo: "permiso", pin: "1234" })).status).toBe(200);
    expect((await firmar("v", { tipo: "permiso", pin: "1234" })).status).toBe(409);
    expect(estado.actualizados).toHaveLength(1);
  });

  it("rechaza un tipo de documento desconocido", async () => {
    expect((await firmar("c1", { tipo: "hipoteca", pin: "1234" })).status).toBe(400);
  });
});
