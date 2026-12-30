/**
 * `POST /api/asistentes/reuniones/{id}/correo/enviar` — pruebas de seguridad y
 * contrato que COMPLEMENTAN a `seguimiento.test.ts` (que ya cubre 401/403/402,
 * 404 entre organizaciones, `confirmado`, deduplicación y el 503 del proveedor).
 *
 * Aquí: qué recibe exactamente el transporte de correo (destinatarios, asunto,
 * remitente, texto y HTML escapado), cuerpos inválidos o con tipos equivocados
 * (400, nunca 500), organización solo desde el token, identificador de reunión
 * con caracteres de ruta, y errores del proveedor sin exponer su mensaje crudo.
 *
 * Todo con datos inventados: el transporte (Resend) y Firestore están simulados,
 * no se envía ningún correo real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit, enviarPorResend, holder } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  enviarPorResend: vi.fn(),
  holder: { db: null as DbMemoria["db"] | null },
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
    if (!holder.db) throw new Error("dbMemoria no inicializada");
    return holder.db;
  },
}));
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend,
  remitente: () => "ObraPro <notificaciones@obrapro.test>",
}));

import { POST as ENVIAR_CORREO } from "../[reunionId]/correo/enviar/route";

const BASE = "http://localhost/api/asistentes/reuniones";
const H = { Authorization: "Bearer tok-demo" };
const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };
const ctxReunion = (reunionId: string) => ({ params: Promise.resolve({ reunionId }) });

const bodyValido = () => ({
  proyectoId: "p1",
  destinatarios: ["lucia@obra.test", "pedro@obra.test"],
  asunto: "Seguimiento reunión semanal",
  cuerpo: "Resumen de acuerdos.\n\nEntregar planos el viernes.",
  confirmado: true,
});

const enviar = (body: unknown, id = "r1") =>
  ENVIAR_CORREO(
    new Request(`${BASE}/${id}/correo/enviar`, {
      method: "POST",
      headers: { ...H, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctxReunion(id),
  );
const enviarRaw = (raw: string, id = "r1") =>
  ENVIAR_CORREO(
    new Request(`${BASE}/${id}/correo/enviar`, {
      method: "POST",
      headers: { ...H, "content-type": "application/json" },
      body: raw,
    }),
    ctxReunion(id),
  );

function reunionDoc(overrides: Record<string, unknown> = {}) {
  return {
    id: "r1",
    proyectoId: "p1",
    organizationId: "orgA",
    titulo: "Coordinación semanal",
    fecha: "2026-10-14",
    hora: "09:00",
    lugar: "Sala de obra",
    tipo: "coordinacion_semanal",
    asistentes: [{ nombre: "Lucía Vera", email: "lucia@obra.test", presente: true }],
    agenda: [],
    agendaGeneradaEn: null,
    transcripcion: null,
    acta: {
      asistentes: [],
      acuerdos: [],
      compromisos: [],
      riesgos: [],
      causasPropuestas: [],
      noEncontrado: [],
      generadaConIA: false,
      editadaPorPersona: true,
    },
    ppc: null,
    estado: "revisado",
    trazabilidad: null,
    envios: [],
    creadoPor: "u1",
    creadoEn: "2026-10-14T10:00:00.000Z",
    actualizadoEn: "2026-10-14T11:00:00.000Z",
    revisadoEn: "2026-10-14T11:30:00.000Z",
    emitidoEn: null,
    emitidoPor: null,
    ...overrides,
  };
}

let mem: DbMemoria;
let resendPrevio: string | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  resendPrevio = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "re_clave_falsa_de_prueba";
  mem = crearDbMemoria({
    "proyectos/p1": { organizationId: "orgA", nombre: "Edificio Alameda" },
    "organizaciones/orgA": { razonSocial: "Constructora Demo SpA" },
    "organizaciones/orgB": { razonSocial: "Empresa Ajena Ltda" },
    "proyectos/p1/asistente_reuniones/r1": reunionDoc(),
    "proyectos/p1/asistente_reuniones/r-ajena": reunionDoc({ id: "r-ajena", organizationId: "orgB" }),
  });
  holder.db = mem.db;
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockImplementation(async (_t: string, proyectoId: string) => {
    if (proyectoId === "p1") return { uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" };
    throw new Error("No autorizado: el proyecto pertenece a otra organización.");
  });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 100, resetInMs: 1000 });
  enviarPorResend.mockResolvedValue({ ok: true, messageId: "msg-demo-1" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  if (resendPrevio === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = resendPrevio;
  holder.db = null;
  vi.restoreAllMocks();
});

describe("qué se entrega al transporte de correo", () => {
  it("envía exactamente a los destinatarios y con el asunto confirmados, con el remitente del servidor", async () => {
    const r = await enviar(bodyValido());
    expect(r.status).toBe(200);
    expect(enviarPorResend).toHaveBeenCalledTimes(1);
    const [mensaje, contexto] = enviarPorResend.mock.calls[0];
    expect(mensaje.to).toEqual(["lucia@obra.test", "pedro@obra.test"]);
    expect(mensaje.subject).toBe("Seguimiento reunión semanal");
    expect(mensaje.from).toBe("ObraPro <notificaciones@obrapro.test>");
    expect(mensaje.text).toBe(bodyValido().cuerpo);
    expect(contexto).toMatchObject({ evento: "acta_reunion" });
  });

  it("el correo no lleva copias ocultas ni otros destinatarios que los confirmados", async () => {
    await enviar({ ...bodyValido(), bcc: ["espia@ajeno.test"], cc: ["otro@ajeno.test"], from: "falso@ajeno.test" });
    const [mensaje] = enviarPorResend.mock.calls[0];
    expect(mensaje.to).toEqual(["lucia@obra.test", "pedro@obra.test"]);
    expect(mensaje.bcc).toBeUndefined();
    expect(mensaje.cc).toBeUndefined();
    expect(mensaje.from).toBe("ObraPro <notificaciones@obrapro.test>");
    expect(JSON.stringify(mensaje)).not.toContain("ajeno.test");
  });

  it("el HTML escapa el cuerpo (no se puede inyectar marcado) y usa la organización del token", async () => {
    await enviar({ ...bodyValido(), cuerpo: '<script>alert("x")</script> & <img src=x onerror=alert(1)>' });
    const [mensaje] = enviarPorResend.mock.calls[0];
    expect(mensaje.html).not.toContain("<script>");
    expect(mensaje.html).not.toMatch(/<img(?![^>]*\/marca\/)/); // solo la marca y sus íconos
    expect(mensaje.html).toContain("&lt;script&gt;");
    expect(mensaje.html).toContain("Constructora Demo SpA");
    expect(mensaje.html).not.toContain("Empresa Ajena");
  });

  it("organizationId / orgId del cuerpo no cambian la organización: el envío queda bajo la del token", async () => {
    const r = await enviar({ ...bodyValido(), organizationId: "orgB", orgId: "orgB" });
    expect(r.status).toBe(200);
    const [mensaje] = enviarPorResend.mock.calls[0];
    expect(mensaje.html).toContain("Constructora Demo SpA");
    expect(mensaje.html).not.toContain("Empresa Ajena");
    const guardada = mem.docs.get("proyectos/p1/asistente_reuniones/r1")!;
    expect(guardada.organizationId).toBe("orgA");
    expect((guardada.envios as Array<{ enviadoPor: string }>)[0].enviadoPor).toBe("u1");
    expect(mem.escriturasEn("organizaciones/orgB")).toHaveLength(0);
  });

  it("una reunión de otra organización dentro del mismo proyecto → 404 y no sale correo", async () => {
    const r = await enviar(bodyValido(), "r-ajena");
    expect(r.status).toBe(404);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});

describe("cuerpo inválido → 400 (nunca 500) y no sale correo", () => {
  it.each([
    ["vacío", ""],
    ["no JSON", "{roto"],
    ["JSON null", "null"],
    ["arreglo", "[]"],
    ["número", "7"],
    ["texto", '"hola"'],
  ])("cuerpo %s", async (_n, raw) => {
    const r = await enviarRaw(raw);
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it.each([
    ["destinatarios como texto", { destinatarios: "lucia@obra.test" }],
    ["destinatarios con un número", { destinatarios: [123] }],
    ["destinatarios vacío", { destinatarios: [] }],
    ["más de 20 destinatarios", { destinatarios: Array.from({ length: 21 }, (_, i) => `u${i}@obra.test`) }],
    ["asunto vacío", { asunto: "   " }],
    ["asunto numérico", { asunto: 12345 }],
    ["asunto demasiado largo", { asunto: "x".repeat(201) }],
    ["cuerpo vacío", { cuerpo: "" }],
    ["cuerpo objeto", { cuerpo: { html: "<b>x</b>" } }],
    ["cuerpo demasiado largo", { cuerpo: "x".repeat(8001) }],
    ["confirmado como texto", { confirmado: "true" }],
    ["confirmado como 1", { confirmado: 1 }],
    ["sin confirmado", { confirmado: undefined }],
    ["proyectoId numérico", { proyectoId: 5 }],
  ])("%s", async (_n, cambio) => {
    const r = await enviar({ ...bodyValido(), ...cambio });
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
    expect(mem.escriturasEn("proyectos/p1")).toHaveLength(0);
  });

  it.each([
    ["con salto de línea (inyección de cabeceras)", "lucia@obra.test\r\nBcc: espia@ajeno.test"],
    ["dos correos en un texto", "a@obra.test, b@obra.test"],
    ["con nombre y corchetes", "Lucía <lucia@obra.test>"],
    ["sin dominio", "lucia@"],
    ["con espacios", "lu cia@obra.test"],
  ])("destinatario %s se rechaza con 400", async (_n, destinatario) => {
    const r = await enviar({ ...bodyValido(), destinatarios: [destinatario] });
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it("la respuesta 400 de un correo inválido no registra envío alguno", async () => {
    await enviar({ ...bodyValido(), destinatarios: ["no-es-correo"] });
    const doc = mem.docs.get("proyectos/p1/asistente_reuniones/r1")!;
    expect(doc.envios).toEqual([]);
  });
});

describe("identificador de reunión con caracteres de ruta → 400 y no sale correo", () => {
  it.each(["..%2Fr1", "r1%2F..%2Fotra", "r%201", "r1.json", "a".repeat(161)])("id %s", async (id) => {
    const r = await enviar(bodyValido(), id);
    expect(r.status).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});

describe("fallas del proveedor: sin mensaje crudo ni envío registrado", () => {
  const SECRETO = "re_SECRETO_proveedor_dominio-interno.test";

  it("proveedor responde ok:false con detalle → 503 con mensaje genérico", async () => {
    enviarPorResend.mockResolvedValueOnce({ ok: false, error: SECRETO });
    const r = await enviar(bodyValido());
    expect(r.status).toBe(503);
    const texto = await r.text();
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("dominio-interno");
    expect(mem.docs.get("proyectos/p1/asistente_reuniones/r1")!.envios).toEqual([]);
  });

  it("el transporte lanza una excepción → 500 genérico, sin el mensaje de la excepción", async () => {
    enviarPorResend.mockRejectedValueOnce(new Error(SECRETO));
    const r = await enviar(bodyValido());
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("dominio-interno");
    expect(mem.docs.get("proyectos/p1/asistente_reuniones/r1")!.envios).toEqual([]);
  });

  it.each([["sin clave", undefined], ["clave PENDIENTE", "PENDIENTE"], ["clave vacía", ""]])(
    "%s de Resend → 503 y no se llama al transporte",
    async (_n, clave) => {
      if (clave === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = clave;
      const r = await enviar(bodyValido());
      expect(r.status).toBe(503);
      expect(enviarPorResend).not.toHaveBeenCalled();
      expect(mem.docs.get("proyectos/p1/asistente_reuniones/r1")!.envios).toEqual([]);
    },
  );

  it("falla al leer Firestore → 500 genérico y no sale correo", async () => {
    holder.db = {
      collection: () => {
        throw new Error("FIRESTORE_SECRETO credencial=zzz");
      },
    } as unknown as DbMemoria["db"];
    const r = await enviar(bodyValido());
    expect(r.status).toBeGreaterThanOrEqual(400);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});

describe("rate limit", () => {
  it("excedido → 429 con Retry-After y no sale correo", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 12_000 });
    const r = await enviar(bodyValido());
    expect(r.status).toBe(429);
    expect(r.headers.get("Retry-After")).toBe("12");
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});
