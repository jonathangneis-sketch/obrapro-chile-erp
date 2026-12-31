/**
 * Reporte del domingo — pruebas de seguridad y contrato que COMPLEMENTAN a
 * `rutas.test.ts` (que ya cubre 401/402/403/404, estados, idempotencia del cron
 * y el flujo completo con un correo doble).
 *
 * Aquí se usa el ADAPTADOR REAL de correo (`correoReporteSemanal`) con el
 * transporte (Resend) simulado, para verificar qué sale realmente por la
 * ruta de envío: un correo por destinatario, asunto esperado, sin copias
 * ocultas, y sin exponer el mensaje crudo del proveedor. Además:
 *   - cuerpos inválidos / con tipos equivocados → 400 (nunca 500);
 *   - organizationId del cuerpo → 400 (cuerpo estricto) y nunca se usa;
 *   - cron: el secreto solo vale por cabecera `Authorization: Bearer`;
 *     sin secreto no se toca nada (ni obras, ni correo, ni Firestore).
 *
 * Todo con datos inventados: ningún correo real, ni Firestore, ni red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit, enviarPorResend, holder } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  enviarPorResend: vi.fn(),
  holder: { deps: null as unknown, obras: null as unknown },
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth,
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({ assertAccesoProyecto }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit, getClientIp: () => "1.2.3.4" }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    throw new Error("sin Firestore en tests");
  },
}));
vi.mock("@/lib/repositories/asistentes/ReporteSemanalAdminRepository", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/repositories/asistentes/ReporteSemanalAdminRepository")>()),
  leerOrganizacion: async () => ({ razonSocial: "Constructora Demo SpA", rut: "76.123.456-7" }),
}));
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend,
  remitente: () => "ObraPro <reportes@obrapro.test>",
}));
vi.mock("@/lib/services/asistentes/reporteSemanalDeps", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/asistentes/reporteSemanalDeps")>()),
  dependenciasReporteProduccion: () => holder.deps,
  obrasCronProduccion: {
    listar: () => (holder.obras as { listar: () => Promise<unknown[]> }).listar(),
    iaPara: (o: unknown) => (holder.obras as { iaPara: (o: unknown) => unknown }).iaPara(o),
  },
}));

import { setClienteParaTests, setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import { aplicarConfig } from "@/lib/domain/asistentes/reporteSemanal";
import type { DependenciasReporte, PuertoObrasCron } from "@/lib/services/asistentes/reporteSemanalService";
import { correoReporteSemanal } from "@/lib/services/email/reporteSemanal";
import { crearReportesMemoria, fuentesDe } from "@/lib/services/asistentes/__tests__/reporteSemanalDobles";
import * as moduloCron from "@/app/api/cron/reporte-semanal/route";
import { GET as GET_CRON } from "@/app/api/cron/reporte-semanal/route";
import { GET as GET_CONFIG, PUT as PUT_CONFIG } from "../configuracion/route";
import { POST as POST_ENVIAR } from "../enviar/route";
import { GET as GET_PDF } from "../pdf/route";
import { PATCH, POST } from "../route";

const URL_BASE = "http://localhost/api/asistentes/reporte-semanal";
const H = { Authorization: "Bearer tok-demo" };
const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };
const AUTH_ADMIN = { ...AUTH_OK, rolAplicacion: "ADMIN" };

const jsonReq = (metodo: string, url: string, body: unknown) =>
  new Request(url, { method: metodo, headers: { ...H, "content-type": "application/json" }, body: JSON.stringify(body) });
const rawReq = (metodo: string, url: string, raw: string) =>
  new Request(url, { method: metodo, headers: { ...H, "content-type": "application/json" }, body: raw });

let mem: ReturnType<typeof crearReportesMemoria>;

function montarDeps() {
  mem = crearReportesMemoria();
  const deps: DependenciasReporte = {
    fuentes: { leer: async () => fuentesDe() },
    reportes: mem.repo,
    correo: correoReporteSemanal, // adaptador REAL; el transporte está simulado
    appOrigin: "https://app.test",
    nombreOrganizacion: async () => "Constructora Demo SpA",
    retryIA: { retries: 0, baseDelayMs: 1, maxDelayMs: 1 },
  };
  holder.deps = deps;
}

function repoCuotaLibre(): RepositorioUso {
  return {
    async consumir() {
      return { permitido: true, usado: 1 };
    },
    async devolver() {},
    async leer(_o, mes) {
      return { mes, consultas: 0, porAsistente: {} };
    },
  };
}

const habilitar = (destinatarios = ["jefe@obra.test", "gerente@obra.test"], automatico = false) =>
  mem.setConfig(
    aplicarConfig(null, { envioHabilitado: true, envioAutomatico: automatico, destinatarios }, "admin", "2026-10-01T00:00:00Z"),
  );

async function prepararReporteRevisado() {
  const g = await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1" }));
  expect(g.status).toBe(200);
  const p = await PATCH(jsonReq("PATCH", URL_BASE, { proyectoId: "p1", clave: "2026-W42", estado: "revisado" }));
  expect(p.status).toBe(200);
}
const enviar = (body: unknown = { proyectoId: "p1", clave: "2026-W42" }) => POST_ENVIAR(jsonReq("POST", `${URL_BASE}/enviar`, body));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-18T22:00:00Z")); // domingo 19:00 en Chile → semana 2026-W42
  montarDeps();
  setRepositorioUsoParaTests(repoCuotaLibre());
  setClienteParaTests({
    async generar() {
      throw new Error("el modelo no debe usarse: el reporte sale con la plantilla");
    },
  });
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 1000 });
  enviarPorResend.mockResolvedValue({ ok: true, messageId: "msg-demo" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  setRepositorioUsoParaTests(null);
  setClienteParaTests(null);
  vi.restoreAllMocks();
  delete process.env.CRON_SECRET;
});

describe("POST /enviar — qué sale realmente por el transporte de correo", () => {
  it("manda un correo por destinatario (nadie ve a los demás), con el asunto y remitente esperados", async () => {
    await prepararReporteRevisado();
    habilitar();
    const r = await enviar();
    expect(r.status).toBe(200);
    expect(enviarPorResend).toHaveBeenCalledTimes(2);
    const mensajes = enviarPorResend.mock.calls.map((c) => c[0]);
    expect(mensajes.map((m) => m.to)).toEqual(["jefe@obra.test", "gerente@obra.test"]);
    for (const m of mensajes) {
      expect(typeof m.to).toBe("string"); // jamás una lista compartida
      expect(m.from).toBe("ObraPro <reportes@obrapro.test>");
      expect(m.subject).toMatch(/^Reporte semanal — .+ — /);
      expect(m.bcc).toBeUndefined();
      expect(m.cc).toBeUndefined();
      expect(m.html).not.toContain("gerente@obra.test");
      expect(m.html).not.toContain("jefe@obra.test");
      // El enlace apunta a la app (requiere sesión), no a datos públicos.
      expect(m.text).toContain("https://app.test/");
    }
    expect(enviarPorResend.mock.calls[0][1]).toMatchObject({ evento: "reporte_semanal" });
  });

  it("los destinatarios salen de la configuración guardada, no del cuerpo (que se rechaza)", async () => {
    await prepararReporteRevisado();
    habilitar(["jefe@obra.test"]);
    const r = await enviar({ proyectoId: "p1", clave: "2026-W42", destinatarios: ["espia@ajeno.test"], bcc: ["espia@ajeno.test"] });
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
    const ok = await enviar();
    expect(ok.status).toBe(200);
    expect(enviarPorResend.mock.calls.map((c) => c[0].to)).toEqual(["jefe@obra.test"]);
  });

  it.each([
    ["sin sesión", () => verifyRequestAuth.mockResolvedValue({ error: new Response("{}", { status: 401 }) })],
    ["rol de solo lectura", () => verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" })],
    ["rol sin permiso sobre proyectos", () => verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" })],
    ["plan sin IA", () => getActivePlan.mockResolvedValue("free")],
    ["rate limit excedido", () => checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 9000 })],
    ["proyecto de otra organización", () => assertAccesoProyecto.mockRejectedValue(new Error("No autorizado: otra organización"))],
  ])("%s → rechazo y no sale ningún correo", async (_n, bloquear) => {
    await prepararReporteRevisado();
    habilitar();
    bloquear();
    const r = await enviar();
    expect([401, 402, 403, 404, 429]).toContain(r.status);
    expect(enviarPorResend).not.toHaveBeenCalled();
    expect(mem.docs.get("p1/2026-W42")!.estado).toBe("revisado");
  });
});

describe("POST /enviar — cuerpo inválido → 400 (nunca 500) y no sale correo", () => {
  beforeEach(async () => {
    await prepararReporteRevisado();
    habilitar();
  });

  it.each([
    ["vacío", ""],
    ["no JSON", "{roto"],
    ["JSON null", "null"],
    ["arreglo", "[]"],
    ["número", "7"],
    ["texto", '"hola"'],
  ])("cuerpo %s", async (_n, raw) => {
    const r = await POST_ENVIAR(rawReq("POST", `${URL_BASE}/enviar`, raw));
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it.each([
    ["proyectoId numérico", { proyectoId: 1, clave: "2026-W42" }],
    ["proyectoId vacío", { proyectoId: "", clave: "2026-W42" }],
    ["proyectoId demasiado largo", { proyectoId: "p".repeat(129), clave: "2026-W42" }],
    ["clave numérica", { proyectoId: "p1", clave: 202642 }],
    ["clave mal formada", { proyectoId: "p1", clave: "2026-42" }],
    ["clave con ruta", { proyectoId: "p1", clave: "../2026-W42" }],
    ["clave nula", { proyectoId: "p1", clave: null }],
    ["sin clave", { proyectoId: "p1" }],
    ["organizationId en el cuerpo", { proyectoId: "p1", clave: "2026-W42", organizationId: "orgB" }],
  ])("%s", async (_n, body) => {
    const r = await enviar(body);
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
    expect(mem.docs.get("p1/2026-W42")!.estado).toBe("revisado");
  });
});

describe("POST /enviar — fallas sin exponer detalles internos", () => {
  const SECRETO = "re_SECRETO_proveedor dominio-interno.test";

  beforeEach(async () => {
    await prepararReporteRevisado();
    habilitar();
  });

  it("el proveedor rechaza el envío → 502 con mensaje genérico, el reporte NO queda emitido", async () => {
    enviarPorResend.mockResolvedValue({ ok: false, motivo: "error", error: SECRETO });
    const r = await enviar();
    expect(r.status).toBe(502);
    const texto = await r.text();
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("dominio-interno");
    expect(mem.docs.get("p1/2026-W42")!.estado).toBe("revisado");
    expect(mem.docs.get("p1/2026-W42")!.envios[0]).toMatchObject({ ok: false, automatico: false, enviadoPor: "u1" });
  });

  it("el transporte lanza una excepción → 502 genérico, sin el mensaje de la excepción", async () => {
    enviarPorResend.mockRejectedValue(new Error(SECRETO));
    const r = await enviar();
    expect(r.status).toBe(502);
    const texto = await r.text();
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("dominio-interno");
    expect(mem.docs.get("p1/2026-W42")!.estado).toBe("revisado");
  });

  it("falla inesperada de la base de datos → 500 genérico", async () => {
    (holder.deps as DependenciasReporte).reportes = {
      ...mem.repo,
      leer: async () => {
        throw new Error("FIRESTORE_SECRETO credencial=zzz");
      },
    };
    const r = await enviar();
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});

describe("PUT /configuracion — cuerpo inválido y organización", () => {
  beforeEach(() => {
    verifyRequestAuth.mockResolvedValue(AUTH_ADMIN);
  });
  const put = (body: unknown) => PUT_CONFIG(jsonReq("PUT", `${URL_BASE}/configuracion`, body));

  it.each([
    ["vacío", ""],
    ["no JSON", "{roto"],
    ["JSON null", "null"],
    ["arreglo", "[]"],
    ["número", "7"],
  ])("cuerpo %s → 400 y no guarda", async (_n, raw) => {
    const r = await PUT_CONFIG(rawReq("PUT", `${URL_BASE}/configuracion`, raw));
    expect(r.status).toBe(400);
    expect(mem.docs.size).toBe(0);
  });

  it.each([
    ["envioHabilitado como texto", { envioHabilitado: "true" }],
    ["envioAutomatico numérico", { envioAutomatico: 1 }],
    ["destinatarios como texto", { destinatarios: "a@obra.test" }],
    ["destinatarios con números", { destinatarios: [1, 2] }],
    ["más de 20 destinatarios", { destinatarios: Array.from({ length: 21 }, (_, i) => `u${i}@obra.test`) }],
    ["organizationId en el cuerpo", { envioHabilitado: false, organizationId: "orgB" }],
    ["campo desconocido", { envioHabilitado: false, actualizadoPor: "otro" }],
  ])("%s → 400 y no cambia la configuración", async (_n, extra) => {
    const r = await put({ proyectoId: "p1", ...extra });
    expect(r.status).toBe(400);
    const lectura = await GET_CONFIG(new Request(`${URL_BASE}/configuracion?proyectoId=p1`, { headers: H }));
    const cfg = (await lectura.json()).config;
    expect(cfg.envioHabilitado).toBe(false);
    expect(cfg.destinatarios).toEqual([]);
  });

  it.each([
    ["con salto de línea", "jefe@obra.test\r\nBcc: espia@ajeno.test"],
    ["dos en un texto", "a@obra.test, b@obra.test"],
    ["con nombre y corchetes", "Jefe <jefe@obra.test>"],
    ["sin dominio", "jefe@"],
  ])("destinatario %s → 400 y no se guarda", async (_n, destinatario) => {
    const r = await put({ proyectoId: "p1", envioHabilitado: true, destinatarios: [destinatario] });
    expect(r.status).toBe(400);
    const cfg = (await (await GET_CONFIG(new Request(`${URL_BASE}/configuracion?proyectoId=p1`, { headers: H }))).json()).config;
    expect(cfg.destinatarios).toEqual([]);
    expect(cfg.envioHabilitado).toBe(false);
  });

  it.each(["GERENTE_PROYECTO", "RRHH", "BODEGUERO"])("el rol %s no puede cambiar la configuración (403) y no se guarda nada", async (rolAplicacion) => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion });
    const r = await put({ proyectoId: "p1", envioHabilitado: true, destinatarios: ["jefe@obra.test"] });
    expect(r.status).toBe(403);
    expect(mem.docs.size).toBe(0);
    expect(await mem.repo.leerConfig("p1")).toBeNull(); // nada se guardó
  });

  it("un usuario de solo lectura (aunque su rol de aplicación sea ADMIN) no puede cambiar la configuración", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_ADMIN, role: "lector" });
    const r = await put({ proyectoId: "p1", envioHabilitado: true, destinatarios: ["jefe@obra.test"] });
    expect(r.status).toBe(403);
    expect(mem.docs.size).toBe(0);
  });

  it("guardar registra quién la cambió (token) y no persiste ningún organizationId", async () => {
    const r = await put({ proyectoId: "p1", envioHabilitado: true, destinatarios: ["Jefe@Obra.test"] });
    expect(r.status).toBe(200);
    const cfg = (await r.json()).config;
    expect(cfg).toMatchObject({ envioHabilitado: true, actualizadoPor: "u1", habilitadoPor: "u1", destinatarios: ["jefe@obra.test"] });
    expect(JSON.stringify(cfg)).not.toContain("organizationId");
  });

  it("si falla el guardado → 500 genérico, sin el mensaje de la excepción", async () => {
    (holder.deps as DependenciasReporte).reportes = {
      ...mem.repo,
      guardarConfig: async () => {
        throw new Error("FIRESTORE_SECRETO credencial=zzz");
      },
    };
    const r = await put({ proyectoId: "p1", envioHabilitado: false });
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
  });

  it("GET: un rol de obra puede leer pero `puedeEditar` es false", async () => {
    verifyRequestAuth.mockResolvedValue(AUTH_OK);
    const r = await GET_CONFIG(new Request(`${URL_BASE}/configuracion?proyectoId=p1`, { headers: H }));
    expect(r.status).toBe(200);
    expect((await r.json()).puedeEditar).toBe(false);
  });
});

describe("cron /api/cron/reporte-semanal — el secreto solo vale por cabecera Bearer", () => {
  const SECRETO = "secreto-cron-de-prueba";
  const OBRAS = [
    { organizationId: "orgA", proyectoId: "p1", plan: "pro" },
    { organizationId: "orgB", proyectoId: "p2", plan: "pro" },
  ];
  let listar: ReturnType<typeof vi.fn<PuertoObrasCron["listar"]>>;

  beforeEach(() => {
    listar = vi.fn<PuertoObrasCron["listar"]>(async () => OBRAS as Awaited<ReturnType<PuertoObrasCron["listar"]>>);
    holder.obras = {
      listar,
      iaPara: () => ({ consumir: async () => ({ mes: "2026-10" }), devolver: async () => {} }),
    } satisfies PuertoObrasCron;
    process.env.CRON_SECRET = SECRETO;
  });

  const llamar = (url: string, headers: Record<string, string> = {}) => GET_CRON(new NextRequest(url, { headers }));
  const URL_CRON = "http://localhost/api/cron/reporte-semanal";

  it.each([
    ["sin cabecera", {}],
    ["esquema en minúsculas", { authorization: `bearer ${SECRETO}` }],
    ["sin esquema", { authorization: SECRETO }],
    ["esquema Basic", { authorization: `Basic ${SECRETO}` }],
    ["Bearer vacío", { authorization: "Bearer " }],
    ["secreto con un carácter de más", { authorization: `Bearer ${SECRETO}x` }],
    ["secreto con un carácter de menos", { authorization: `Bearer ${SECRETO.slice(0, -1)}` }],
    ["secreto en otra cabecera", { "x-cron-secret": SECRETO }],
    ["cabecera de Vercel sin secreto", { "x-vercel-cron": "1", "user-agent": "vercel-cron/1.0" }],
  ])("%s → 401 y no hace nada", async (_n, headers) => {
    const r = await llamar(URL_CRON, headers);
    expect(r.status).toBe(401);
    expect(listar).not.toHaveBeenCalled();
    expect(enviarPorResend).not.toHaveBeenCalled();
    expect(mem.docs.size).toBe(0);
  });

  it.each([`?secret=${SECRETO}`, `?token=${SECRETO}`, `?CRON_SECRET=${SECRETO}`, `?authorization=Bearer%20${SECRETO}`])(
    "el secreto por query string %s no sirve",
    async (qs) => {
      const r = await llamar(`${URL_CRON}${qs}`);
      expect(r.status).toBe(401);
      expect(listar).not.toHaveBeenCalled();
      expect(mem.docs.size).toBe(0);
    },
  );

  it("sin CRON_SECRET configurado y en producción → 401 aunque la cabecera venga vacía o con cualquier valor", async () => {
    delete process.env.CRON_SECRET;
    vi.stubEnv("NODE_ENV", "production");
    for (const authorization of ["Bearer ", "Bearer undefined", "Bearer cualquier-cosa"]) {
      const r = await llamar(URL_CRON, { authorization });
      expect(r.status).toBe(401);
    }
    expect(listar).not.toHaveBeenCalled();
  });

  it("la respuesta 401 no revela el secreto ni su largo", async () => {
    const r = await llamar(URL_CRON, { authorization: "Bearer incorrecto" });
    const texto = await r.text();
    expect(texto).not.toContain(SECRETO);
    expect(JSON.parse(texto)).toEqual({ error: "No autorizado" });
  });

  it("solo expone GET (no hay POST/PUT/DELETE que dispare la tarea)", () => {
    const metodos = Object.keys(moduloCron).filter((k) => ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(k));
    expect(metodos).toEqual(["GET"]);
  });

  it("con envío automático activado, el cron envía SOLO a los destinatarios configurados, uno por correo", async () => {
    habilitar(["jefe@obra.test", "gerente@obra.test"], true);
    const r = await llamar(URL_CRON, { authorization: `Bearer ${SECRETO}` });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo).toMatchObject({ ok: true, ejecutado: true, generados: 2 });
    const destinos = enviarPorResend.mock.calls.map((c) => c[0].to).sort();
    expect(destinos).toEqual(["gerente@obra.test", "gerente@obra.test", "jefe@obra.test", "jefe@obra.test"]);
    for (const [m] of enviarPorResend.mock.calls) {
      expect(typeof m.to).toBe("string");
      expect(m.bcc).toBeUndefined();
    }
  });

  it("con el envío habilitado pero SIN envío automático, el cron no manda ningún correo", async () => {
    habilitar(["jefe@obra.test"], false);
    const r = await llamar(URL_CRON, { authorization: `Bearer ${SECRETO}` });
    expect(r.status).toBe(200);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it("si falla el servicio, 500 genérico sin el mensaje interno ni el secreto", async () => {
    listar.mockRejectedValue(new Error(`credenciales internas ${SECRETO} zzz`));
    const r = await llamar(URL_CRON, { authorization: `Bearer ${SECRETO}` });
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain(SECRETO);
  });
});

describe("GET /pdf — cabeceras seguras aunque el nombre de la obra sea hostil", () => {
  it("el nombre de la obra con comillas y saltos de línea no inyecta cabeceras", async () => {
    await prepararReporteRevisado();
    const doc = mem.docs.get("p1/2026-W42")!;
    doc.cifras.proyecto.nombre = 'Obra "Norte"\r\nSet-Cookie: sesion=robada; <b>x</b> ../../etc';
    const r = await GET_PDF(new Request(`${URL_BASE}/pdf?proyectoId=p1&clave=2026-W42`, { headers: H }));
    expect(r.status).toBe(200);
    const cd = r.headers.get("Content-Disposition")!;
    expect(cd).not.toMatch(/[\r\n]/);
    const nombre = /filename="([^"]*)"/.exec(cd)![1];
    expect(nombre).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(nombre).not.toContain("..");
    expect(r.headers.get("Set-Cookie")).toBeNull();
    expect(r.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
  }, 60_000);

  it.each(["", "x", "2026-W4", "2026-W42/../x", "2026-W42%0d%0a", "../2026-W42"])("clave %j → 400 sin leer el reporte", async (clave) => {
    await prepararReporteRevisado();
    const leer = vi.spyOn((holder.deps as DependenciasReporte).reportes, "leer");
    leer.mockClear();
    const r = await GET_PDF(new Request(`${URL_BASE}/pdf?proyectoId=p1&clave=${encodeURIComponent(clave)}`, { headers: H }));
    expect(r.status).toBe(400);
    expect(leer).not.toHaveBeenCalled();
  });

  it("falla interna al leer → 500 genérico sin el mensaje de la excepción", async () => {
    await prepararReporteRevisado();
    vi.spyOn((holder.deps as DependenciasReporte).reportes, "leer").mockRejectedValue(new Error("FIRESTORE_SECRETO credencial=zzz"));
    const r = await GET_PDF(new Request(`${URL_BASE}/pdf?proyectoId=p1&clave=2026-W42`, { headers: H }));
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
  });
});
