import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  actualizar: vi.fn(),
  verificarPin: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: () => m.leer(`${col}/${id}`),
        update: (datos: unknown) => m.actualizar(`${col}/${id}`, datos),
      }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));
// Sesión de portal REAL con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite }));
vi.mock("@/lib/auth/pinFirma", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/pinFirma")>("@/lib/auth/pinFirma");
  return { ...real, verificarPinFirma: m.verificarPin };
});

import { POST } from "../route";

const TRABAJADOR = "15000000-9";

const llamar = (cuerpo: unknown = { pin: "482915" }, auth: string | null = "Bearer t") =>
  POST(
    new NextRequest("http://localhost/api/portal/perfil/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
      body: JSON.stringify(cuerpo),
    }),
  );

const tokenPortal = (extra: Record<string, unknown> = {}) => ({
  uid: "p1",
  portal: true,
  portalOrgId: "org1",
  trabajadorId: TRABAJADOR,
  debeCambiarClave: false,
  ...extra,
});

let trabajador: Record<string, unknown> | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PORTAL_IMPERSONACION_DEV", "");
  trabajador = { nombre: "Ana" };
  m.token.mockResolvedValue(tokenPortal());
  m.limite.mockResolvedValue({ allowed: true });
  m.leer.mockImplementation(async () => ({ exists: trabajador !== undefined, data: () => trabajador }));
  m.actualizar.mockResolvedValue(undefined);
  m.verificarPin.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/portal/perfil/pin", () => {
  it("sin token: 401 y no toca nada", async () => {
    const res = await llamar(undefined, null);
    expect(res.status).toBe(401);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("token inválido: 401", async () => {
    m.token.mockRejectedValue(new Error("expirado"));
    expect((await llamar()).status).toBe(401);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("token de staff (sin claim portal) se rechaza: 403", async () => {
    m.token.mockResolvedValue({
      uid: "u1",
      organizationId: "org1",
      rolAplicacion: "SUPER_ADMIN",
      email_verified: true,
    });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("token de portal a medio construir (sin trabajadorId): 403", async () => {
    m.token.mockResolvedValue(tokenPortal({ trabajadorId: undefined }));
    expect((await llamar()).status).toBe(403);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("cuenta con cambio de clave inicial pendiente: 403", async () => {
    m.token.mockResolvedValue(tokenPortal({ debeCambiarClave: true }));
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("límite por uid: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("set-pin-firma:p1");
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("formato: el PIN nuevo debe ser de 6 dígitos (ni 4 legados, ni letras, ni número)", async () => {
    for (const pin of ["1234", "12a456", "1234567", 482915, undefined]) {
      const res = await llamar({ pin });
      expect(res.status).toBe(400);
    }
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("primera vez: no pide PIN actual y guarda hash + salt, nunca el PIN en claro", async () => {
    const res = await llamar({ pin: "482915" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(m.verificarPin).not.toHaveBeenCalled();
    const [ruta, datos] = m.actualizar.mock.calls[0] as [string, Record<string, unknown>];
    expect(ruta).toBe(`trabajadores/${TRABAJADOR}`);
    expect(datos.pinFirmaHash).toMatch(/^[0-9a-f]+$/);
    expect(datos.pinFirmaSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(datos.pinFirmaConfiguradoEn).toBe("SERVER_TS");
    expect(JSON.stringify(datos)).not.toContain("482915");
  });

  it("el trabajador sale del token: un trabajadorId en el body se ignora", async () => {
    await llamar({ pin: "482915", trabajadorId: "16000000-7" });
    expect(m.leer).toHaveBeenCalledWith(`trabajadores/${TRABAJADOR}`);
    expect(m.actualizar).toHaveBeenCalledWith(`trabajadores/${TRABAJADOR}`, expect.any(Object));
  });

  describe("cambio de un PIN ya configurado", () => {
    beforeEach(() => {
      trabajador = { pinFirmaHash: "abc", pinFirmaSalt: "def" };
    });

    it("sin PIN actual: 400 con requierePinActual y no cambia", async () => {
      m.verificarPin.mockResolvedValue({ ok: false, status: 400, error: "Falta el PIN." });
      const res = await llamar({ pin: "482915" });
      expect(res.status).toBe(400);
      expect((await res.json()).requierePinActual).toBe(true);
      expect(m.actualizar).not.toHaveBeenCalled();
    });

    it("PIN actual incorrecto: 401 y no cambia; se verifica el del trabajador de la sesión", async () => {
      m.verificarPin.mockResolvedValue({ ok: false, status: 401, error: "PIN incorrecto." });
      const res = await llamar({ pin: "482915", pinActual: "111111", trabajadorId: "16000000-7" });
      expect(res.status).toBe(401);
      expect(m.verificarPin).toHaveBeenCalledWith(TRABAJADOR, "111111");
      expect(m.actualizar).not.toHaveBeenCalled();
    });

    it("PIN bloqueado por intentos: 423 con el aviso de bloqueo, y no cambia", async () => {
      m.verificarPin.mockResolvedValue({ ok: false, status: 423, error: "Bloqueado." });
      const res = await llamar({ pin: "482915", pinActual: "111111" });
      expect(res.status).toBe(423);
      expect((await res.json()).error).toBe("Bloqueado.");
      expect(m.actualizar).not.toHaveBeenCalled();
    });

    it("no se pudo verificar el PIN (503): se informa la falla, NO «no coincide», y no cambia", async () => {
      m.verificarPin.mockResolvedValue({ ok: false, status: 503, error: "No pudimos verificar tu PIN en este momento." });
      const res = await llamar({ pin: "482915", pinActual: "111111" });
      expect(res.status).toBe(503);
      const cuerpo = await res.json();
      expect(cuerpo.error).toBe("No pudimos verificar tu PIN en este momento.");
      expect(cuerpo.requierePinActual).toBeUndefined();
      expect(m.actualizar).not.toHaveBeenCalled();
    });

    it("PIN actual correcto: guarda el nuevo hash", async () => {
      const res = await llamar({ pin: "482915", pinActual: "135790" });
      expect(res.status).toBe(200);
      expect(m.actualizar).toHaveBeenCalledTimes(1);
      const datos = m.actualizar.mock.calls[0][1] as Record<string, unknown>;
      expect(datos.pinFirmaHash).not.toBe("abc");
    });
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
