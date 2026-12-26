import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  update: vi.fn(),
  getTrabajador: vi.fn(),
  notificar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (nombre: string) => ({
      doc: (id: string) => ({ get: () => m.leer(nombre, id), update: m.update }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getTrabajador: m.getTrabajador },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarVacacionesRechazadas: m.notificar }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite, getClientIp: () => "10.0.0.1" }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST } from "../route";

const llamar = (id = "vac1", cuerpo: unknown = {}, crudo = false) =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/vacaciones/${id}/rechazar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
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
  dias: 3,
  fechaInicio: "2027-01-05",
  fechaFin: "2027-01-07",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.leer.mockResolvedValue(snap(vacacionBase));
  m.update.mockResolvedValue(undefined);
  m.getTrabajador.mockResolvedValue({ id: "t1", nombres: "Ana", apellidos: "Prueba", emailPersonal: "ana@ejemplo.test" });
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
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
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
    expect(m.update).not.toHaveBeenCalled();
  });

  it("plan sin el módulo RRHH: 402 y no escribe", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("límite de rechazos superado: 429 y no escribe", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud inexistente: 404 y no escribe", async () => {
    m.leer.mockResolvedValue(snap(null));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud de otra organización: 404 (no revela que existe) y no escribe", async () => {
    m.leer.mockResolvedValue(snap({ ...vacacionBase, organizationId: "orgAjena" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain("no pertenece a tu organización");
    expect(m.update).not.toHaveBeenCalled();
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("solicitud ya aprobada: 400 y no la pisa", async () => {
    m.leer.mockResolvedValue(snap({ ...vacacionBase, estado: "Aprobado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("solicitud ya rechazada: 400 y no escribe de nuevo", async () => {
    m.leer.mockResolvedValue(snap({ ...vacacionBase, estado: "Rechazado" }));
    const res = await llamar();
    expect(res.status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("camino feliz: rechaza con el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar("vac1", {
      motivo: "  Faena crítica  ",
      organizationId: "orgAjena",
      rechazadoPor: "otro",
      estado: "Aprobado",
    });
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(m.update).toHaveBeenCalledTimes(1);
    const cambios = m.update.mock.calls[0][0];
    expect(cambios).toEqual({
      estado: "Rechazado",
      rechazadoPor: "u1",
      rechazadoEn: "TS",
      motivoRechazo: "Faena crítica",
    });
    expect(m.getTrabajador).toHaveBeenCalledWith("t1", "org1");
    expect(m.notificar.mock.calls[0][0]).toMatchObject({
      destinatario: "ana@ejemplo.test",
      motivo: "Faena crítica",
      diasHabiles: 3,
    });
  });

  it("sin motivo ni cuerpo legible: rechaza igual y no guarda motivoRechazo", async () => {
    const res = await llamar("vac1", "{roto", true);
    expect(res.status).toBe(200);
    expect(m.update.mock.calls[0][0]).not.toHaveProperty("motivoRechazo");
  });

  it("un motivo no textual se ignora", async () => {
    await llamar("vac1", { motivo: { x: 1 } });
    expect(m.update.mock.calls[0][0]).not.toHaveProperty("motivoRechazo");
  });

  it("si el correo falla, el rechazo igual queda registrado (200)", async () => {
    m.getTrabajador.mockRejectedValue(new Error("lectura caída"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.update.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
