/**
 * POST /api/leads (ruta PÚBLICA, sin sesión) — pruebas de contrato y de abuso
 * que COMPLEMENTAN a `src/__tests__/leads.test.ts` (que ya fija el esquema, el
 * honeypot, el 429, el 413 y el 500 genérico).
 *
 * Aquí: cuerpos que no son objeto o con tipos equivocados (400, nunca 500),
 * campos desconocidos que NO llegan al repositorio (nada de organizationId,
 * estado ni __proto__), que la respuesta no revele si el correo ya existía
 * (anti-enumeración), orden de las defensas (el rate limit corta antes de leer
 * el cuerpo) y que los logs de error no incluyan datos personales del lead.
 *
 * Todo con datos inventados: Firestore y Redis simulados, sin red.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const registrar = vi.fn();
const checkRateLimit = vi.fn();
vi.mock("@/lib/repositories/LeadsRepository", () => ({
  LeadsRepository: { registrar: (...a: unknown[]) => registrar(...a) },
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: (...a: unknown[]) => checkRateLimit(...a),
  getClientIp: () => "203.0.113.9",
}));

import { POST } from "../route";

const valido = { email: "persona.demo@empresa-demo.test", empresa: "Constructora Demo SpA" };

const enviar = (raw: string, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: raw,
    }),
  );
const enviarJson = (body: unknown, headers: Record<string, string> = {}) => enviar(JSON.stringify(body), headers);

beforeEach(() => {
  registrar.mockReset().mockResolvedValue({ id: "lead-1", repetido: false });
  checkRateLimit.mockReset().mockResolvedValue({ allowed: true, remaining: 4, resetInMs: 0 });
});

describe("cuerpos inválidos → 400 (nunca 500) y no se guarda nada", () => {
  it.each([
    ["vacío", ""],
    ["no JSON", "{roto"],
    ["JSON truncado", '{"email": "a@b.cl"'],
    ["JSON null", "null"],
    ["arreglo", "[]"],
    ["número", "7"],
    ["texto JSON", '"hola"'],
    ["booleano", "true"],
  ])("cuerpo %s", async (_n, raw) => {
    const res = await enviar(raw);
    expect(res.status).toBe(400);
    expect(registrar).not.toHaveBeenCalled();
  });

  it.each([
    ["email numérico", { ...valido, email: 123 }],
    ["email como arreglo", { ...valido, email: [valido.email] }],
    ["email como objeto (inyección tipo NoSQL)", { ...valido, email: { $ne: "" } }],
    ["empresa numérica", { ...valido, empresa: 99 }],
    ["empresa como objeto", { ...valido, empresa: { nombre: "x" } }],
    ["nombre numérico", { ...valido, nombre: 5 }],
    ["mensaje como arreglo", { ...valido, mensaje: ["a", "b"] }],
    ["origen numérico", { ...valido, origen: 1 }],
    ["origen fuera de la lista", { ...valido, origen: "https://sitio-malo.test" }],
  ])("%s", async (_n, body) => {
    const res = await enviarJson(body);
    expect(res.status).toBe(400);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("la respuesta 400 indica los campos con error y no expone detalles internos", async () => {
    const res = await enviarJson({ email: 123, empresa: "x" });
    const cuerpo = await res.json();
    expect(cuerpo.campos).toHaveProperty("email");
    expect(cuerpo.campos).toHaveProperty("empresa");
    expect(JSON.stringify(cuerpo)).not.toMatch(/ZodError|at .*\.(ts|js):\d+|stack/i);
  });
});

describe("solo llega al repositorio lo que define el esquema", () => {
  it("descarta campos desconocidos (organizationId, estado, rol, __proto__)", async () => {
    const raw = `{"email":"${valido.email}","empresa":"${valido.empresa}","organizationId":"orgB","estado":"cliente","rol":"ADMIN","solicitudes":999,"__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}`;
    const res = await enviar(raw);
    expect(res.status).toBe(200);
    expect(registrar).toHaveBeenCalledTimes(1);
    const lead = registrar.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(lead).sort()).toEqual(expect.arrayContaining(["email", "empresa", "origen"]));
    for (const prohibido of ["organizationId", "estado", "rol", "solicitudes", "admin"]) {
      expect(lead).not.toHaveProperty(prohibido);
    }
    expect(({} as Record<string, unknown>).admin).toBeUndefined(); // sin contaminación de prototipos
  });

  it("normaliza el correo (minúsculas y sin espacios) antes de guardarlo", async () => {
    await enviarJson({ ...valido, email: "  Persona.Demo@Empresa-Demo.TEST " });
    expect(registrar.mock.calls[0][0]).toMatchObject({ email: "persona.demo@empresa-demo.test" });
  });

  it("no exige ni usa credenciales: ni cookies ni Authorization cambian el resultado", async () => {
    const res = await enviarJson(valido, { Authorization: "Bearer cualquiera", Cookie: "session=falsa" });
    expect(res.status).toBe(200);
    expect(registrar.mock.calls[0][0]).not.toHaveProperty("uid");
  });
});

describe("la respuesta no filtra información", () => {
  it("un correo nuevo y uno ya registrado reciben exactamente la misma respuesta (sin enumeración)", async () => {
    registrar.mockResolvedValueOnce({ id: "lead-1", repetido: false });
    const nuevo = await enviarJson(valido);
    registrar.mockResolvedValueOnce({ id: "lead-1", repetido: true });
    const repetido = await enviarJson(valido);
    expect(repetido.status).toBe(nuevo.status);
    expect(await repetido.text()).toBe(await nuevo.text());
  });

  it("el éxito solo devuelve { ok: true } (ni id del lead ni datos guardados)", async () => {
    const res = await enviarJson(valido);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("el honeypot responde igual que un envío real", async () => {
    const real = await enviarJson(valido);
    const bot = await enviarJson({ ...valido, website: "http://spam.test" });
    expect(bot.status).toBe(real.status);
    expect(await bot.text()).toBe(await real.text());
    expect(registrar).toHaveBeenCalledTimes(1); // solo el real
  });

  it("el error 500 no incluye el mensaje interno y el log no registra el correo ni el mensaje del lead", async () => {
    registrar.mockRejectedValue(new Error("FIRESTORE_SECRETO credencial=zzz"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await enviarJson({ ...valido, mensaje: "Mensaje privado de la persona demo" });
    const texto = await res.text();
    expect(res.status).toBe(500);
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
    const registrado = JSON.stringify(log.mock.calls.map((c) => c.map((x) => (x instanceof Error ? x.message : x))));
    expect(registrado).not.toContain(valido.email);
    expect(registrado).not.toContain("Mensaje privado");
    log.mockRestore();
  });
});

describe("orden de las defensas", () => {
  it("el rate limit se evalúa antes de leer el cuerpo: con 429 ni siquiera se intenta parsear", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 45_000 });
    const req = new Request("http://localhost/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(valido) });
    const texto = vi.spyOn(req, "text");
    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("45");
    expect(texto).not.toHaveBeenCalled();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("Retry-After nunca es menor que 1 segundo", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 0 });
    const res = await enviarJson(valido);
    expect(res.headers.get("Retry-After")).toBe("1");
  });

  it("el spam (honeypot) también consume el límite por IP", async () => {
    await enviarJson({ ...valido, website: "http://spam.test" });
    expect(checkRateLimit).toHaveBeenCalledTimes(1);
    expect(checkRateLimit.mock.calls[0][0]).toBe("leads:203.0.113.9");
  });

  it("un Content-Length declarado enorme se rechaza (413) sin leer ni guardar nada", async () => {
    const res = await enviarJson(valido, { "content-length": "9000" });
    expect(res.status).toBe(413);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("un cuerpo grande sin Content-Length también se rechaza (413)", async () => {
    const res = await enviar(JSON.stringify({ ...valido, mensaje: "x".repeat(9000) }));
    expect(res.status).toBe(413);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("un Content-Length no numérico no rompe la ruta (se ignora y el cuerpo se valida igual)", async () => {
    const res = await enviarJson(valido, { "content-length": "abc" });
    expect([200, 400]).toContain(res.status);
  });
});

describe("la ruta solo acepta POST", () => {
  it("no exporta GET, PUT, PATCH ni DELETE (no se puede leer ni borrar leads por aquí)", async () => {
    const modulo = await import("../route");
    for (const metodo of ["GET", "PUT", "PATCH", "DELETE"]) {
      expect(modulo).not.toHaveProperty(metodo);
    }
  });
});
