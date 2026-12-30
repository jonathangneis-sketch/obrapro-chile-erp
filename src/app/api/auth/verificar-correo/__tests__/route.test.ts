/**
 * POST /api/auth/verificar-correo — correo «Confirma tu correo» con el diseño
 * de OBRA PRO.
 *
 * Regresiones que fija esta prueba:
 *  1. Requiere el ID token de la propia cuenta; los del Portal del Trabajador no.
 *  2. Límite por cuenta (3 cada 15 minutos) además del límite por IP.
 *  3. El correo va SIEMPRE a la dirección de la cuenta, nunca a una que venga en
 *     la petición.
 *  4. Si nuestro correo no llegaría o falla, responde `usarFirebase: true` para
 *     que el navegador se lo pida a Firebase; nunca un error interno.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  verifyIdToken: vi.fn(),
  getUser: vi.fn(),
  generateEmailVerificationLink: vi.fn(),
  esTokenDePortal: vi.fn(),
  enviarPorResend: vi.fn(),
  puedeEntregarATodos: vi.fn(),
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: m.verifyIdToken,
    getUser: m.getUser,
    generateEmailVerificationLink: m.generateEmailVerificationLink,
  }),
}));
vi.mock("@/lib/auth/verifySession", () => ({
  esTokenDePortal: m.esTokenDePortal,
}));
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend: m.enviarPorResend,
  puedeEntregarATodos: m.puedeEntregarATodos,
  remitente: () => "OBRA PRO <no-reply@obrapro.cl>",
}));

import { POST } from "../route";

const ERROR_INTERNO = "auth/internal-error: detalle-secreto-789";

function post(opciones: { authorization?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opciones.authorization !== undefined) headers.authorization = opciones.authorization;
  return POST(
    new NextRequest("http://localhost/api/auth/verificar-correo", {
      method: "POST",
      headers,
      body: JSON.stringify(opciones.body ?? {}),
    }),
  );
}
const conToken = (body?: unknown) => post({ authorization: "Bearer token-valido", body });

/** Limitador con contadores reales por clave. */
const contadores = new Map<string, number>();

beforeEach(() => {
  vi.clearAllMocks();
  contadores.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.checkRateLimit.mockImplementation(async (clave: string, cfg: { maxRequests: number }) => {
    const n = (contadores.get(clave) ?? 0) + 1;
    contadores.set(clave, n);
    return { allowed: n <= cfg.maxRequests, remaining: Math.max(0, cfg.maxRequests - n), resetInMs: 1_000 };
  });
  m.verifyIdToken.mockResolvedValue({ uid: "uid-ana" });
  m.esTokenDePortal.mockReturnValue(false);
  m.getUser.mockResolvedValue({
    uid: "uid-ana",
    email: "ana@constructora.cl",
    emailVerified: false,
    displayName: "Ana María Pérez",
  });
  m.puedeEntregarATodos.mockReturnValue(true);
  m.generateEmailVerificationLink.mockResolvedValue("https://obrapro.firebaseapp.com/__/auth/action?mode=verifyEmail&oobCode=xyz");
  m.enviarPorResend.mockResolvedValue({ ok: true, messageId: "msg-1", intentos: 1 });
});

describe("POST /api/auth/verificar-correo — sesión", () => {
  it("sin cabecera Bearer responde 401", async () => {
    const res = await post();
    expect(res.status).toBe(401);
    expect(m.verifyIdToken).not.toHaveBeenCalled();
  });

  it("con otro esquema de autorización responde 401", async () => {
    const res = await post({ authorization: "Basic abc" });
    expect(res.status).toBe(401);
  });

  it("token inválido responde 401 sin el detalle interno", async () => {
    m.verifyIdToken.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await conToken();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-secreto");
    expect(m.getUser).not.toHaveBeenCalled();
  });

  it("token del Portal del Trabajador responde 403", async () => {
    m.esTokenDePortal.mockReturnValue(true);
    const res = await conToken();
    expect(res.status).toBe(403);
    expect(m.getUser).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
  });

  it("si se pasa el límite por IP responde 429 sin verificar el token", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 1_000 });
    const res = await conToken();
    expect(res.status).toBe(429);
    expect(m.verifyIdToken).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/verificar-correo — límite por cuenta", () => {
  it("la 4ª solicitud de la misma cuenta en 15 minutos responde 429 sin enviar", async () => {
    for (let i = 0; i < 3; i++) expect((await conToken()).status).toBe(200);
    expect(m.enviarPorResend).toHaveBeenCalledTimes(3);

    const res = await conToken();
    expect(res.status).toBe(429);
    expect(m.enviarPorResend).toHaveBeenCalledTimes(3);

    const cfg = m.checkRateLimit.mock.calls.find((c) => c[0] === "verificar-correo-uid:uid-ana")?.[1];
    expect(cfg).toEqual({ maxRequests: 3, windowMs: 15 * 60_000 });
  });

  it("el límite de una cuenta no afecta a otra", async () => {
    for (let i = 0; i < 4; i++) await conToken();
    m.verifyIdToken.mockResolvedValue({ uid: "uid-beto" });
    m.getUser.mockResolvedValue({ uid: "uid-beto", email: "beto@constructora.cl", emailVerified: false });
    expect((await conToken()).status).toBe(200);
  });
});

describe("POST /api/auth/verificar-correo — envío", () => {
  it("correo ya verificado: responde yaVerificado y no manda nada", async () => {
    m.getUser.mockResolvedValue({ uid: "uid-ana", email: "ana@constructora.cl", emailVerified: true });
    const res = await conToken();
    expect(await res.json()).toEqual({ ok: true, yaVerificado: true });
    expect(m.generateEmailVerificationLink).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
  });

  it("cuenta sin correo responde 400", async () => {
    m.getUser.mockResolvedValue({ uid: "uid-ana", emailVerified: false });
    const res = await conToken();
    expect(res.status).toBe(400);
    expect(m.enviarPorResend).not.toHaveBeenCalled();
  });

  it("si nuestro correo no llega a todos, responde usarFirebase sin generar enlace", async () => {
    m.puedeEntregarATodos.mockReturnValue(false);
    const res = await conToken();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, usarFirebase: true });
    expect(m.generateEmailVerificationLink).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
  });

  it("camino feliz: envía a la dirección de la cuenta, nunca a la que venga en la petición", async () => {
    const res = await conToken({ email: "atacante@malo.cl", to: "atacante@malo.cl" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    expect(m.generateEmailVerificationLink).toHaveBeenCalledWith("ana@constructora.cl");
    expect(m.enviarPorResend).toHaveBeenCalledTimes(1);
    const [mensaje, contexto] = m.enviarPorResend.mock.calls[0];
    expect(mensaje.to).toBe("ana@constructora.cl");
    expect(mensaje.subject).toBe("Confirma tu correo en OBRA PRO");
    expect(JSON.stringify(mensaje)).not.toContain("atacante@malo.cl");
    expect(String(mensaje.html)).toContain("oobCode=xyz");
    expect(String(mensaje.text)).toContain("Hola, Ana:");
    expect(contexto).toMatchObject({ evento: "verificar_correo", destinatarioTipo: "usuario" });
  });

  it("si el transporte responde ok:false, pide usar Firebase", async () => {
    m.enviarPorResend.mockResolvedValue({ ok: false, motivo: "rechazado", error: ERROR_INTERNO, intentos: 1, permanente: true });
    const res = await conToken();
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toEqual({ ok: true, usarFirebase: true });
    expect(JSON.stringify(cuerpo)).not.toContain("detalle-secreto");
  });

  it("si generar el enlace lanza, responde 200 con usarFirebase y sin el error interno", async () => {
    m.generateEmailVerificationLink.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await conToken();
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toEqual({ ok: true, usarFirebase: true });
    expect(JSON.stringify(cuerpo)).not.toContain("detalle-secreto");
    expect(m.enviarPorResend).not.toHaveBeenCalled();
  });

  it("si leer la cuenta lanza, responde usarFirebase sin el error interno", async () => {
    m.getUser.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await conToken();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, usarFirebase: true });
  });
});
