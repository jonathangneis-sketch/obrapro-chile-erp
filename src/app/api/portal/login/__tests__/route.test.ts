/**
 * POST /api/portal/login — límite de intentos propio y verificación de
 * credenciales en el servidor.
 *
 * Aquí se fijan las propiedades que justifican que esta ruta exista:
 *   1. El límite por IP corta el barrido de muchas cuentas desde un origen.
 *   2. El límite por CUENTA corta la fuerza bruta contra un RUT conocido,
 *      incluso si el atacante rota IP.
 *   3. El identificador se cuenta por su forma canónica: cambiar puntos o
 *      mayúsculas NO evade el límite por cuenta.
 *   4. Nunca se revela si la cuenta existe (mensaje único).
 *   5. Con credenciales correctas se emite un custom token; sin credenciales,
 *      no se emite nada.
 *   6. Si el límite se alcanza, no se llega ni a consultar Firebase.
 *   7. El RUT se valida (dígito verificador) antes de gastar un intento.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkRateLimit, createCustomToken, buscarTrabajadorPorRut, estado } =
  vi.hoisted(() => ({
    checkRateLimit: vi.fn(),
    createCustomToken: vi.fn(),
    buscarTrabajadorPorRut: vi.fn(),
    estado: { fetch: vi.fn() },
  }));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ createCustomToken }),
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { buscarTrabajadorPorRut },
}));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

/** Respuesta de Identity Toolkit con credenciales correctas. */
function credencialesOk(localId = "u1") {
  return {
    ok: true,
    json: async () => ({ localId }),
  } as unknown as Response;
}

/** Respuesta de Identity Toolkit con credenciales malas. */
function credencialesMalas(mensaje = "INVALID_LOGIN_CREDENTIALS") {
  return {
    ok: false,
    json: async () => ({ error: { message: mensaje } }),
  } as unknown as Response;
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ allowed: true });
  createCustomToken.mockResolvedValue("custom-token-123");
  buscarTrabajadorPorRut.mockResolvedValue(null);
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "api-key-publica";
  vi.stubGlobal("fetch", estado.fetch);
  estado.fetch.mockResolvedValue(credencialesOk());
});

describe("POST /api/portal/login", () => {
  it("emite un custom token cuando las credenciales son correctas", async () => {
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(200);
    const data = await r.json();
    expect(data.customToken).toBe("custom-token-123");
    // La verificación fue contra la cuenta sintética del RUT normalizado.
    const cuerpo = JSON.parse(estado.fetch.mock.calls[0][1].body);
    expect(cuerpo.email).toBe("123456785@portal.obrapro.cl");
    expect(data).not.toHaveProperty("password");
  });

  it("verifica contra el correo real de la ficha si la cuenta se creó por correo", async () => {
    // Un trabajador invitado por correo entra igual con su RUT: se resuelve su
    // ficha y se usa el `portalEmail` real como cuenta de Firebase Auth.
    buscarTrabajadorPorRut.mockResolvedValue({
      portalUid: "u-real",
      portalEmail: "ana@personal.cl",
    });
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(200);
    const cuerpo = JSON.parse(estado.fetch.mock.calls[0][1].body);
    expect(cuerpo.email).toBe("ana@personal.cl");
    // El límite por cuenta sigue contando sobre la forma canónica del RUT.
    const claves = checkRateLimit.mock.calls.map((c) => c[0] as string);
    expect(claves).toContain("portal-login-cuenta:123456785@portal.obrapro.cl");
  });

  it("cae al correo sintético si la ficha no tiene cuenta de portal", async () => {
    buscarTrabajadorPorRut.mockResolvedValue({
      portalUid: undefined,
      portalEmail: "ana@personal.cl",
    });
    await post({ rut: "12.345.678-5", password: "clave" });
    const cuerpo = JSON.parse(estado.fetch.mock.calls[0][1].body);
    expect(cuerpo.email).toBe("123456785@portal.obrapro.cl");
  });

  it("responde error genérico cuando la contraseña es incorrecta", async () => {
    estado.fetch.mockResolvedValue(credencialesMalas());
    const r = await post({ rut: "12.345.678-5", password: "mala" });
    expect(r.status).toBe(401);
    const data = await r.json();
    expect(data.customToken).toBeUndefined();
    expect(data.error).toMatch(/RUT o contraseña incorrectos/);
  });

  it("NO distingue cuenta inexistente de contraseña incorrecta", async () => {
    estado.fetch.mockResolvedValue(credencialesMalas("EMAIL_NOT_FOUND"));
    const rInexistente = await post({
      rut: "12.345.678-5",
      password: "x",
    });
    estado.fetch.mockResolvedValue(credencialesMalas("INVALID_PASSWORD"));
    const rMalaClave = await post({
      rut: "12.345.678-5",
      password: "x",
    });
    const a = await rInexistente.json();
    const b = await rMalaClave.json();
    expect(a.error).toBe(b.error);
  });

  it("aplica DOS límites: por IP y por cuenta normalizada", async () => {
    await post({ rut: "12.345.678-5", password: "clave" });
    const claves = checkRateLimit.mock.calls.map((c) => c[0] as string);
    expect(claves).toContain("portal-login-ip:1.2.3.4");
    expect(claves).toContain("portal-login-cuenta:123456785@portal.obrapro.cl");
  });

  it("cuenta el límite sobre la forma canónica: los puntos no lo evaden", async () => {
    await post({ rut: "12345678-5", password: "a" });
    await post({ rut: "12.345.678-5", password: "a" });
    await post({ rut: "123456785", password: "a" });
    const clavesCuenta = checkRateLimit.mock.calls
      .map((c) => c[0] as string)
      .filter((k) => k.startsWith("portal-login-cuenta:"));
    // Las tres formas cuentan contra la MISMA cubeta.
    expect(new Set(clavesCuenta).size).toBe(1);
  });

  it("si se supera el límite, responde 429 y no consulta Firebase", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(429);
    expect(estado.fetch).not.toHaveBeenCalled();
    expect(createCustomToken).not.toHaveBeenCalled();
  });

  it("rechaza un RUT inválido sin gastar intentos ni consultar Firebase", async () => {
    const r = await post({ rut: "12.345.678-0", password: "clave" });
    expect(r.status).toBe(400);
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(estado.fetch).not.toHaveBeenCalled();
  });

  it("rechaza un identificador que no es RUT (antes se aceptaba el correo)", async () => {
    const r = await post({ rut: "ana@personal.cl", password: "clave" });
    expect(r.status).toBe(400);
    expect(estado.fetch).not.toHaveBeenCalled();
  });

  it("exige la contraseña", async () => {
    const r = await post({ rut: "12.345.678-5" });
    expect(r.status).toBe(400);
    expect(estado.fetch).not.toHaveBeenCalled();
  });

  it("nunca devuelve la contraseña ni el identificador en la respuesta", async () => {
    const r = await post({
      rut: "12.345.678-5",
      password: "secreta",
    });
    const texto = JSON.stringify(await r.json());
    expect(texto).not.toContain("secreta");
    expect(texto).not.toContain("123456785");
  });
});
