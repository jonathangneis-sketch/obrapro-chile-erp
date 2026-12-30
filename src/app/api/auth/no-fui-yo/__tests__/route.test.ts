/**
 * POST /api/auth/no-fui-yo — confirmar «No fui yo» desde el correo «¿Fuiste tú?».
 *
 * La ruta no pide sesión: la llave es el enlace firmado. Estas pruebas fijan:
 *  - límite de tasa, cuerpo y acción inválidos, token malo o vencido;
 *  - que el aviso exista y sea del mismo usuario del token;
 *  - «proteger»: cierra sesiones, deja inválida la contraseña con una aleatoria,
 *    manda el correo para elegir otra (o deja que lo mande Firebase) y avisa al
 *    administrador, UNA sola vez por aviso;
 *  - «avisar»: solo avisa al administrador, una sola vez;
 *  - que ningún error interno llegue al navegador.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { AvisoInicioSesion } from "@/lib/repositories/SeguridadCuentaRepository";

const m = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  verificarTokenSeguridad: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  generatePasswordResetLink: vi.fn(),
  obtenerAviso: vi.fn(),
  reservarProteccion: vi.fn(),
  confirmarProteccion: vi.fn(),
  liberarProteccion: vi.fn(),
  marcarAdminAvisado: vi.fn(),
  enviarPorResend: vi.fn(),
  puedeEntregarATodos: vi.fn(),
  avisarAdministradores: vi.fn(),
  registrarAuditoria: vi.fn(),
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    revokeRefreshTokens: m.revokeRefreshTokens,
    getUser: m.getUser,
    updateUser: m.updateUser,
    generatePasswordResetLink: m.generatePasswordResetLink,
  }),
}));
vi.mock("@/lib/auth/enlaceSeguridad", () => ({
  verificarTokenSeguridad: m.verificarTokenSeguridad,
}));
vi.mock("@/lib/repositories/SeguridadCuentaRepository", () => ({
  seguridadCuentaRepository: {
    obtenerAviso: m.obtenerAviso,
    reservarProteccion: m.reservarProteccion,
    confirmarProteccion: m.confirmarProteccion,
    liberarProteccion: m.liberarProteccion,
    marcarAdminAvisado: m.marcarAdminAvisado,
  },
}));
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend: m.enviarPorResend,
  puedeEntregarATodos: m.puedeEntregarATodos,
  remitente: (preferida?: string) => preferida ?? "OBRA PRO <seguridad@obrapro.cl>",
}));
vi.mock("@/lib/services/avisoAccesoNoReconocido", () => ({
  avisarAdministradoresAccesoNoReconocido: m.avisarAdministradores,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: m.registrarAuditoria,
}));
vi.mock("@/lib/utils/appOrigin", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/utils/appOrigin")>();
  return { ...real, origenPublicoApp: () => "https://obrapro.cl" };
});

import { POST } from "../route";

const ERROR_INTERNO = "PERMISSION_DENIED: credencial interna xyz-123";

const AVISO: AvisoInicioSesion = {
  uid: "uid-ana",
  email: "ana@constructora.cl",
  organizationId: "org-1",
  dispositivo: "Computador Windows · Chrome",
  ubicacion: "Santiago, Chile",
  creadoEl: "2026-12-01T12:00:00.000Z",
  estado: "enviado",
};

function postCrudo(cuerpo: string) {
  return POST(
    new NextRequest("http://localhost/api/auth/no-fui-yo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: cuerpo,
    }),
  );
}
const post = (body: unknown) => postCrudo(JSON.stringify(body));

function usuario(proveedores: string[], email: string | undefined = "ana@constructora.cl") {
  return { uid: "uid-ana", email, providerData: proveedores.map((providerId) => ({ providerId })) };
}

/** Contraseñas con que se llamó a updateUser. */
function contrasenasPuestas(): string[] {
  return m.updateUser.mock.calls.map((c) => (c[1] as { password: string }).password);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 0 });
  m.verificarTokenSeguridad.mockReturnValue({
    ok: true,
    datos: { uid: "uid-ana", avisoId: "aviso-1" },
    venceEn: new Date("2026-12-04T12:00:00Z"),
  });
  m.obtenerAviso.mockResolvedValue({ ...AVISO });
  m.reservarProteccion.mockResolvedValue("reservado");
  m.confirmarProteccion.mockResolvedValue(undefined);
  m.liberarProteccion.mockResolvedValue(undefined);
  m.marcarAdminAvisado.mockResolvedValue(true);
  m.revokeRefreshTokens.mockResolvedValue(undefined);
  m.getUser.mockResolvedValue(usuario(["password"]));
  m.updateUser.mockResolvedValue({});
  m.generatePasswordResetLink.mockResolvedValue("https://obrapro.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=abc");
  m.puedeEntregarATodos.mockReturnValue(true);
  m.enviarPorResend.mockResolvedValue({ ok: true, messageId: "msg-1", intentos: 1 });
  m.avisarAdministradores.mockResolvedValue(true);
  m.registrarAuditoria.mockResolvedValue(undefined);
});

describe("POST /api/auth/no-fui-yo — entrada", () => {
  it("responde 429 cuando se pasa el límite por IP, sin verificar el token", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 1_000 });
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(429);
    expect(m.checkRateLimit).toHaveBeenCalledWith("no-fui-yo:1.2.3.4", expect.anything());
    expect(m.verificarTokenSeguridad).not.toHaveBeenCalled();
  });

  it("un cuerpo que no es JSON responde 400", async () => {
    const res = await postCrudo("{no es json");
    expect(res.status).toBe(400);
    expect(m.verificarTokenSeguridad).not.toHaveBeenCalled();
  });

  it.each([
    ["sin acción", { token: "t" }],
    ["acción desconocida", { token: "t", accion: "borrar" }],
    ["acción no textual", { token: "t", accion: 1 }],
  ])("%s responde 400", async (_n, cuerpo) => {
    const res = await post(cuerpo);
    expect(res.status).toBe(400);
    expect(m.verificarTokenSeguridad).not.toHaveBeenCalled();
  });

  it.each(["firma", "formato", "sin_secreto"] as const)("token con motivo «%s» responde 400", async (motivo) => {
    m.verificarTokenSeguridad.mockReturnValue({ ok: false, motivo });
    const res = await post({ token: "malo", accion: "proteger" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/ya no es válido/);
    expect(m.obtenerAviso).not.toHaveBeenCalled();
  });

  it("token vencido responde 410", async () => {
    m.verificarTokenSeguridad.mockReturnValue({ ok: false, motivo: "vencido" });
    const res = await post({ token: "viejo", accion: "proteger" });
    expect(res.status).toBe(410);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("aviso inexistente responde 404", async () => {
    m.obtenerAviso.mockResolvedValue(null);
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(404);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("aviso de otro usuario responde 404 y no toca ninguna cuenta", async () => {
    m.obtenerAviso.mockResolvedValue({ ...AVISO, uid: "uid-otra-persona" });
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(404);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
    expect(m.updateUser).not.toHaveBeenCalled();
  });

  it("si no se puede leer el aviso responde 503 sin el detalle interno", async () => {
    m.obtenerAviso.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("xyz-123");
  });
});

describe("POST /api/auth/no-fui-yo — proteger", () => {
  it("cuenta con contraseña: cierra sesiones, pone una contraseña aleatoria, manda el correo y avisa", async () => {
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      accion: "proteger",
      restablecer: "enviado",
      conGoogle: false,
      adminAvisado: true,
    });

    expect(m.revokeRefreshTokens).toHaveBeenCalledWith("uid-ana");
    expect(m.updateUser).toHaveBeenCalledTimes(1);
    expect(m.updateUser.mock.calls[0][0]).toBe("uid-ana");
    const [clave] = contrasenasPuestas();
    expect(typeof clave).toBe("string");
    expect(clave.length).toBeGreaterThanOrEqual(24);

    // Reserva ANTES de tocar la cuenta y confirma después.
    expect(m.reservarProteccion.mock.invocationCallOrder[0]).toBeLessThan(m.revokeRefreshTokens.mock.invocationCallOrder[0]);
    expect(m.confirmarProteccion).toHaveBeenCalledWith("aviso-1", expect.any(String));
    expect(m.generatePasswordResetLink).toHaveBeenCalledWith("ana@constructora.cl");
    expect(m.enviarPorResend).toHaveBeenCalledTimes(1);
    const [mensaje, contexto] = m.enviarPorResend.mock.calls[0];
    expect(mensaje).toMatchObject({ to: "ana@constructora.cl" });
    expect(String(mensaje.html)).toContain("oobCode=abc");
    expect(contexto).toMatchObject({
      evento: "restablecer_contrasena_proteccion",
      destinatarioTipo: "usuario",
      organizationId: "org-1",
      claveIdempotencia: "no-fui-yo/aviso-1",
    });

    expect(m.avisarAdministradores).toHaveBeenCalledWith({
      avisoId: "aviso-1",
      aviso: expect.objectContaining({ uid: "uid-ana" }),
      protegida: true,
    });
    expect(m.registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        entidadId: "uid-ana",
        accion: "sesiones_revocadas",
        ipCliente: "1.2.3.4",
      }),
    );
  });

  it("la contraseña aleatoria no se repite entre dos protecciones", async () => {
    await post({ token: "t", accion: "proteger" });
    await post({ token: "t", accion: "proteger" });
    const [a, b] = contrasenasPuestas();
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(a).not.toBe(b);
  });

  it("revoca las sesiones ANTES de cambiar la contraseña", async () => {
    await post({ token: "t", accion: "proteger" });
    expect(m.revokeRefreshTokens.mock.invocationCallOrder[0]).toBeLessThan(
      m.updateUser.mock.invocationCallOrder[0],
    );
  });

  it("si nuestro correo no llega a todos, deja que lo mande Firebase y devuelve el correo", async () => {
    m.puedeEntregarATodos.mockReturnValue(false);
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      accion: "proteger",
      restablecer: "firebase",
      conGoogle: false,
      adminAvisado: true,
      email: "ana@constructora.cl",
    });
    expect(m.enviarPorResend).not.toHaveBeenCalled();
    expect(m.generatePasswordResetLink).not.toHaveBeenCalled();
  });

  it("si el transporte falla, responde restablecer «firebase»", async () => {
    m.enviarPorResend.mockResolvedValue({ ok: false, motivo: "rechazado", error: "x", intentos: 1, permanente: true });
    const res = await post({ token: "t", accion: "proteger" });
    const cuerpo = await res.json();
    expect(cuerpo.restablecer).toBe("firebase");
    expect(cuerpo.email).toBe("ana@constructora.cl");
  });

  it("si generar el enlace lanza, igual responde 200 con «firebase» y sin el error interno", async () => {
    m.generatePasswordResetLink.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    const texto = JSON.stringify(await res.json());
    expect(texto).toContain('"restablecer":"firebase"');
    expect(texto).not.toContain("xyz-123");
  });

  it("cuenta solo con Google: cierra sesiones pero no toca contraseña", async () => {
    m.getUser.mockResolvedValue(usuario(["google.com"]));
    const res = await post({ token: "t", accion: "proteger" });
    expect(await res.json()).toEqual({ ok: true, accion: "proteger", restablecer: "no_aplica", conGoogle: true, adminAvisado: true });
    expect(m.revokeRefreshTokens).toHaveBeenCalledWith("uid-ana");
    expect(m.updateUser).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
    expect(m.avisarAdministradores).toHaveBeenCalledWith(expect.objectContaining({ protegida: true }));
  });

  it("cuenta con Google y contraseña: cambia la contraseña e informa conGoogle", async () => {
    m.getUser.mockResolvedValue(usuario(["google.com", "password"]));
    const cuerpo = await (await post({ token: "t", accion: "proteger" })).json();
    expect(cuerpo).toMatchObject({ restablecer: "enviado", conGoogle: true });
    expect(m.updateUser).toHaveBeenCalledTimes(1);
  });

  it("aviso ya protegido: responde yaProtegida sin volver a revocar ni mandar nada", async () => {
    m.reservarProteccion.mockResolvedValue("ya_protegido");
    const res = await post({ token: "t", accion: "proteger" });
    expect(await res.json()).toEqual({ ok: true, accion: "proteger", yaProtegida: true });
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
    expect(m.updateUser).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
    expect(m.avisarAdministradores).not.toHaveBeenCalled();
  });

  it("clic concurrente (otra petición ya está protegiendo): enCurso, sin tocar la cuenta ni mandar nada", async () => {
    m.reservarProteccion.mockResolvedValue("en_curso");
    const res = await post({ token: "t", accion: "proteger" });
    expect(await res.json()).toEqual({ ok: true, accion: "proteger", enCurso: true });
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
    expect(m.updateUser).not.toHaveBeenCalled();
    expect(m.generatePasswordResetLink).not.toHaveBeenCalled();
    expect(m.enviarPorResend).not.toHaveBeenCalled();
    expect(m.avisarAdministradores).not.toHaveBeenCalled();
  });

  it("si revocar falla, responde 503 con un mensaje genérico en español", async () => {
    m.revokeRefreshTokens.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(503);
    const cuerpo = await res.json();
    expect(cuerpo.error).toMatch(/No pudimos proteger tu cuenta/);
    expect(JSON.stringify(cuerpo)).not.toContain("PERMISSION_DENIED");
    expect(JSON.stringify(cuerpo)).not.toContain("xyz-123");
    // Libera la reserva para que la persona pueda reintentar.
    expect(m.liberarProteccion).toHaveBeenCalledWith("aviso-1");
    expect(m.confirmarProteccion).not.toHaveBeenCalled();
  });

  it("si no se puede reservar el aviso, responde 503 y no toca la cuenta", async () => {
    m.reservarProteccion.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("xyz-123");
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("rechaza un cuerpo que no se declara JSON y un Origin de otro sitio", async () => {
    const sinJson = await POST(
      new NextRequest("http://localhost/api/auth/no-fui-yo", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ token: "t", accion: "proteger" }),
      }),
    );
    expect(sinJson.status).toBe(415);
    const otroSitio = await POST(
      new NextRequest("http://localhost/api/auth/no-fui-yo", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://malicioso.example", host: "localhost" },
        body: JSON.stringify({ token: "t", accion: "proteger" }),
      }),
    );
    expect(otroSitio.status).toBe(403);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("si cambiar la contraseña falla, responde 503 sin el detalle interno", async () => {
    m.updateUser.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("xyz-123");
  });

  it("sin organización no registra auditoría", async () => {
    m.obtenerAviso.mockResolvedValue({ ...AVISO, organizationId: null });
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    expect(m.registrarAuditoria).not.toHaveBeenCalled();
  });

  it("una falla al avisar al administrador o al auditar no cambia la respuesta", async () => {
    m.avisarAdministradores.mockRejectedValue(new Error(ERROR_INTERNO));
    m.registrarAuditoria.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    expect((await res.json()).restablecer).toBe("enviado");
  });

  it("si no se puede confirmar el aviso, sigue con el correo de contraseña (la cuenta ya quedó protegida)", async () => {
    m.confirmarProteccion.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "proteger" });
    expect(res.status).toBe(200);
    expect((await res.json()).restablecer).toBe("enviado");
  });
});

describe("POST /api/auth/no-fui-yo — avisar", () => {
  it("marca el aviso y avisa al administrador sin tocar la cuenta", async () => {
    const res = await post({ token: "t", accion: "avisar" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, accion: "avisar", avisado: true });
    expect(m.marcarAdminAvisado).toHaveBeenCalledWith("aviso-1", expect.any(String));
    expect(m.avisarAdministradores).toHaveBeenCalledWith({
      avisoId: "aviso-1",
      aviso: expect.objectContaining({ uid: "uid-ana" }),
      protegida: false,
    });
    expect(m.marcarAdminAvisado.mock.invocationCallOrder[0]).toBeLessThan(
      m.avisarAdministradores.mock.invocationCallOrder[0],
    );
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
    expect(m.updateUser).not.toHaveBeenCalled();
  });

  it("la segunda vez responde yaAvisado sin repetir el aviso", async () => {
    await post({ token: "t", accion: "avisar" });
    m.marcarAdminAvisado.mockResolvedValue(false);
    const res = await post({ token: "t", accion: "avisar" });
    expect(await res.json()).toEqual({ ok: true, accion: "avisar", yaAvisado: true });
    expect(m.avisarAdministradores).toHaveBeenCalledTimes(1);
  });

  it("si avisar falla, responde 503 sin el detalle interno", async () => {
    m.marcarAdminAvisado.mockRejectedValue(new Error(ERROR_INTERNO));
    const res = await post({ token: "t", accion: "avisar" });
    expect(res.status).toBe(503);
    const texto = JSON.stringify(await res.json());
    expect(texto).toMatch(/No pudimos avisar al administrador/);
    expect(texto).not.toContain("xyz-123");
  });

  it("funciona aunque el aviso ya esté protegido", async () => {
    m.obtenerAviso.mockResolvedValue({ ...AVISO, estado: "protegido" });
    const res = await post({ token: "t", accion: "avisar" });
    expect((await res.json()).avisado).toBe(true);
  });
});
