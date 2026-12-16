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

const {
  checkRateLimit,
  createCustomToken,
  buscarTrabajadorPorRut,
  leerBloqueo,
  anotarFallo,
  limpiarBloqueo,
  registrarAcceso,
  enviarAvisoBloqueoPortal,
  estado,
} = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  createCustomToken: vi.fn(),
  buscarTrabajadorPorRut: vi.fn(),
  leerBloqueo: vi.fn(),
  anotarFallo: vi.fn(),
  limpiarBloqueo: vi.fn(),
  registrarAcceso: vi.fn(),
  enviarAvisoBloqueoPortal: vi.fn(),
  estado: { fetch: vi.fn() },
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ createCustomToken }),
}));
// SEC-01: la ficha por RUT solo vale si la cuenta de Auth la reconoce; esa
// lógica se prueba en portalCuentaRutService.test.ts.
vi.mock("@/lib/services/portalCuentaRutService", () => ({
  resolverCuentaPortalPorRut: buscarTrabajadorPorRut,
}));

vi.mock("@/lib/repositories/PortalSeguridadRepository", () => ({
  portalSeguridadRepository: {
    leerBloqueo,
    anotarFallo,
    limpiarBloqueo,
    registrarAcceso,
  },
}));
vi.mock("@/lib/services/email/portalSeguridad", () => ({
  enviarAvisoBloqueoPortal,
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

/** Resultado de `resolverCuentaPortalPorRut` para una ficha ya validada. */
function cuentaDe(ficha: Record<string, unknown>) {
  return {
    estado: "ok",
    ficha,
    uid: (ficha.portalUid as string) ?? "u1",
    emailCuenta: (ficha.portalEmail as string) ?? "123456785@portal.obrapro.cl",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ allowed: true });
  createCustomToken.mockResolvedValue("custom-token-123");
  buscarTrabajadorPorRut.mockResolvedValue({ estado: "sin_cuenta" });
  leerBloqueo.mockResolvedValue({ fallos: [] });
  anotarFallo.mockResolvedValue({ estado: { fallos: [1] }, recienBloqueado: false });
  limpiarBloqueo.mockResolvedValue(undefined);
  registrarAcceso.mockResolvedValue(undefined);
  enviarAvisoBloqueoPortal.mockResolvedValue({ ok: true });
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
    buscarTrabajadorPorRut.mockResolvedValue(
      cuentaDe({ portalUid: "u-real", portalEmail: "ana@personal.cl" }),
    );
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(200);
    const cuerpo = JSON.parse(estado.fetch.mock.calls[0][1].body);
    expect(cuerpo.email).toBe("ana@personal.cl");
    // El límite por cuenta sigue contando sobre la forma canónica del RUT.
    const claves = checkRateLimit.mock.calls.map((c) => c[0] as string);
    expect(claves).toContain("portal-login-cuenta:123456785@portal.obrapro.cl");
  });

  it("cae al correo sintético si la ficha no tiene cuenta de portal", async () => {
    buscarTrabajadorPorRut.mockResolvedValue({ estado: "sin_cuenta" });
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

describe("POST /api/portal/login — bloqueo progresivo y registro de accesos", () => {
  const FICHA = {
    id: "t1",
    organizationId: "org1",
    nombres: "Ana",
    emailPersonal: "ana@correo.cl",
    portalUid: "u1",
    portalEmail: "123456785@portal.obrapro.cl",
  };

  it("una cuenta bloqueada responde 429 sin consultar Firebase", async () => {
    leerBloqueo.mockResolvedValue({ fallos: [], bloqueadoHasta: Date.now() + 10 * 60_000 });
    buscarTrabajadorPorRut.mockResolvedValue(cuentaDe(FICHA));
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(429);
    expect((await r.json()).error).toContain("bloqueamos");
    expect(estado.fetch).not.toHaveBeenCalled();
    expect(registrarAcceso).toHaveBeenCalledWith(
      expect.objectContaining({ resultado: "bloqueado", trabajadorId: "t1" }),
    );
  });

  it("un fallo de clave se cuenta y queda registrado, sin revelar el motivo", async () => {
    buscarTrabajadorPorRut.mockResolvedValue(cuentaDe(FICHA));
    estado.fetch.mockResolvedValue(credencialesMalas());
    const r = await post({ rut: "12.345.678-5", password: "mala" });
    expect(r.status).toBe(401);
    expect((await r.json()).error).toBe("RUT o contraseña incorrectos.");
    expect(anotarFallo).toHaveBeenCalledWith("12345678-5", expect.any(Number));
    expect(registrarAcceso).toHaveBeenCalledWith(
      expect.objectContaining({ resultado: "fallo", rutMascarado: "12.***.678-5" }),
    );
  });

  it("el fallo que cruza el umbral avisa al correo real de la ficha, una vez", async () => {
    buscarTrabajadorPorRut.mockResolvedValue(cuentaDe(FICHA));
    estado.fetch.mockResolvedValue(credencialesMalas());
    anotarFallo.mockResolvedValue({ estado: { fallos: [] }, recienBloqueado: true });
    await post({ rut: "12.345.678-5", password: "mala" });
    expect(enviarAvisoBloqueoPortal).toHaveBeenCalledTimes(1);
    expect(enviarAvisoBloqueoPortal).toHaveBeenCalledWith("ana@correo.cl", "Ana");
  });

  it("nunca avisa al correo sintético: sin correo real no se envía nada", async () => {
    buscarTrabajadorPorRut.mockResolvedValue(cuentaDe({
      ...FICHA,
      emailPersonal: undefined,
    }));
    estado.fetch.mockResolvedValue(credencialesMalas());
    anotarFallo.mockResolvedValue({ estado: { fallos: [] }, recienBloqueado: true });
    await post({ rut: "12.345.678-5", password: "mala" });
    expect(enviarAvisoBloqueoPortal).not.toHaveBeenCalled();
  });

  it("RUT ambiguo (más de una cuenta válida): no se elige ninguna, se cae a la sintética y no se registra acceso", async () => {
    buscarTrabajadorPorRut.mockResolvedValue({ estado: "ambiguo", cantidad: 2 });
    estado.fetch.mockResolvedValue(credencialesMalas());
    const r = await post({ rut: "12.345.678-5", password: "mala" });
    expect(r.status).toBe(401);
    const cuerpo = JSON.parse(estado.fetch.mock.calls[0][1].body);
    expect(cuerpo.email).toBe("123456785@portal.obrapro.cl");
    expect(registrarAcceso).not.toHaveBeenCalled();
    expect(enviarAvisoBloqueoPortal).not.toHaveBeenCalled();
  });

  it("un RUT inexistente igual se cuenta (no es un oráculo) y no registra acceso", async () => {
    estado.fetch.mockResolvedValue(credencialesMalas());
    const r = await post({ rut: "12.345.678-5", password: "mala" });
    expect(r.status).toBe(401);
    expect(anotarFallo).toHaveBeenCalled();
    expect(registrarAcceso).not.toHaveBeenCalled();
  });

  it("un ingreso correcto limpia el bloqueo y registra el acceso", async () => {
    buscarTrabajadorPorRut.mockResolvedValue(cuentaDe(FICHA));
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(200);
    expect(limpiarBloqueo).toHaveBeenCalledWith("12345678-5");
    expect(registrarAcceso).toHaveBeenCalledWith(expect.objectContaining({ resultado: "ok" }));
  });

  it("si Firestore falla al leer el bloqueo, el login no se cae", async () => {
    leerBloqueo.mockRejectedValue(new Error("firestore caído"));
    const r = await post({ rut: "12.345.678-5", password: "clave" });
    expect(r.status).toBe(200);
  });
});
