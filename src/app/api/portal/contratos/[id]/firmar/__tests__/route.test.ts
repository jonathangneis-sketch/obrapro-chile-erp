import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  limite: vi.fn(),
  pin: vi.fn(),
  get: vi.fn(),
  firmar: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
// Sesión de portal REAL con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "9.9.9.9",
}));
vi.mock("@/lib/auth/pinFirma", () => ({ verificarPinFirma: m.pin }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: { getContrato: m.get, firmarContrato: m.firmar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const TRABAJADOR = "15000000-9";
const OTRO_TRABAJADOR = "16000000-7";

const llamar = (cuerpo: unknown = { pin: "482915" }, id = "ct1", auth: string | null = "Bearer t") =>
  POST(
    new NextRequest(`http://localhost/api/portal/contratos/${id}/firmar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const sinFirma = () => {
  expect(m.firmar).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PORTAL_IMPERSONACION_DEV", "");
  m.token.mockResolvedValue({
    uid: "p1",
    portal: true,
    portalOrgId: "org1",
    trabajadorId: TRABAJADOR,
    debeCambiarClave: false,
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.pin.mockResolvedValue({ ok: true });
  m.get.mockResolvedValue({ id: "ct1", trabajadorId: TRABAJADOR, organizationId: "org1", estadoContrato: "vigente" });
  m.firmar.mockResolvedValue({ ok: true });
  m.auditoria.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/portal/contratos/[id]/firmar", () => {
  it("sin token: 401 y no avanza", async () => {
    const res = await llamar(undefined, "ct1", null);
    expect(res.status).toBe(401);
    expect(m.pin).not.toHaveBeenCalled();
    sinFirma();
  });

  it("token inválido: 401", async () => {
    m.token.mockRejectedValue(new Error("expirado"));
    expect((await llamar()).status).toBe(401);
    sinFirma();
  });

  it("token de staff (sin claim portal) se rechaza: 403", async () => {
    m.token.mockResolvedValue({ uid: "u1", organizationId: "org1", rolAplicacion: "RRHH", email_verified: true });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.get).not.toHaveBeenCalled();
    sinFirma();
  });

  it("límite de firmas: 429 antes de leer el body", async () => {
    m.limite.mockResolvedValueOnce({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("firmar-contrato:p1");
    expect(m.pin).not.toHaveBeenCalled();
  });

  it("límite de intentos de PIN: 429 antes de verificar", async () => {
    m.limite.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[1][0]).toBe("pin-intento:p1:ct1");
    expect(m.pin).not.toHaveBeenCalled();
    sinFirma();
  });

  it("PIN incorrecto o no configurado: devuelve el estado de la verificación y no mira el contrato", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 409, error: "Configura tu PIN.", pinNoConfigurado: true });
    const res = await llamar({ pin: "000000" });
    expect(res.status).toBe(409);
    expect((await res.json()).pinNoConfigurado).toBe(true);
    expect(m.get).not.toHaveBeenCalled();
    sinFirma();
  });

  it("verifica el PIN del trabajador de la sesión, no uno enviado por el cliente", async () => {
    await llamar({ pin: "482915", trabajadorId: OTRO_TRABAJADOR });
    expect(m.pin).toHaveBeenCalledWith(TRABAJADOR, "482915");
  });

  it("la organización y el trabajador salen del token", async () => {
    await llamar({ pin: "482915", organizationId: "org2", trabajadorId: OTRO_TRABAJADOR });
    expect(m.get).toHaveBeenCalledWith("ct1", "org1");
    expect(m.firmar).toHaveBeenCalledWith("ct1", "org1", TRABAJADOR, expect.any(Object));
  });

  it("contrato inexistente o de otra organización: 404", async () => {
    m.get.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Documento no encontrado.");
    sinFirma();
  });

  it("contrato de otro trabajador: 404 idéntico al inexistente (no revela que existe)", async () => {
    m.get.mockResolvedValue({ id: "ct1", trabajadorId: OTRO_TRABAJADOR, estadoContrato: "vigente" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Documento no encontrado." });
    sinFirma();
  });

  it("contrato en borrador: 409", async () => {
    m.get.mockResolvedValue({ id: "ct1", trabajadorId: TRABAJADOR, estadoContrato: "borrador" });
    expect((await llamar()).status).toBe(409);
    sinFirma();
  });

  it("firma: fecha e IP las pone el servidor y queda auditoría", async () => {
    const res = await llamar({ pin: "482915", firmaIp: "6.6.6.6", firmadaEn: "2000-01-01" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.firmadaEn).toMatch(/^20\d\d-/);
    expect(body.firmadaEn).not.toBe("2000-01-01");
    expect(m.firmar).toHaveBeenCalledWith("ct1", "org1", TRABAJADOR, {
      firmadaEn: body.firmadaEn,
      firmaIp: "9.9.9.9",
    });
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "contrato_trabajo",
        entidadId: "ct1",
        accion: "firmado_por_trabajador",
        realizadoPor: "p1",
        rolUsuario: "PORTAL_TRABAJADOR",
        ipCliente: "9.9.9.9",
        valorNuevo: { firmadaEn: body.firmadaEn, trabajadorId: TRABAJADOR },
      }),
    );
  });

  it("ya firmado: 409 con yaFirmada y sin auditoría nueva", async () => {
    m.firmar.mockResolvedValue({ ok: false, motivo: "ya_firmado" });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).yaFirmada).toBe(true);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("carrera con la transacción: no disponible → 409; no encontrado → 404", async () => {
    m.firmar.mockResolvedValueOnce({ ok: false, motivo: "no_disponible_para_firma" });
    expect((await llamar()).status).toBe(409);
    m.firmar.mockResolvedValueOnce({ ok: false, motivo: "no_encontrado" });
    expect((await llamar()).status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el detalle", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
  it("el límite de PIN es por documento: firmar varios documentos seguidos no se bloquea entre sí", async () => {
    await llamar({ pin: "1234" }, "ctA");
    await llamar({ pin: "1234" }, "ctB");
    const llaves = m.limite.mock.calls.map((c) => c[0]);
    expect(llaves).toContain("pin-intento:p1:ctA");
    expect(llaves).toContain("pin-intento:p1:ctB");
    // Nunca una llave por usuario sola: compartiría el cupo entre todos sus documentos.
    expect(llaves).not.toContain("pin-intento:p1");
  });
});
