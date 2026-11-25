import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  getTrabajador: vi.fn(),
  notificar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: m.collection }),
  adminAuth: () => ({}),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getTrabajador: m.getTrabajador },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({
  notificarVacacionesRechazadas: m.notificar,
}));

import { POST } from "../route";

const llamar = (cuerpo?: unknown, id = "vac1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/vacaciones/${id}/rechazar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const solicitud = (extra: Record<string, unknown> = {}) => ({
  exists: true,
  data: () => ({
    organizationId: "org1",
    estado: "Pendiente",
    trabajadorId: "t1",
    trabajadorNombre: "Ana Pérez",
    fechaInicio: "2026-12-01",
    fechaFin: "2026-12-05",
    dias: 5,
    ...extra,
  }),
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.modulo.mockResolvedValue({ ok: true });
  m.collection.mockReturnValue({ doc: m.doc });
  m.doc.mockReturnValue({ get: m.get, update: m.update });
  m.get.mockResolvedValue(solicitud());
  m.update.mockResolvedValue(undefined);
  m.getTrabajador.mockResolvedValue({ nombres: "Ana", apellidos: "Pérez", emailPersonal: "ana@correo.cl" });
  m.notificar.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/vacaciones/[id]/rechazar", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.collection).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("módulo RRHH fuera del plan: 402 y no escribe", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "rrhh");
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud inexistente: 404", async () => {
    m.get.mockResolvedValue({ exists: false, data: () => undefined });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("solicitud de otra organización: 404 (no confirma que exista) sin escribir ni notificar", async () => {
    m.get.mockResolvedValue(solicitud({ organizationId: "otraOrg" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.getTrabajador).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("ya aprobada: 400 y no se puede rechazar", async () => {
    m.get.mockResolvedValue(solicitud({ estado: "Aprobado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("ya rechazada: 400 sin reescribir ni reenviar el correo", async () => {
    m.get.mockResolvedValue(solicitud({ estado: "Rechazado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("rechazo sin cuerpo: marca Rechazado con el actor de la sesión y sin motivo", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(m.collection).toHaveBeenCalledWith("vacaciones");
    expect(m.doc).toHaveBeenCalledWith("vac1");
    expect(m.update).toHaveBeenCalledTimes(1);
    const cambios = m.update.mock.calls[0][0] as Record<string, unknown>;
    expect(cambios).toEqual({
      estado: "Rechazado",
      rechazadoPor: "u1",
      rechazadoEn: "SERVER_TS",
    });
  });

  it("el estado y el actor no se toman del cliente", async () => {
    await llamar({ motivo: "Falta de personal", estado: "Aprobado", rechazadoPor: "atacante", organizationId: "otra" });
    const cambios = m.update.mock.calls[0][0] as Record<string, unknown>;
    expect(cambios.estado).toBe("Rechazado");
    expect(cambios.rechazadoPor).toBe("u1");
    expect(cambios).not.toHaveProperty("organizationId");
  });

  it("guarda el motivo recortado y lo incluye en el correo", async () => {
    await llamar({ motivo: "  Faena crítica  " });
    expect((m.update.mock.calls[0][0] as Record<string, unknown>).motivoRechazo).toBe("Faena crítica");
    expect(m.notificar).toHaveBeenCalledWith(
      expect.objectContaining({
        destinatario: "ana@correo.cl",
        nombreTrabajador: "Ana Pérez",
        diasHabiles: 5,
        motivo: "Faena crítica",
        portalUrl: "https://app.test/portal/solicitudes",
      }),
    );
  });

  it("motivo vacío o no textual se ignora", async () => {
    await llamar({ motivo: "   " });
    expect(m.update.mock.calls[0][0]).not.toHaveProperty("motivoRechazo");
    m.update.mockClear();
    await llamar({ motivo: 123 });
    expect(m.update.mock.calls[0][0]).not.toHaveProperty("motivoRechazo");
  });

  it("cuerpo que no es JSON válido no impide el rechazo", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/rrhh/vacaciones/vac1/rechazar", {
        method: "POST",
        headers: { Authorization: "Bearer t" },
        body: "no-es-json",
      }),
      { params: Promise.resolve({ id: "vac1" }) },
    );
    expect(res.status).toBe(200);
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("busca al trabajador solo dentro de la organización de la sesión", async () => {
    await llamar();
    expect(m.getTrabajador).toHaveBeenCalledWith("t1", "org1");
  });

  it("trabajador sin correo real: rechaza igual pero no envía correo", async () => {
    m.getTrabajador.mockResolvedValue({
      nombres: "Ana",
      apellidos: "Pérez",
      portalEmail: "111111111@portal.obrapro.cl",
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: rechaza igual y no envía correo", async () => {
    m.getTrabajador.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("solicitud sin trabajadorId: rechaza sin buscar ni notificar", async () => {
    m.get.mockResolvedValue(solicitud({ trabajadorId: undefined }));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.getTrabajador).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("si el correo falla, el rechazo ya registrado se mantiene (200)", async () => {
    m.notificar.mockRejectedValue(new Error("smtp caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("si falla la búsqueda del trabajador, el rechazo se mantiene (200)", async () => {
    m.getTrabajador.mockRejectedValue(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("falla al escribir: 500 genérico, sin filtrar el error ni notificar", async () => {
    m.update.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("falla al leer: 500 genérico, sin filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
