/**
 * Rutas del Cerebro del expediente: auth, rol, plan, cuota y contrato HTTP.
 * Todo con dobles: sin Firebase, sin Gemini, sin red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
}));
const { repoMem } = vi.hoisted(() => ({ repoMem: { actual: null as unknown } }));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth,
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({ assertAccesoProyecto }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit, getClientIp: () => "1.2.3.4" }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));
vi.mock("@/lib/repositories/asistentes/expedienteRepository", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/repositories/asistentes/expedienteRepository")>()),
  crearRepositorioExpedienteAdmin: () => repoMem.actual,
}));

import { crearPdfReal } from "@/lib/ai/asistentes/__tests__/pdfHelper";
import { setClienteParaTests, setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { crearRepoMemoria } from "@/lib/services/asistentes/__tests__/repoMemoria";
import { GET as GET_DOCS, POST as POST_DOCS } from "./documentos/route";
import { DELETE as DELETE_DOC } from "./documentos/[docId]/route";
import { GET as GET_PAGINA } from "./documentos/[docId]/paginas/[n]/route";
import { GET as GET_ARCHIVO } from "./documentos/[docId]/archivo/route";
import { POST as POST_PREGUNTAR } from "./preguntar/route";
import { POST as POST_COMPARAR } from "./comparar/route";
import { DELETE as DELETE_CHAT, GET as GET_CHAT } from "./chat/route";

const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };

const ET = crearPdfReal([
  ["ESPECIFICACIONES TECNICAS", "Alcance general de las obras de edificacion de la bodega industrial."],
  ["HORMIGONES", "El hormigon de fundaciones sera de grado H25 con un maximo de 90 mm de asentamiento de cono."],
]);

function usoEnMemoria() {
  let usado = 0;
  const repo: RepositorioUso = {
    async consumir(s) {
      if (usado + s.cantidad > s.limite) return { permitido: false, usado };
      usado += s.cantidad;
      return { permitido: true, usado };
    },
    async devolver(s) {
      usado = Math.max(0, usado - s.cantidad);
    },
    async leer(_o, mes) {
      return { mes, consultas: usado, porAsistente: {} };
    },
  };
  return { repo, usado: () => usado };
}

// Los tests entregan solo los parámetros que cada ruta lee; el tipo se ensancha a propósito.
const ctx = (params: Record<string, string> = {}) => ({ params: Promise.resolve(params) }) as { params: Promise<{ docId: string; n: string }> };
const headers = { Authorization: "Bearer token-abc" };
const U = "http://localhost/api/asistentes/expediente";

function subida(archivo: Buffer | null, campos: Record<string, string> = { tipo: "especificacion" }, nombre = "ET_Obra.pdf") {
  const form = new FormData();
  if (archivo) form.set("file", new File([new Uint8Array(archivo)], nombre, { type: "application/pdf" }));
  for (const [k, v] of Object.entries(campos)) form.set(k, v);
  return new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers, body: form });
}
const post = (ruta: string, body: unknown) =>
  new Request(`${U}/${ruta}`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) });
const get = (ruta: string, q = "?proyectoId=p1") => new Request(`${U}/${ruta}${q}`, { headers });

const json = async (r: Response) => ({ status: r.status, body: await r.json() });

let uso: ReturnType<typeof usoEnMemoria>;
let modeloResponde: (esExpansion: boolean) => unknown;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const r = crearRepoMemoria();
  if (repoMem.actual) {
    const vieja = repoMem.actual as ReturnType<typeof crearRepoMemoria>;
    for (const m of [vieja.docs, vieja.paginas, vieja.archivos, vieja.chats, vieja.cache]) m.clear();
    repoMem.actual = vieja;
  } else repoMem.actual = r;
  uso = usoEnMemoria();
  setRepositorioUsoParaTests(uso.repo);
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 1000 });
  modeloResponde = (esExpansion) => (esExpansion ? { terminos: [] } : { afirmaciones: [], noEncontrado: ["nada"], seguimientoSugerido: null });
  setClienteParaTests({
    async generar(s) {
      return { texto: JSON.stringify(modeloResponde(s.sistema.includes("expansión de consulta"))) };
    },
  });
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  setClienteParaTests(null);
  vi.restoreAllMocks();
});

async function subirET() {
  const r = await json(await POST_DOCS(subida(ET), ctx()));
  expect(r.status).toBe(200);
  return r.body.documento as { id: string };
}

describe("seguridad común", () => {
  const rutas: Array<[string, () => Promise<Response>]> = [
    ["GET documentos", () => GET_DOCS(get("documentos"), ctx())],
    ["POST documentos", () => POST_DOCS(subida(ET), ctx())],
    ["POST preguntar", () => POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "hola" }), ctx())],
    ["POST comparar", () => POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "tema", tema: "hormigón" }), ctx())],
    ["GET chat", () => GET_CHAT(get("chat"), ctx())],
    ["DELETE doc", () => DELETE_DOC(new Request(`${U}/documentos/d?proyectoId=p1`, { method: "DELETE", headers }), ctx({ docId: "d" }))],
  ];

  it.each(rutas)("%s: sin sesión → 401", async (_n, llamar) => {
    verifyRequestAuth.mockResolvedValue({ error: new Response(JSON.stringify({ error: "no" }), { status: 401 }) });
    expect((await llamar()).status).toBe(401);
  });

  it.each(rutas)("%s: plan sin IA → 402 y no cuenta", async (_n, llamar) => {
    getActivePlan.mockResolvedValue("free");
    const r = await json(await llamar());
    expect(r.status).toBe(402);
    expect(r.body.codigo).toBe("plan_sin_ia");
    expect(uso.usado()).toBe(0);
  });

  it.each(rutas)("%s: proyecto de otra organización → 404", async (_n, llamar) => {
    assertAccesoProyecto.mockRejectedValue(new Error("El proyecto pertenece a otra organización"));
    const r = await json(await llamar());
    expect(r.status).toBe(404);
    expect(r.body.codigo).toBe("proyecto_no_encontrado");
  });

  it.each(rutas)("%s: rol sin permiso sobre proyectos → 403", async (_n, llamar) => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "CLIENTE" });
    expect((await llamar()).status).toBe(403);
  });

  it("un lector puede leer pero no subir, preguntar ni borrar", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await GET_DOCS(get("documentos"), ctx())).status).toBe(200);
    expect((await GET_CHAT(get("chat"), ctx())).status).toBe(200);
    expect((await POST_DOCS(subida(ET), ctx())).status).toBe(403);
    expect((await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "hola" }), ctx())).status).toBe(403);
    expect((await DELETE_CHAT(new Request(`${U}/chat?proyectoId=p1`, { method: "DELETE", headers }), ctx())).status).toBe(403);
  });

  it("el organizationId sale del token, no del cliente", async () => {
    await POST_DOCS(subida(ET, { tipo: "especificacion", organizationId: "orgEvil" }), ctx());
    const docs = [...(repoMem.actual as ReturnType<typeof crearRepoMemoria>).docs.values()];
    expect(docs[0].organizationId).toBe("orgA");
  });
});

describe("biblioteca", () => {
  it("sube, lista, lee una página, descarga el original y elimina", async () => {
    const doc = await subirET();
    const lista = await json(await GET_DOCS(get("documentos"), ctx()));
    expect(lista.body.documentos).toHaveLength(1);
    expect(lista.body.cupos).toMatchObject({ documentos: 1, paginas: 2 });

    const pag = await json(await GET_PAGINA(get(`documentos/${doc.id}/paginas/2`), ctx({ docId: doc.id, n: "2" })));
    expect(pag.status).toBe(200);
    expect(pag.body.texto).toContain("grado H25");

    const arch = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(arch.status).toBe(200);
    expect(arch.headers.get("Content-Type")).toBe("application/pdf");
    expect(arch.headers.get("Cache-Control")).toBe("private, no-store");
    expect(new Uint8Array(await arch.arrayBuffer()).byteLength).toBe(ET.byteLength);

    const del = await json(await DELETE_DOC(new Request(`${U}/documentos/${doc.id}?proyectoId=p1`, { method: "DELETE", headers }), ctx({ docId: doc.id })));
    expect(del.body).toEqual({ ok: true });
    expect((await json(await GET_DOCS(get("documentos"), ctx()))).body.documentos).toEqual([]);
  });

  it("la biblioteca no consume cuota", async () => {
    await subirET();
    await GET_DOCS(get("documentos"), ctx());
    expect(uso.usado()).toBe(0);
  });

  it("errores de subida: sin archivo, tipo faltante, no-PDF, duplicado", async () => {
    expect((await json(await POST_DOCS(subida(null), ctx()))).body.error).toMatch(/Falta el archivo/);
    expect((await json(await POST_DOCS(subida(ET, {}), ctx()))).body.error).toMatch(/tipo de documento/);
    const noPdf = await json(await POST_DOCS(subida(Buffer.from("hola"), { tipo: "otro" }, "nota.txt"), ctx()));
    expect(noPdf.status).toBe(422); // dice ser PDF pero no tiene la firma %PDF-
    await subirET();
    expect((await json(await POST_DOCS(subida(ET), ctx()))).body.error).toMatch(/ya está en la biblioteca/);
  });

  it("página inválida o inexistente", async () => {
    const doc = await subirET();
    expect((await GET_PAGINA(get(`x`), ctx({ docId: doc.id, n: "abc" }))).status).toBe(400);
    expect((await GET_PAGINA(get(`x`), ctx({ docId: doc.id, n: "0" }))).status).toBe(400);
    expect((await GET_PAGINA(get(`x`), ctx({ docId: doc.id, n: "9" }))).status).toBe(404);
  });

  it("falta proyectoId → 400", async () => {
    expect((await GET_DOCS(get("documentos", ""), ctx())).status).toBe(400);
  });
});

describe("preguntar", () => {
  it("valida el cuerpo", async () => {
    expect((await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1" }), ctx())).status).toBe(400);
    expect((await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "" }), ctx())).status).toBe(400);
  });

  it("sin documentos invita a subir y NO consume cuota", async () => {
    const r = await json(await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "¿qué hormigón?" }), ctx()));
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/Sube especificaciones y planos/);
    expect(uso.usado()).toBe(0);
  });

  it("responde con citas verificadas, consume 1 consulta y devuelve el aviso de IA", async () => {
    const doc = await subirET();
    modeloResponde = (exp) =>
      exp
        ? { terminos: [] }
        : {
            afirmaciones: [
              { texto: "Fundaciones H25.", citas: [{ documentoId: doc.id, documento: "x", pagina: 2, cita: "El hormigon de fundaciones sera de grado H25 con un maximo de 90 mm" }] },
            ],
            noEncontrado: [],
            seguimientoSugerido: null,
          };
    const r = await json(await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "grado hormigón fundaciones" }), ctx()));
    expect(r.status).toBe(200);
    expect(r.body.mensajes).toHaveLength(2);
    expect(r.body.mensajes[1].respuesta.afirmaciones[0].estado).toBe("verificada");
    expect(r.body.cuota).toMatchObject({ usado: 1 });
    expect(r.body.aviso).toMatch(/verifique cada cita/);
    expect(uso.usado()).toBe(1);

    // La misma pregunta sobre los mismos documentos sale de caché y no cuenta.
    await DELETE_CHAT(new Request(`${U}/chat?proyectoId=p1`, { method: "DELETE", headers }), ctx());
    const otra = await json(await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "grado hormigón fundaciones" }), ctx()));
    expect(otra.body.desdeCache).toBe(true);
    expect(otra.body.cuota).toBeNull();
    expect(uso.usado()).toBe(1);
  });

  it("la conversación queda guardada y se puede leer y borrar", async () => {
    await subirET();
    await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "grado hormigón fundaciones" }), ctx());
    const chat = await json(await GET_CHAT(get("chat"), ctx()));
    expect(chat.body.mensajes).toHaveLength(2);
    await DELETE_CHAT(new Request(`${U}/chat?proyectoId=p1`, { method: "DELETE", headers }), ctx());
    expect((await json(await GET_CHAT(get("chat"), ctx()))).body.mensajes).toEqual([]);
  });

  it("si el modelo no responde a tiempo, devuelve la consulta", async () => {
    await subirET();
    setClienteParaTests({
      async generar(s) {
        if (s.sistema.includes("expansión de consulta")) return { texto: JSON.stringify({ terminos: [] }) };
        throw new ErrorAsistente("ia_timeout", "tardó");
      },
    });
    const r = await json(await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "grado hormigón fundaciones" }), ctx()));
    expect(r.status).toBe(504);
    expect(uso.usado()).toBe(0);
  });

  it("cuota agotada → 429", async () => {
    await subirET();
    getActivePlan.mockResolvedValue("pro");
    // 500 consultas del plan pro: se llena el medidor.
    for (let i = 0; i < 500; i++) await uso.repo.consumir({ organizationId: "orgA", mes: "x", asistente: "a", uid: "u", cantidad: 1, limite: 500 });
    const r = await json(await POST_PREGUNTAR(post("preguntar", { proyectoId: "p1", pregunta: "grado hormigón fundaciones" }), ctx()));
    expect(r.status).toBe(429);
    expect(r.body.codigo).toBe("cuota_agotada");
  });
});

describe("comparar", () => {
  it("valida el cuerpo según el modo", async () => {
    expect((await POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "documentos", documentoIdA: "a" }), ctx())).status).toBe(400);
    expect((await POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "tema" }), ctx())).status).toBe(400);
    expect((await POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "otro" }), ctx())).status).toBe(400);
  });

  it("entre dos documentos: devuelve la comparación verificada", async () => {
    const a = await subirET();
    const plano = crearPdfReal([["PLANO E-01", "Zapatas aisladas de hormigon grado H30 segun cuadro de armaduras."]]);
    const rb = await json(await POST_DOCS(subida(plano, { tipo: "plano" }, "E-01.pdf"), ctx()));
    const b = rb.body.documento as { id: string };
    modeloResponde = (exp) =>
      exp
        ? { terminos: [] }
        : {
            contradicciones: [
              {
                tema: "Grado del hormigón",
                ladoA: { documentoId: a.id, documento: "x", pagina: 2, cita: "El hormigon de fundaciones sera de grado H25 con un maximo de 90 mm" },
                ladoB: { documentoId: b.id, documento: "x", pagina: 1, cita: "Zapatas aisladas de hormigon grado H30" },
                explicacion: "H25 contra H30.",
                severidad: "alta",
              },
            ],
            noEncontrado: [],
            seguimientoSugerido: null,
          };
    const r = await json(await POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "documentos", documentoIdA: a.id, documentoIdB: b.id }), ctx()));
    expect(r.status).toBe(200);
    expect(r.body.mensajes[1].comparacion.contradicciones[0]).toMatchObject({ verificada: true, severidad: "alta" });
    expect(uso.usado()).toBe(1);
  });

  it("dos documentos iguales → 400, sin cuota", async () => {
    const a = await subirET();
    const r = await json(await POST_COMPARAR(post("comparar", { proyectoId: "p1", modo: "documentos", documentoIdA: a.id, documentoIdB: a.id }), ctx()));
    expect(r.status).toBe(400);
    expect(uso.usado()).toBe(0);
  });
});
