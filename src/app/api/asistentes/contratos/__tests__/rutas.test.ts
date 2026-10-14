/**
 * Rutas del Revisor de contratos con auth, plan, cuota y modelo SIMULADOS.
 * Verifica el cableado real de `crearRutaAsistente` + servicio + repositorio en
 * memoria: lo que no se puede probar sin red (Firestore real, Gemini real) está
 * documentado en el informe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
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

import { setClienteParaTests, setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import { crearPdfReal } from "@/lib/ai/asistentes/__tests__/pdfHelper";
import { setRepositorioContratosParaTests } from "@/lib/repositories/asistentes/contratosRepository";
import { crearRepoContratosMemoria } from "@/lib/services/asistentes/__tests__/repoContratosMemoria";
import { DELETE as DELETE_DOC, POST as POST_DOC } from "../documentos/route";
import { POST as POST_ANALIZAR } from "../analizar/route";
import { GET as GET_PAGINA } from "../pagina/route";
import { GET as GET_PDF } from "../pdf/route";
import { DELETE, GET, PATCH, POST } from "../route";

const BASES = crearPdfReal([
  ["ARTICULO 8. El plazo de ejecucion de las obras sera de 180 dias corridos.", "El monto del contrato asciende a $100.000.000 (cien millones de pesos)."],
  ["ARTICULO 9. MULTAS", "Por cada dia corrido de atraso se aplicara una multa diaria de 5 por mil del monto del contrato,", "con un tope maximo de 10% del monto del contrato."],
]);

const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };
const c = (pagina: number, cita: string) => ({ documentoId: "d1", documento: "Bases.pdf", pagina, cita });
const SALIDA = {
  datosContrato: {
    montoContrato: { valor: 100_000_000, unidad: "CLP", texto: "$100.000.000", cita: c(1, "El monto del contrato asciende a $100.000.000") },
    plazoContractual: null,
  },
  riesgos: [
    {
      categoria: "plazos_penalidades",
      clausula: "Art. 9",
      titulo: "Multa diaria",
      descripcion: "Multa por atraso",
      severidad: "alta",
      impacto: { tipo: "dinero", descripcion: "Multa", penalidadId: "p1" },
      accionSugerida: "Presupuestar",
      cita: c(2, "se aplicara una multa diaria de 5 por mil del monto del contrato"),
    },
  ],
  parametrosPenalidad: [
    {
      id: "p1",
      descripcion: "Multa diaria",
      cita: c(2, "multa diaria de 5 por mil del monto del contrato, con un tope maximo de 10% del monto del contrato"),
      modalidad: "tasa_sobre_base",
      base: "monto_contrato",
      montoBase: null,
      tasa: { valor: 5, expresadaEn: "por_mil", texto: "5 por mil" },
      montoPeriodo: null,
      periodicidad: "diaria",
      tipoDias: "corridos",
      fraccion: "no_determinada",
      tope: { porcentaje: 10, monto: null, texto: "10%" },
    },
  ],
  conflictos: [],
  noEncontrado: [{ categoria: "subcontratacion", tema: "Subcontratación", detalle: "No se regula." }],
};

function repoCuota() {
  const usado = new Map<string, number>();
  const repo: RepositorioUso = {
    async consumir(s) {
      const k = `${s.organizationId}/${s.mes}`;
      const u = usado.get(k) ?? 0;
      if (u + s.cantidad > s.limite) return { permitido: false, usado: u };
      usado.set(k, u + s.cantidad);
      return { permitido: true, usado: u + s.cantidad };
    },
    async devolver(s) {
      const k = `${s.organizationId}/${s.mes}`;
      usado.set(k, Math.max((usado.get(k) ?? 0) - s.cantidad, 0));
    },
    async leer(o, mes) {
      return { mes, consultas: usado.get(`${o}/${mes}`) ?? 0, porAsistente: {} };
    },
  };
  return { repo, usado, total: () => [...usado.values()].reduce((a, b) => a + b, 0), claves: () => [...usado.keys()] };
}

const URL_BASE = "http://localhost/api/asistentes/contratos";
const H = { Authorization: "Bearer tok" };
const jsonReq = (metodo: string, url: string, body?: unknown) =>
  new Request(url, {
    method: metodo,
    headers: { ...H, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
const getReq = (qs: string, base = URL_BASE) => new Request(`${base}?${qs}`, { headers: H });
const res = async (r: Response) => ({ status: r.status, body: await r.json() });

let cuota: ReturnType<typeof repoCuota>;
let mem: ReturnType<typeof crearRepoContratosMemoria>;
let llamadasModelo: number;

beforeEach(() => {
  vi.clearAllMocks();
  cuota = repoCuota();
  setRepositorioUsoParaTests(cuota.repo);
  mem = crearRepoContratosMemoria();
  setRepositorioContratosParaTests(mem.repo);
  llamadasModelo = 0;
  setClienteParaTests({
    async generar() {
      llamadasModelo++;
      return { texto: JSON.stringify(SALIDA) };
    },
  });
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 1000 });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  setRepositorioContratosParaTests(null);
  setClienteParaTests(null);
  vi.restoreAllMocks();
});

async function crear(titulo = "Licitación X") {
  const r = await res(await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1", titulo })));
  return r.body.revision.id as string;
}
function formDoc(revisionId: string, extra: Record<string, string> = {}, archivo?: File) {
  const f = new FormData();
  f.set("proyectoId", "p1");
  f.set("revisionId", revisionId);
  f.set("rol", "bases");
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  if (archivo) f.set("file", archivo);
  return new Request(`${URL_BASE}/documentos`, { method: "POST", headers: H, body: f });
}
const pdf = () => new File([new Uint8Array(BASES)], "Bases.pdf", { type: "application/pdf" });

describe("seguridad y cableado común", () => {
  it("sin sesión → 401 y no toca nada", async () => {
    verifyRequestAuth.mockResolvedValue({ error: new Response(JSON.stringify({ error: "no" }), { status: 401 }) });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(401);
    expect((await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: "x" }))).status).toBe(401);
  });

  it("proyecto de otra organización → 404 genérico", async () => {
    assertAccesoProyecto.mockRejectedValue(new Error("No autorizado: el proyecto pertenece a otra organización."));
    const r = await res(await GET(getReq("proyectoId=ajeno")));
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("Proyecto no encontrado.");
  });

  it("plan sin IA → 402 en todas las rutas", async () => {
    getActivePlan.mockResolvedValue("free");
    expect((await res(await GET(getReq("proyectoId=p1")))).body.codigo).toBe("plan_sin_ia");
    expect((await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1", titulo: "x" }))).status).toBe(402);
  });

  it("rol de solo lectura: puede LEER pero no crear, editar, subir ni analizar", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(200);
    expect((await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1", titulo: "x" }))).status).toBe(403);
    expect((await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: "x" }))).status).toBe(403);
    expect((await DELETE(new Request(`${URL_BASE}?proyectoId=p1&revisionId=x`, { method: "DELETE", headers: H }))).status).toBe(403);
  });

  it("rol sin permiso sobre proyectos → 403", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(403);
  });

  it("los listados y ediciones no comparten contador de rate limit con el análisis", async () => {
    await GET(getReq("proyectoId=p1"));
    await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: "x" }));
    const claves = checkRateLimit.mock.calls.map((k) => k[0] as string);
    expect(claves[0]).toContain("revisor-contratos-lectura");
    expect(claves[1]).toBe("asistente:revisor-contratos:u1:1.2.3.4");
  });

  it("ids con caracteres de ruta se rechazan", async () => {
    const r = await res(await GET(getReq("proyectoId=p1&revisionId=../otra")));
    expect(r.status).toBe(400);
    expect((await GET_PAGINA(getReq("proyectoId=p1&revisionId=a&documentoId=d1&pagina=0", `${URL_BASE}/pagina`))).status).toBe(400);
  });
});

describe("flujo completo por las rutas", () => {
  it("crear → subir PDF y texto → analizar → ver página → editar → revisar", async () => {
    const id = await crear();
    expect((await res(await GET(getReq("proyectoId=p1")))).body.revisiones).toMatchObject([{ id, documentos: 0, analizada: false }]);

    // PDF real
    const up = await res(await POST_DOC(formDoc(id, {}, pdf())));
    expect(up.status).toBe(200);
    expect(up.body.documento).toMatchObject({ id: "d1", nombre: "Bases.pdf", paginas: 2, escaneado: false, excluido: false });
    // texto pegado
    const tx = await res(
      await POST_DOC(
        formDoc(id, {
          rol: "adenda",
          texto: "Adenda 1. Se aclara que el plazo de ejecución de las obras se mantiene sin cambios.",
          nombre: "Adenda pegada",
        }),
      ),
    );
    expect(tx.status).toBe(200);
    expect(tx.body.documento).toMatchObject({ id: "d2", rol: "adenda", origen: "texto" });

    // analizar: consume 1, queda en borrador con citas verificadas
    const an = await res(await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id })));
    expect(an.status).toBe(200);
    expect(an.body.desdeCache).toBe(false);
    expect(an.body.revision).toMatchObject({ estado: "borrador", analizada: true });
    expect(an.body.revision.riesgos[0].cita.verificada).toBe(true);
    expect(an.body.revision.penalidades[0].impacto.topeMonto).toBe(10_000_000);
    expect(an.body.cuota).toMatchObject({ plan: "pro", usado: 1, limite: 500 });
    expect(cuota.total()).toBe(1);
    expect(cuota.claves()[0]).toMatch(/^orgA\//); // organización del TOKEN
    expect(llamadasModelo).toBe(1);

    // repetir: caché, sin modelo y con la cuota devuelta
    const rep = await res(await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id })));
    expect(rep.body.desdeCache).toBe(true);
    expect(llamadasModelo).toBe(1);
    expect(cuota.total()).toBe(1);

    // ver página
    const pg = await res(await GET_PAGINA(getReq(`proyectoId=p1&revisionId=${id}&documentoId=d1&pagina=2`, `${URL_BASE}/pagina`)));
    expect(pg.body).toMatchObject({ documento: "Bases.pdf", pagina: 2, totalPaginas: 2 });
    expect(pg.body.texto).toContain("multa diaria");

    // editar riesgo + estado
    const ed = await res(
      await PATCH(
        jsonReq("PATCH", URL_BASE, {
          proyectoId: "p1",
          revisionId: id,
          accion: "riesgo",
          riesgoId: "r1",
          cambios: { severidad: "media", estado: "revisado" },
        }),
      ),
    );
    expect(ed.body.revision.riesgos[0]).toMatchObject({ severidad: "media", severidadOriginal: "alta", estado: "revisado", editado: true });
    const rv = await res(await PATCH(jsonReq("PATCH", URL_BASE, { proyectoId: "p1", revisionId: id, accion: "estado", estado: "revisado" })));
    expect(rv.status).toBe(200);
    expect(rv.body.revision.estado).toBe("revisado");

    // eliminar
    const del = await res(await DELETE(new Request(`${URL_BASE}?proyectoId=p1&revisionId=${id}`, { method: "DELETE", headers: H })));
    expect(del.body).toEqual({ ok: true });
    expect((await res(await GET(getReq(`proyectoId=p1&revisionId=${id}`)))).status).toBe(404);
  });

  it("PDF escaneado: 200 con el documento EXCLUIDO y analizar responde 422 sin gastar cuota", async () => {
    const id = await crear();
    const escaneado = new File([new Uint8Array(crearPdfReal([null, null]))], "Escaneo.pdf", { type: "application/pdf" });
    const up = await res(await POST_DOC(formDoc(id, {}, escaneado)));
    expect(up.body.documento).toMatchObject({ escaneado: true, excluido: true });
    expect(up.body.documento.motivoExclusion).toMatch(/requiere OCR/);
    const an = await res(await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id })));
    expect(an.status).toBe(422);
    expect(an.body.codigo).toBe("documento_escaneado");
    expect(cuota.total()).toBe(0);
    expect(llamadasModelo).toBe(0);
  });

  it("si el modelo falla, la cuota se devuelve y el error no filtra detalles", async () => {
    setClienteParaTests({
      async generar() {
        throw new Error("503 secret-internal-detail");
      },
    });
    const id = await crear();
    await POST_DOC(formDoc(id, {}, pdf()));
    const an = await res(await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id })));
    expect(an.status).toBe(502);
    expect(an.body.codigo).toBe("ia_no_disponible");
    expect(JSON.stringify(an.body)).not.toContain("secret-internal-detail");
    expect(cuota.total()).toBe(0);
    expect((await mem.repo.obtener("p1", id))!.analizandoDesde).toBeNull();
  });

  it("cuota agotada → 429 antes de llamar al modelo", async () => {
    const id = await crear();
    await POST_DOC(formDoc(id, {}, pdf()));
    // Se agota el mes actual de la organización del token (plan pro: 500).
    const mes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit" })
      .format(new Date())
      .slice(0, 7);
    cuota.usado.set(`orgA/${mes}`, 500);
    const r = await res(await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id })));
    expect(r.status).toBe(429);
    expect(r.body.codigo).toBe("cuota_agotada");
    expect(llamadasModelo).toBe(0);
  });
});

describe("validaciones de entrada", () => {
  it("rol inválido o sin archivo/texto → 400", async () => {
    const id = await crear();
    expect((await res(await POST_DOC(formDoc(id, { rol: "otro" }, pdf())))).status).toBe(400);
    expect((await res(await POST_DOC(formDoc(id)))).body.error).toMatch(/Adjunta un archivo/);
  });

  it("archivo que no es PDF ni texto → 400 con mensaje claro; PDF falso → 422", async () => {
    const id = await crear();
    const docx = await res(await POST_DOC(formDoc(id, {}, new File(["x"], "a.docx", { type: "application/vnd.ms-word" }))));
    expect(docx.status).toBe(400);
    expect(docx.body.error).toMatch(/formato no admitido/);
    const falso = await res(await POST_DOC(formDoc(id, {}, new File(["no soy pdf"], "a.pdf", { type: "application/pdf" }))));
    expect(falso.status).toBe(422);
  });

  it("archivo sobre el tope → 413 con instrucciones", async () => {
    const id = await crear();
    const grande = new File([new Uint8Array(4 * 1024 * 1024 + 10)], "g.pdf", { type: "application/pdf" });
    const r = await res(await POST_DOC(formDoc(id, {}, grande)));
    expect(r.status).toBe(413);
    expect(r.body.error).toMatch(/máximo por archivo es 4 MB/);
  });

  it("PATCH no acepta tocar la cita, la verificación ni campos desconocidos", async () => {
    const id = await crear();
    for (const cambios of [{ cita: { verificada: true } }, { verificada: true }, { severidad: "critica" }]) {
      const r = await PATCH(jsonReq("PATCH", URL_BASE, { proyectoId: "p1", revisionId: id, accion: "riesgo", riesgoId: "r1", cambios }));
      expect(r.status).toBe(400);
    }
    expect((await PATCH(jsonReq("PATCH", URL_BASE, { proyectoId: "p1", revisionId: id, accion: "otra" }))).status).toBe(400);
  });

  it("título vacío al crear → 400", async () => {
    expect((await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1", titulo: "   " }))).status).toBe(400);
  });

  it("quitar documento por la ruta", async () => {
    const id = await crear();
    await POST_DOC(formDoc(id, {}, pdf()));
    const r = await res(
      await DELETE_DOC(
        new Request(`${URL_BASE}/documentos?proyectoId=p1&revisionId=${id}&documentoId=d1`, { method: "DELETE", headers: H }),
      ),
    );
    expect(r.body.revision.documentos).toEqual([]);
  });
});

describe("informe PDF", () => {
  it("genera el PDF de una revisión analizada sin consumir cuota ni llamar al modelo", async () => {
    const id = await crear();
    await POST_DOC(formDoc(id, {}, pdf()));
    await POST_ANALIZAR(jsonReq("POST", `${URL_BASE}/analizar`, { proyectoId: "p1", revisionId: id }));
    const antes = { cuota: cuota.total(), modelo: llamadasModelo };

    const r = await GET_PDF(getReq(`proyectoId=p1&revisionId=${id}`, `${URL_BASE}/pdf`));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("content-disposition")).toMatch(/Revision_contrato_\d{4}-\d{2}-\d{2}_Licitacion_X\.pdf/);
    const bytes = new Uint8Array(await r.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");
    expect(cuota.total()).toBe(antes.cuota);
    expect(llamadasModelo).toBe(antes.modelo);
  }, 60_000);

  it("revisión sin documentos → 400; id inexistente → 404; lector puede descargar", async () => {
    const id = await crear();
    expect((await GET_PDF(getReq(`proyectoId=p1&revisionId=${id}`, `${URL_BASE}/pdf`))).status).toBe(400);
    expect((await GET_PDF(getReq("proyectoId=p1&revisionId=noexiste", `${URL_BASE}/pdf`))).status).toBe(404);
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    await expect(GET_PDF(getReq(`proyectoId=p1&revisionId=${id}`, `${URL_BASE}/pdf`))).resolves.toHaveProperty("status", 400);
  });

  it("sin sesión → 401", async () => {
    verifyRequestAuth.mockResolvedValue({ error: new Response(JSON.stringify({ error: "no" }), { status: 401 }) });
    expect((await GET_PDF(getReq("proyectoId=p1&revisionId=x", `${URL_BASE}/pdf`))).status).toBe(401);
  });
});
