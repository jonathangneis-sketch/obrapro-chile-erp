import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  pin: vi.fn(),
  get: vi.fn(),
  firmar: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal: m.sesion }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "9.9.9.9",
}));
vi.mock("@/lib/auth/pinFirma", () => ({ verificarPinFirma: m.pin }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: { getFiniquito: m.get, firmarFiniquito: m.firmar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const llamar = (cuerpo: unknown = { pin: "1234" }, id = "fin1") =>
  POST(
    new NextRequest(`http://localhost/api/portal/finiquitos/${id}/firmar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "p1", organizationId: "org1", trabajadorId: "11111111-1" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.pin.mockResolvedValue({ ok: true });
  m.get.mockResolvedValue({ id: "fin1", trabajadorId: "11111111-1", estado: "emitido" });
  m.firmar.mockResolvedValue({ ok: true });
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/portal/finiquitos/[id]/firmar", () => {
  it("sin sesión de portal: no avanza", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("límite de firmas: 429 antes de verificar el PIN", async () => {
    m.limite.mockResolvedValueOnce({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("límite de intentos de PIN: 429 antes de verificar", async () => {
    m.limite.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("PIN incorrecto: devuelve el estado de la verificación y no firma", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 403, error: "PIN incorrecto.", pinNoConfigurado: false });
    const res = await llamar({ pin: "0000" });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("PIN incorrecto.");
    expect(body.pinNoConfigurado).toBe(false);
    expect(m.get).not.toHaveBeenCalled();
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("PIN no configurado: propaga la marca al cliente", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 409, error: "Configura tu PIN.", pinNoConfigurado: true });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).pinNoConfigurado).toBe(true);
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("verifica el PIN del trabajador de la sesión, no uno enviado por el cliente", async () => {
    await llamar({ pin: "1234", trabajadorId: "99999999-9" });
    expect(m.pin).toHaveBeenCalledWith("11111111-1", "1234");
  });

  it("cuerpo no JSON: verifica con PIN indefinido y no firma si el PIN falla", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 400, error: "Ingresa tu PIN.", pinNoConfigurado: false });
    const res = await POST(
      new NextRequest("http://localhost/api/portal/finiquitos/fin1/firmar", {
        method: "POST",
        headers: { Authorization: "Bearer t" },
        body: "esto no es json",
      }),
      { params: Promise.resolve({ id: "fin1" }) },
    );
    expect(res.status).toBe(400);
    expect(m.pin).toHaveBeenCalledWith("11111111-1", undefined);
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("finiquito inexistente o de otra organización: 404 sin firmar", async () => {
    m.get.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.get).toHaveBeenCalledWith("fin1", "org1");
    expect(m.firmar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("el finiquito de otro trabajador responde 404 como si no existiera", async () => {
    m.get.mockResolvedValue({ id: "fin1", trabajadorId: "22222222-2", estado: "emitido" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.firmar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("firma: fecha e IP las pone el servidor y queda auditoría", async () => {
    const res = await llamar({ pin: "1234", firmaIp: "6.6.6.6", firmadaEn: "2000-01-01" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(m.firmar).toHaveBeenCalledWith(
      "fin1",
      "org1",
      "11111111-1",
      expect.objectContaining({ firmaIp: "9.9.9.9", firmadaEn: expect.stringMatching(/^20\d\d-/) }),
    );
    const args = m.firmar.mock.calls[0][3] as { firmadaEn: string };
    expect(args.firmadaEn).not.toBe("2000-01-01");
    expect(body.firmadaEn).toBe(args.firmadaEn);
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "finiquito_trabajo",
        entidadId: "fin1",
        accion: "firmado_por_trabajador",
        realizadoPor: "p1",
        rolUsuario: "PORTAL_TRABAJADOR",
        ipCliente: "9.9.9.9",
      }),
    );
  });

  it("ya firmado: 409 con la marca yaFirmada y sin auditoría nueva", async () => {
    m.firmar.mockResolvedValue({ ok: false, motivo: "ya_firmado" });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).yaFirmada).toBe(true);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("finiquito aún no disponible para firma (borrador): 409 sin auditoría", async () => {
    m.firmar.mockResolvedValue({ ok: false, motivo: "no_disponible_para_firma" });
    const res = await llamar();
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.yaFirmada).toBeUndefined();
    expect(body.error).toContain("no está disponible");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("otro motivo de rechazo del repositorio: 404 sin auditoría", async () => {
    m.firmar.mockResolvedValue({ ok: false, motivo: "no_encontrado" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el detalle", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla al auditar: 500 sin filtrar el detalle", async () => {
    m.auditoria.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
  it("el límite de PIN es por documento: firmar varios documentos seguidos no se bloquea entre sí", async () => {
    await llamar({ pin: "1234" }, "finA");
    await llamar({ pin: "1234" }, "finB");
    const llaves = m.limite.mock.calls.map((c) => c[0]);
    expect(llaves).toContain("pin-intento:p1:finA");
    expect(llaves).toContain("pin-intento:p1:finB");
    // Nunca una llave por usuario sola: compartiría el cupo entre todos sus documentos.
    expect(llaves).not.toContain("pin-intento:p1");
  });
});
