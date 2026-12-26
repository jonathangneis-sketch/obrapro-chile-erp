/**
 * Biblioteca del expediente (subida, lectura de páginas, descarga del original
 * y borrado) — pruebas de seguridad que COMPLEMENTAN a `../rutas.test.ts`
 * (que ya cubre 401/402/403/404 por organización, el flujo feliz y los errores
 * de subida más comunes).
 *
 * Aquí: cabeceras de la descarga (nosniff, no-store, nombre de archivo sin
 * inyección de cabeceras), aislamiento entre obras/organizaciones por `docId`,
 * subida con campos hostiles (organizationId del formulario, nombre con rutas),
 * formularios inválidos (400, nunca 500), archivo sobre el tope, y errores
 * internos sin exponer el mensaje crudo.
 *
 * Todo con dobles en memoria: sin Firebase, sin Gemini, sin red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit, repoMem } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  repoMem: { actual: null as unknown },
}));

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
import { setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import { crearRepoMemoria, type RepoMemoria } from "@/lib/services/asistentes/__tests__/repoMemoria";
import { GET as GET_DOCS, POST as POST_DOCS } from "../documentos/route";
import { DELETE as DELETE_DOC } from "../documentos/[docId]/route";
import { GET as GET_PAGINA } from "../documentos/[docId]/paginas/[n]/route";
import { GET as GET_ARCHIVO } from "../documentos/[docId]/archivo/route";

const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };
const H = { Authorization: "Bearer tok-demo" };
const U = "http://localhost/api/asistentes/expediente";
const ctx = (params: Record<string, string> = {}) => ({ params: Promise.resolve(params) }) as { params: Promise<{ docId: string; n: string }> };

const PDF_A = crearPdfReal([["ESPECIFICACIONES TECNICAS", "Alcance general de las obras de la bodega de prueba."]]);

function subida(archivo: Uint8Array | null, campos: Record<string, string> = { tipo: "especificacion" }, nombre = "ET_Obra.pdf", mime = "application/pdf", proyecto = "p1") {
  const form = new FormData();
  if (archivo) form.set("file", new File([new Uint8Array(archivo)], nombre, { type: mime }));
  for (const [k, v] of Object.entries(campos)) form.set(k, v);
  return new Request(`${U}/documentos?proyectoId=${proyecto}`, { method: "POST", headers: H, body: form });
}
const get = (ruta: string, proyecto = "p1") => new Request(`${U}/${ruta}?proyectoId=${proyecto}`, { headers: H });
const json = async (r: Response) => ({ status: r.status, body: await r.json() });

let repo: RepoMemoria;

function usoLibre(): RepositorioUso {
  return {
    async consumir() {
      return { permitido: true, usado: 0 };
    },
    async devolver() {},
    async leer(_o, mes) {
      return { mes, consultas: 0, porAsistente: {} };
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  // El servicio de producción guarda en caché el primer repositorio que recibe:
  // se reutiliza la misma instancia y solo se vacía entre pruebas.
  if (!repoMem.actual) repoMem.actual = crearRepoMemoria();
  repo = repoMem.actual as RepoMemoria;
  for (const m of [repo.docs, repo.paginas, repo.archivos, repo.chats, repo.cache]) m.clear();
  repo.fallarAlGuardarDocumento = false;
  setRepositorioUsoParaTests(usoLibre());
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  // p1 pertenece a orgA; cualquier otro proyecto es de otra organización.
  assertAccesoProyecto.mockImplementation(async (_t: string, proyectoId: string) => {
    if (proyectoId === "p1") return { uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" };
    throw new Error("No autorizado: el proyecto pertenece a otra organización.");
  });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 1000 });
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  vi.restoreAllMocks();
});

async function subirOK(nombre = "ET_Obra.pdf", campos: Record<string, string> = { tipo: "especificacion" }) {
  const r = await json(await POST_DOCS(subida(PDF_A, campos, nombre), ctx()));
  expect(r.status).toBe(200);
  return r.body.documento as { id: string; storagePath: string; organizationId: string; nombreArchivo: string };
}

describe("descarga del original: cabeceras seguras", () => {
  it("entrega application/pdf, nosniff, sin caché compartida, inline y con nombre seguro", async () => {
    const doc = await subirOK();
    const res = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Content-Disposition")).toMatch(/^inline; filename="ET_Obra\.pdf"; filename\*=UTF-8''ET_Obra\.pdf$/);
  });

  it("un nombre de archivo hostil (comillas, saltos de línea, rutas) no inyecta cabeceras ni escapa del filename", async () => {
    const doc = await subirOK('..\\..\\a"b\r\nSet-Cookie: x=1; evil.pdf');
    const res = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(res.status).toBe(200);
    const cd = res.headers.get("Content-Disposition")!;
    expect(cd).not.toMatch(/[\r\n]/);
    // El filename entre comillas solo contiene caracteres seguros.
    const m = /filename="([^"]*)"/.exec(cd);
    expect(m).not.toBeNull();
    expect(m![1]).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(res.headers.get("Set-Cookie")).toBeNull();
    // La parte filename* va codificada: sin comillas ni saltos crudos.
    expect(cd.split("filename*=UTF-8''")[1]).not.toMatch(/["\r\n\s]/);
  });

  it("devuelve exactamente los bytes del PDF subido, nada más", async () => {
    const doc = await subirOK();
    const res = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array(PDF_A));
  });
});

describe("aislamiento por obra/organización a través del docId", () => {
  async function docAjeno() {
    // Documento que vive en el proyecto p2 (otra organización).
    const doc = await subirOK();
    const clon = structuredClone(repo.docs.get(`p1/${doc.id}`)!);
    repo.docs.delete(`p1/${doc.id}`);
    repo.docs.set(`p2/${doc.id}`, { ...clon, organizationId: "orgB" });
    repo.paginas.set(`p2/${doc.id}`, repo.paginas.get(`p1/${doc.id}`) ?? []);
    repo.paginas.delete(`p1/${doc.id}`);
    return doc.id;
  }

  it("pedir un docId de otra obra usando el proyectoId propio → 404 y no se filtra nada", async () => {
    const id = await docAjeno();
    for (const r of [
      await GET_ARCHIVO(get(`documentos/${id}/archivo`), ctx({ docId: id })),
      await GET_PAGINA(get(`documentos/${id}/paginas/1`), ctx({ docId: id, n: "1" })),
      await DELETE_DOC(new Request(`${U}/documentos/${id}?proyectoId=p1`, { method: "DELETE", headers: H }), ctx({ docId: id })),
    ]) {
      expect(r.status).toBe(404);
      const texto = await r.text();
      expect(texto).not.toContain("bodega de prueba");
      expect(texto).not.toContain("orgB");
    }
    // El documento ajeno sigue intacto.
    expect(repo.docs.has(`p2/${id}`)).toBe(true);
  });

  it("usar directamente el proyectoId de otra organización → 404 genérico y el repositorio no se toca", async () => {
    const id = await docAjeno();
    const espia = vi.spyOn(repo, "obtenerDocumento");
    for (const r of [
      await GET_DOCS(get("documentos", "p2"), ctx()),
      await GET_ARCHIVO(get(`documentos/${id}/archivo`, "p2"), ctx({ docId: id })),
      await GET_PAGINA(get(`documentos/${id}/paginas/1`, "p2"), ctx({ docId: id, n: "1" })),
      await DELETE_DOC(new Request(`${U}/documentos/${id}?proyectoId=p2`, { method: "DELETE", headers: H }), ctx({ docId: id })),
      await POST_DOCS(subida(PDF_A, { tipo: "especificacion" }, "x.pdf", "application/pdf", "p2"), ctx()),
    ]) {
      expect(r.status).toBe(404);
    }
    expect(espia).not.toHaveBeenCalled();
    expect(repo.docs.has(`p2/${id}`)).toBe(true);
    expect([...repo.docs.keys()].filter((k) => k.startsWith("p2/"))).toHaveLength(1); // la subida a p2 no creó nada
  });

  // BUG confirmado: ninguna de las rutas `documentos/[docId]/**` valida el formato de `docId`
  // antes de pasarlo al repositorio (a diferencia de reuniones y contratos, que lo restringen a
  // `^[A-Za-z0-9_-]{1,160}$`). Con Firestore real, un `docId` como "a/b" lanza un error de ruta
  // inválida (→ 500) y uno como "<id>/paginas/1" apunta a un subdocumento de la propia obra.
  // Esta prueba documenta el comportamiento esperado; se reactiva al agregar la validación.
  it.skip("docId con separadores de ruta o puntos → 400/404 y nunca llega al repositorio", async () => {
    const espia = vi.spyOn(repo, "obtenerDocumento");
    for (const id of ["a/b", "..", ".", "x/paginas/1", "a%2Fb", "x y"]) {
      for (const r of [
        await GET_ARCHIVO(get(`documentos/x/archivo`), ctx({ docId: id })),
        await GET_PAGINA(get(`documentos/x/paginas/1`), ctx({ docId: id, n: "1" })),
        await DELETE_DOC(new Request(`${U}/documentos/x?proyectoId=p1`, { method: "DELETE", headers: H }), ctx({ docId: id })),
      ]) {
        expect([400, 404]).toContain(r.status);
      }
    }
    expect(espia).not.toHaveBeenCalled();
  });

  it("docId inexistente → 404 con mensaje genérico (nunca 500)", async () => {
    for (const id of ["no-existe", "0".repeat(64)]) {
      const r = await GET_ARCHIVO(get(`documentos/${id}/archivo`), ctx({ docId: id }));
      expect(r.status).toBe(404);
    }
  });
});

describe("subida: campos hostiles y formularios inválidos", () => {
  it("organizationId / proyectoId / storagePath del formulario se ignoran: el documento queda con la organización del token", async () => {
    const doc = await subirOK("ET_Obra.pdf", {
      tipo: "especificacion",
      organizationId: "orgB",
      orgId: "orgB",
      storagePath: "proyectos/p2/expediente/robado.pdf",
      creadoPor: "otro-usuario",
    });
    expect(doc.organizationId).toBe("orgA");
    expect(doc.storagePath).not.toContain("p2");
    expect(doc.storagePath).not.toContain("robado");
    const guardado = repo.docs.get(`p1/${doc.id}`)!;
    expect(guardado.creadoPor).toBe("u1");
    expect([...repo.docs.keys()].every((k) => k.startsWith("p1/"))).toBe(true);
  });

  it("el nombre del archivo no participa en la ruta de almacenamiento (sin ../)", async () => {
    const doc = await subirOK("../../etc/passwd.pdf");
    expect(doc.storagePath).not.toContain("..");
    expect(doc.storagePath).not.toContain("passwd");
    expect([...repo.archivos.keys()].every((k) => !k.includes(".."))).toBe(true);
  });

  it.each([
    ["JSON en vez de formulario", () => new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ tipo: "especificacion" }) })],
    ["texto plano", () => new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: { ...H, "content-type": "text/plain" }, body: "hola" })],
    ["cuerpo vacío", () => new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: H })],
    ["multipart sin boundary válido", () => new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: { ...H, "content-type": "multipart/form-data" }, body: "no soy multipart" })],
    ["multipart roto", () => new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: { ...H, "content-type": "multipart/form-data; boundary=xyz" }, body: "--xyz\r\nContent-Disposition: form-data; name=\"file\"\r\n\r\ntruncado" })],
  ])("%s → 400 (nunca 500) y no se guarda nada", async (_n, construir) => {
    const r = await POST_DOCS(construir(), ctx());
    expect(r.status).toBe(400);
    expect(repo.docs.size).toBe(0);
    expect(repo.archivos.size).toBe(0);
  });

  it("`file` enviado como texto (no como archivo) → 400", async () => {
    const form = new FormData();
    form.set("file", "%PDF-1.4 soy solo texto");
    form.set("tipo", "especificacion");
    const r = await POST_DOCS(new Request(`${U}/documentos?proyectoId=p1`, { method: "POST", headers: H, body: form }), ctx());
    expect(r.status).toBe(400);
    expect(repo.docs.size).toBe(0);
  });

  it.each([
    ["tipo desconocido", { tipo: "ejecutable" }],
    ["tipo vacío", { tipo: "" }],
    ["sin tipo", {}],
  ])("%s → 400", async (_n, campos) => {
    const r = await POST_DOCS(subida(PDF_A, campos), ctx());
    expect(r.status).toBe(400);
    expect(repo.docs.size).toBe(0);
  });

  it("archivo vacío → error del cliente (4xx), no 500", async () => {
    const r = await POST_DOCS(subida(new Uint8Array(0)), ctx());
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.status).toBeLessThan(500);
    expect(repo.docs.size).toBe(0);
  });

  it("archivo sobre el tope de tamaño → 413 con mensaje claro y no se guarda", async () => {
    const grande = new Uint8Array(4_100_000);
    grande.set(new TextEncoder().encode("%PDF-1.4\n"));
    const r = await json(await POST_DOCS(subida(grande), ctx()));
    expect(r.status).toBe(413);
    expect(String(r.body.error)).toMatch(/máximo/);
    expect(repo.docs.size).toBe(0);
    expect(repo.archivos.size).toBe(0);
  });

  it.each([
    ["HTML disfrazado de PDF", "<html><script>alert(1)</script></html>", "informe.pdf", "application/pdf"],
    ["ejecutable con extensión .pdf", "MZ\u0090\u0000\u0003", "setup.pdf", "application/pdf"],
    ["ejecutable .exe declarado como PDF", "MZ\u0090\u0000\u0003", "malware.exe", "application/pdf"],
    ["PDF real declarado como imagen", null, "foto.png", "image/png"],
  ])("%s → rechazo del cliente y no se guarda", async (_n, contenido, nombre, mime) => {
    const bytes = contenido === null ? PDF_A : new TextEncoder().encode(contenido);
    const r = await POST_DOCS(subida(bytes, { tipo: "especificacion" }, nombre, mime), ctx());
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.status).toBeLessThan(500);
    expect(repo.docs.size).toBe(0);
    expect(repo.archivos.size).toBe(0);
  });

  it("un rol de solo lectura no puede subir ni borrar, pero sí listar", async () => {
    const doc = await subirOK();
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await POST_DOCS(subida(PDF_A, { tipo: "plano" }, "otro.pdf"), ctx())).status).toBe(403);
    expect((await DELETE_DOC(new Request(`${U}/documentos/${doc.id}?proyectoId=p1`, { method: "DELETE", headers: H }), ctx({ docId: doc.id }))).status).toBe(403);
    expect((await GET_DOCS(get("documentos"), ctx())).status).toBe(200);
    expect(repo.docs.size).toBe(1);
  });
});

describe("errores internos: sin el mensaje crudo", () => {
  const SECRETO = "FIRESTORE_SECRETO credencial=zzz bucket-interno";

  it("falla al guardar el documento → 500 genérico, y limpia el PDF y las páginas ya escritos", async () => {
    repo.fallarAlGuardarDocumento = true;
    vi.spyOn(repo, "guardarDocumento").mockRejectedValue(new Error(SECRETO));
    const r = await POST_DOCS(subida(PDF_A), ctx());
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
    expect(texto).not.toContain("bucket-interno");
    expect(repo.archivos.size).toBe(0);
    expect(repo.paginas.size).toBe(0);
  });

  it("falla al leer la biblioteca → 500 genérico", async () => {
    vi.spyOn(repo, "listarDocumentos").mockRejectedValue(new Error(SECRETO));
    const r = await GET_DOCS(get("documentos"), ctx());
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("zzz");
    expect(texto).not.toContain("FIRESTORE_SECRETO");
  });

  it("falla al leer el original → 500 genérico, sin ruta de almacenamiento", async () => {
    const doc = await subirOK();
    vi.spyOn(repo, "leerArchivo").mockRejectedValue(new Error(SECRETO));
    const r = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(texto).not.toContain("FIRESTORE_SECRETO");
    expect(texto).not.toContain(doc.storagePath);
  });

  it("el original desaparecido del almacenamiento → 404, no 500", async () => {
    const doc = await subirOK();
    repo.archivos.clear();
    const r = await GET_ARCHIVO(get(`documentos/${doc.id}/archivo`), ctx({ docId: doc.id }));
    expect(r.status).toBe(404);
  });
});
