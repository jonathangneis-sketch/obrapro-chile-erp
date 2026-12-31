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
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getLiquidacion: m.get, firmarLiquidacion: m.firmar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const llamar = (cuerpo: unknown = { pin: "1234" }, id = "liq1") =>
  POST(
    new NextRequest(`http://localhost/api/portal/liquidaciones/${id}/firmar`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "p1", organizationId: "org1", trabajadorId: "11111111-1" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.pin.mockResolvedValue({ ok: true });
  m.get.mockResolvedValue({
    trabajadorId: "11111111-1",
    estado: "emitida",
    pdfStoragePath: "x.pdf",
    periodo: "2026-10",
  });
  m.firmar.mockResolvedValue({ ok: true });
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/portal/liquidaciones/[id]/firmar", () => {
  it("sin sesión de portal: no avanza", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("PIN incorrecto: devuelve el estado de la verificación y no firma", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 403, error: "PIN incorrecto.", pinNoConfigurado: false });
    const res = await llamar({ pin: "0000" });
    expect(res.status).toBe(403);
    expect(m.firmar).not.toHaveBeenCalled();
    expect(m.get).not.toHaveBeenCalled();
  });

  it("PIN de 4 dígitos: no firma y avisa a la pantalla que hay que cambiarlo", async () => {
    m.pin.mockResolvedValue({ ok: false, status: 409, error: "cámbialo", pinDebeCambiar: true });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ pinDebeCambiar: true });
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("verifica el PIN del trabajador de la sesión, no uno enviado por el cliente", async () => {
    await llamar({ pin: "1234", trabajadorId: "99999999-9" });
    expect(m.pin).toHaveBeenCalledWith("11111111-1", "1234");
  });

  it("límite de intentos de PIN: 429 antes de verificar", async () => {
    m.limite.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.pin).not.toHaveBeenCalled();
  });

  it("la liquidación de otro trabajador responde 404 como si no existiera", async () => {
    m.get.mockResolvedValue({ trabajadorId: "22222222-2", estado: "emitida", pdfStoragePath: "x.pdf" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("no se firma un borrador ni una liquidación sin PDF: 409", async () => {
    m.get.mockResolvedValue({ trabajadorId: "11111111-1", estado: "borrador", pdfStoragePath: "x.pdf" });
    expect((await llamar()).status).toBe(409);
    m.get.mockResolvedValue({ trabajadorId: "11111111-1", estado: "emitida", pdfStoragePath: "" });
    expect((await llamar()).status).toBe(409);
    expect(m.firmar).not.toHaveBeenCalled();
  });

  it("firma: fecha e IP las pone el servidor y queda auditoría", async () => {
    const res = await llamar({ pin: "1234", firmaIp: "6.6.6.6", firmadaEn: "2000-01-01" });
    expect(res.status).toBe(200);
    expect(m.firmar).toHaveBeenCalledWith(
      "liq1",
      "org1",
      "11111111-1",
      expect.objectContaining({ firmaIp: "9.9.9.9", firmadaEn: expect.stringMatching(/^20\d\d-/) }),
    );
    const args = m.firmar.mock.calls[0][3] as { firmadaEn: string };
    expect(args.firmadaEn).not.toBe("2000-01-01");
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: "firmada_por_trabajador",
        rolUsuario: "PORTAL_TRABAJADOR",
        ipCliente: "9.9.9.9",
      }),
    );
  });

  it("ya firmada: 409 con la marca yaFirmada y sin auditoría nueva", async () => {
    m.firmar.mockResolvedValue({ ok: false, motivo: "ya_firmada" });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect((await res.json()).yaFirmada).toBe(true);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el detalle", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
  it("el límite de PIN es por documento: firmar varios documentos seguidos no se bloquea entre sí", async () => {
    await llamar({ pin: "1234" }, "liqA");
    await llamar({ pin: "1234" }, "liqB");
    const llaves = m.limite.mock.calls.map((c) => c[0]);
    expect(llaves).toContain("pin-intento:p1:liqA");
    expect(llaves).toContain("pin-intento:p1:liqB");
    // Nunca una llave por usuario sola: compartiría el cupo entre todos sus documentos.
    expect(llaves).not.toContain("pin-intento:p1");
  });
});
