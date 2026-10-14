/**
 * Rutas /api/asistentes/reuniones/**: auth, plan, cuota, validación y contrato
 * HTTP, con LLM simulado y repositorio en memoria (sin Firebase ni red).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit, holder } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  holder: { svc: null as unknown },
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth,
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({ assertAccesoProyecto }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit, getClientIp: () => "1.2.3.4" }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));
vi.mock("@/lib/services/asistentes/reunionesServicioReal", () => ({ servicioReunionesReal: () => holder.svc }));

import { setClienteParaTests, setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import type { Compromiso, Reunion, Segmento } from "@/lib/domain/asistentes/reuniones/tipos";
import type { FuentesObra, RepositorioReuniones } from "@/lib/repositories/asistentes/ReunionesAdminRepository";
import { GET as LISTAR, POST as CREAR } from "@/app/api/asistentes/reuniones/route";
import { GET as DETALLE, DELETE as BORRAR } from "@/app/api/asistentes/reuniones/[reunionId]/route";
import { POST as TRANSCRIBIR } from "@/app/api/asistentes/reuniones/[reunionId]/transcripcion/route";
import { POST as GENERAR } from "@/app/api/asistentes/reuniones/[reunionId]/acta/generar/route";
import { POST as ESTADO } from "@/app/api/asistentes/reuniones/[reunionId]/estado/route";
import { GET as PDF } from "@/app/api/asistentes/reuniones/[reunionId]/pdf/route";
import { POST as ENVIAR } from "@/app/api/asistentes/reuniones/[reunionId]/correo/enviar/route";
import { GET as COMPROMISOS } from "@/app/api/asistentes/reuniones/compromisos/route";
import { crearServicioReuniones } from "../reunionesService";

class RepoMemoria implements RepositorioReuniones, FuentesObra {
  reuniones = new Map<string, Reunion>();
  segmentos = new Map<string, Segmento[]>();
  compromisos = new Map<string, Compromiso>();
  n = 0;
  async listarReuniones() { return [...this.reuniones.values()]; }
  async obtenerReunion(_p: string, id: string) { return this.reuniones.get(id) ?? null; }
  async guardarReunion(_p: string, r: Reunion) { this.reuniones.set(r.id, structuredClone(r)); }
  async eliminarReunion(_p: string, id: string) { this.reuniones.delete(id); }
  async obtenerSegmentos(_p: string, id: string) { return this.segmentos.get(id) ?? null; }
  async guardarSegmentos(_p: string, id: string, s: Segmento[]) { this.segmentos.set(id, s); }
  async listarCompromisos() { return [...this.compromisos.values()]; }
  async obtenerCompromiso(_p: string, id: string) { return this.compromisos.get(id) ?? null; }
  async guardarCompromisos(_p: string, cs: Compromiso[]) { for (const c of cs) this.compromisos.set(c.id, c); }
  async eliminarCompromisos(_p: string, ids: string[]) { for (const i of ids) this.compromisos.delete(i); }
  nuevoId() { return `id${++this.n}`; }
  async leerTarjetas() { return []; }
  async leerTareas() { return []; }
  async leerNombreProyecto() { return "Obra Demo"; }
  async leerOrganizacion() { return { razonSocial: "Constructora Demo" }; }
}

function repoUso() {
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
  return { repo, total: () => [...usado.values()].reduce((a, b) => a + b, 0) };
}

const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "GERENTE_PROYECTO", payload: {}, error: null };
const BASE = "http://localhost/api/asistentes/reuniones";

function req(url: string, init: { method?: string; body?: unknown; form?: FormData } = {}) {
  const headers: Record<string, string> = { Authorization: "Bearer tok" };
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  return new Request(url, { method: init.method ?? "GET", headers, body });
}
const ctxParams = (reunionId: string) => ({ params: Promise.resolve({ reunionId }) });
const json = async (r: Response) => ({ status: r.status, body: await r.json() });

let repo: RepoMemoria;
let uso: ReturnType<typeof repoUso>;
let llamadasLLM: number;
let fallarLLM = false;

const SALIDA = {
  asistentes: [],
  acuerdos: [{ descripcion: "Adelantar hormigonado", cita: { segmento: 1, cita: "adelantar el hormigonado de la losa del piso tres" } }],
  compromisos: [],
  riesgos: [],
  causasIncumplimiento: [],
  noEncontrado: [],
};
const TEXTO = "Pedro: Acordamos adelantar el hormigonado de la losa del piso tres al martes.\nLucía: De acuerdo, lo coordino con la cuadrilla.\nPedro: Perfecto, seguimos.";

beforeEach(() => {
  vi.clearAllMocks();
  repo = new RepoMemoria();
  holder.svc = crearServicioReuniones({ repo, fuentes: repo, ahora: () => new Date("2026-10-14T15:00:00.000Z") });
  uso = repoUso();
  setRepositorioUsoParaTests(uso.repo);
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgA", rolAplicacion: "GERENTE_PROYECTO" });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 1000 });
  llamadasLLM = 0;
  fallarLLM = false;
  setClienteParaTests({
    async generar() {
      llamadasLLM++;
      if (fallarLLM) throw new Error("proveedor caído");
      return { texto: JSON.stringify(SALIDA) };
    },
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  setClienteParaTests(null);
  vi.restoreAllMocks();
});

async function nuevaReunion() {
  const r = await json(await CREAR(req(BASE, { method: "POST", body: { proyectoId: "p1", fecha: "2026-10-14", tipo: "coordinacion_semanal" } })));
  expect(r.status).toBe(200);
  return r.body.reunion.id as string;
}
async function conTranscripcion() {
  const id = await nuevaReunion();
  const r = await json(
    await TRANSCRIBIR(req(`${BASE}/${id}/transcripcion`, { method: "POST", body: { proyectoId: "p1", texto: TEXTO } }), ctxParams(id)),
  );
  expect(r.status).toBe(200);
  return id;
}
const generar = (id: string, extra: Record<string, unknown> = {}) =>
  GENERAR(req(`${BASE}/${id}/acta/generar`, { method: "POST", body: { proyectoId: "p1", ...extra } }), ctxParams(id));

describe("seguridad y plan", () => {
  it("sin sesión → 401 y no toca nada", async () => {
    verifyRequestAuth.mockResolvedValue({ error: new Response(JSON.stringify({ error: "x" }), { status: 401 }) });
    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(401);
  });

  it("un lector puede leer pero no crear ni generar", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(200);
    const crear = await json(await CREAR(req(BASE, { method: "POST", body: { proyectoId: "p1", fecha: "2026-10-14", tipo: "cliente" } })));
    expect(crear.status).toBe(403);
    expect(crear.body.codigo).toBe("solo_lectura");
  });

  it("rol sin acceso al módulo proyectos → 403", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "BODEGUERO" });
    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(403);
  });

  it("proyecto de otra organización → 404 (mismo mensaje que si no existe)", async () => {
    assertAccesoProyecto.mockRejectedValue(new Error("Proyecto pertenece a otra organización"));
    const r = await json(await LISTAR(req(`${BASE}?proyectoId=ajeno`)));
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("Proyecto no encontrado.");
  });

  it("plan sin IA → 402 aunque la ruta no llame al modelo", async () => {
    getActivePlan.mockResolvedValue("free");
    const r = await json(await LISTAR(req(`${BASE}?proyectoId=p1`)));
    expect(r.status).toBe(402);
    expect(r.body.codigo).toBe("plan_sin_ia");
  });

  it("la organización sale del token: una reunión de otra org no se ve aunque se conozca el id", async () => {
    const id = await nuevaReunion();
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, organizationId: "orgB" });
    assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgB", rolAplicacion: "GERENTE_PROYECTO" });
    const r = await json(await DETALLE(req(`${BASE}/${id}?proyectoId=p1`), ctxParams(id)));
    expect(r.status).toBe(404);
  });
});

describe("reuniones", () => {
  it("crea con agenda y lista", async () => {
    const id = await nuevaReunion();
    const l = await json(await LISTAR(req(`${BASE}?proyectoId=p1`)));
    expect(l.body.reuniones).toHaveLength(1);
    expect(l.body.reuniones[0]).toMatchObject({ id, estado: "borrador", tieneActa: false });
    expect(uso.total()).toBe(0); // crear y listar no gastan cuota
  });

  it("valida el cuerpo: fecha imposible → 400", async () => {
    const r = await json(await CREAR(req(BASE, { method: "POST", body: { proyectoId: "p1", fecha: "2026-02-31", tipo: "cliente" } })));
    expect(r.status).toBe(400);
  });

  it("borra solo en borrador", async () => {
    const id = await nuevaReunion();
    expect((await BORRAR(req(`${BASE}/${id}?proyectoId=p1`, { method: "DELETE" }), ctxParams(id))).status).toBe(200);
    expect(repo.reuniones.size).toBe(0);
  });
});

describe("transcripción", () => {
  it("acepta un .txt subido", async () => {
    const id = await nuevaReunion();
    const form = new FormData();
    form.set("proyectoId", "p1");
    form.set("file", new File([TEXTO], "reunion.txt", { type: "text/plain" }));
    const r = await json(await TRANSCRIBIR(req(`${BASE}/${id}/transcripcion`, { method: "POST", form }), ctxParams(id)));
    expect(r.status).toBe(200);
    expect(r.body.reunion.transcripcion).toMatchObject({ formato: "txt", nombreArchivo: "reunion.txt" });
  });

  it("rechaza audio con un mensaje claro: no se transcribe", async () => {
    const id = await nuevaReunion();
    const form = new FormData();
    form.set("proyectoId", "p1");
    form.set("file", new File([new Uint8Array(10)], "reunion.mp3", { type: "audio/mpeg" }));
    const r = await json(await TRANSCRIBIR(req(`${BASE}/${id}/transcripcion`, { method: "POST", form }), ctxParams(id)));
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/no transcribe audio/);
  });

  it("rechaza formatos desconocidos", async () => {
    const id = await nuevaReunion();
    const form = new FormData();
    form.set("proyectoId", "p1");
    form.set("file", new File(["x"], "reunion.pdf"));
    expect((await TRANSCRIBIR(req(`${BASE}/${id}/transcripcion`, { method: "POST", form }), ctxParams(id))).status).toBe(400);
  });
});

describe("generar acta (cuota y errores)", () => {
  it("consume UNA consulta, y con las mismas entradas la segunda vez no gasta nada", async () => {
    const id = await conTranscripcion();
    const a = await json(await generar(id));
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ desdeCache: false });
    expect(a.body.reunion.acta.acuerdos[0].cita.verificada).toBe(true);
    expect(uso.total()).toBe(1);
    const b = await json(await generar(id));
    expect(b.body.desdeCache).toBe(true);
    expect(uso.total()).toBe(1);
    expect(llamadasLLM).toBe(1);
  });

  it("si el proveedor falla, devuelve la cuota y responde 502 sin detalles internos", async () => {
    const id = await conTranscripcion();
    fallarLLM = true;
    const r = await json(await generar(id));
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.body)).not.toMatch(/proveedor caído/);
    expect(uso.total()).toBe(0);
  });

  it("sin transcripción no llama al modelo ni gasta cuota", async () => {
    const id = await nuevaReunion();
    const r = await json(await generar(id));
    expect(r.status).toBe(400);
    expect(llamadasLLM).toBe(0);
    expect(uso.total()).toBe(0);
  });

  it("con la cuota agotada no genera (429)", async () => {
    const id = await conTranscripcion();
    const { claveMes } = await import("@/lib/ai/asistentes");
    await uso.repo.consumir({ organizationId: "orgA", mes: claveMes(), cantidad: 500, limite: 500, asistente: "x", uid: "u" });
    const r = await json(await generar(id));
    expect(r.status).toBe(429);
    expect(llamadasLLM).toBe(0);
  });
});

describe("estados, correo y PDF", () => {
  it("no revisa un acta con citas no verificadas sin confirmación explícita", async () => {
    const id = await conTranscripcion();
    setClienteParaTests({
      async generar() {
        return { texto: JSON.stringify({ ...SALIDA, acuerdos: [{ descripcion: "Pagar bono", cita: { segmento: 1, cita: "se pagará un bono extraordinario a todos" } }] }) };
      },
    });
    await generar(id);
    const sin = await json(await ESTADO(req(`${BASE}/${id}/estado`, { method: "POST", body: { proyectoId: "p1", estado: "revisado" } }), ctxParams(id)));
    expect(sin.status).toBe(400);
    expect(sin.body.error).toMatch(/No verificada/);
    const con = await json(
      await ESTADO(req(`${BASE}/${id}/estado`, { method: "POST", body: { proyectoId: "p1", estado: "revisado", confirmarNoVerificadas: true } }), ctxParams(id)),
    );
    expect(con.status).toBe(200);
    expect(con.body.reunion.estado).toBe("revisado");
  });

  it("el correo exige confirmado:true (si no, 400 y nada sale)", async () => {
    const id = await conTranscripcion();
    await generar(id);
    await ESTADO(req(`${BASE}/${id}/estado`, { method: "POST", body: { proyectoId: "p1", estado: "revisado" } }), ctxParams(id));
    const r = await json(
      await ENVIAR(req(`${BASE}/${id}/correo/enviar`, { method: "POST", body: { proyectoId: "p1", destinatarios: ["a@b.cl"], asunto: "x", cuerpo: "y" } }), ctxParams(id)),
    );
    expect(r.status).toBe(400);
    const r2 = await json(
      await ENVIAR(
        req(`${BASE}/${id}/correo/enviar`, { method: "POST", body: { proyectoId: "p1", destinatarios: ["a@b.cl"], asunto: "x", cuerpo: "y", confirmado: false } }),
        ctxParams(id),
      ),
    );
    expect(r2.status).toBe(400);
  });

  it("confirmado pero sin proveedor de correo configurado → 503 y sin registro de envío", async () => {
    const id = await conTranscripcion();
    await generar(id);
    await ESTADO(req(`${BASE}/${id}/estado`, { method: "POST", body: { proyectoId: "p1", estado: "revisado" } }), ctxParams(id));
    const previo = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
      const r = await json(
        await ENVIAR(
          req(`${BASE}/${id}/correo/enviar`, { method: "POST", body: { proyectoId: "p1", destinatarios: ["a@b.cl"], asunto: "x", cuerpo: "y", confirmado: true } }),
          ctxParams(id),
        ),
      );
      expect(r.status).toBe(503);
      expect(repo.reuniones.get(id)?.envios).toHaveLength(0);
    } finally {
      if (previo !== undefined) process.env.RESEND_API_KEY = previo;
    }
  });

  it("el PDF del acta es un PDF real y trae el nombre del archivo", async () => {
    const id = await conTranscripcion();
    await generar(id);
    const res = await PDF(req(`${BASE}/${id}/pdf?proyectoId=p1`), ctxParams(id));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("Acta_2026-10-14_Coordinacion_semanal.pdf");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2000);
  }, 30_000);

  it("el PDF sin acta responde 400 en vez de un documento vacío", async () => {
    const id = await nuevaReunion();
    expect((await PDF(req(`${BASE}/${id}/pdf?proyectoId=p1`), ctxParams(id))).status).toBe(400);
  });
});

describe("compromisos", () => {
  it("rechaza un filtro de estado inválido", async () => {
    expect((await COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1&estado=raro`))).status).toBe(400);
  });
  it("lista vacía → arreglo vacío y contadores en cero", async () => {
    const r = await json(await COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1`)));
    expect(r.body).toEqual({ compromisos: [], resumen: { abierto: 0, cumplido: 0, vencido: 0 } });
  });
});
