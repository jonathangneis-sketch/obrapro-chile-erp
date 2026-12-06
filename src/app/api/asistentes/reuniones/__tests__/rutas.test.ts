/**
 * Rutas `/api/asistentes/reuniones/**` (parte 1 de 2):
 *  - `route.ts` (GET, POST)
 *  - `[reunionId]/route.ts` (GET, PATCH, DELETE)
 *  - `[reunionId]/estado/route.ts` (POST)
 *  - `[reunionId]/agenda/route.ts` (POST)
 *  - `[reunionId]/transcripcion/route.ts` (POST)
 *  - `[reunionId]/acta/route.ts` (PUT)
 *  - `[reunionId]/acta/generar/route.ts` (POST)
 *
 * Usa `servicioReunionesReal` + `ReunionesAdminRepository` reales respaldados
 * por `dbMemoria`, con auth/plan/rate-limit y LLM simulados.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const {
  verifyRequestAuth,
  assertAccesoProyecto,
  getActivePlan,
  checkRateLimit,
  holder,
} = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  holder: { db: null as DbMemoria["db"] | null },
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth,
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({ assertAccesoProyecto }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => n },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    if (!holder.db) throw new Error("dbMemoria no inicializada");
    return holder.db;
  },
}));

import {
  claveMes,
  setClienteParaTests,
  setRepositorioUsoParaTests,
  type RepositorioUso,
} from "@/lib/ai/asistentes";
import { GET as LISTAR, POST as CREAR } from "../route";
import {
  DELETE as BORRAR,
  GET as DETALLE,
  PATCH as EDITAR,
} from "../[reunionId]/route";
import { POST as ESTADO } from "../[reunionId]/estado/route";
import { POST as AGENDA } from "../[reunionId]/agenda/route";
import { POST as TRANSCRIBIR } from "../[reunionId]/transcripcion/route";
import { PUT as GUARDAR_ACTA } from "../[reunionId]/acta/route";
import { POST as GENERAR_ACTA } from "../[reunionId]/acta/generar/route";

const BASE = "http://localhost/api/asistentes/reuniones";
const H = { Authorization: "Bearer tok" };

const AUTH_OK = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "GERENTE_PROYECTO",
  payload: {},
  error: null,
};

function req(
  url: string,
  init: { method?: string; body?: unknown; form?: FormData } = {},
) {
  const headers: Record<string, string> = { ...H };
  let body: BodyInit | undefined;
  if (init.form) {
    body = init.form;
  } else if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  return new Request(url, { method: init.method ?? "GET", headers, body });
}

function rawReq(
  url: string,
  method: string,
  contentType: string,
  rawBody: string,
) {
  return new Request(url, {
    method,
    headers: { ...H, "content-type": contentType },
    body: rawBody,
  });
}

const ctxParams = (reunionId: string) => ({
  params: Promise.resolve({ reunionId }),
});

const res = async (r: Response) => ({
  status: r.status,
  body: (await r.json()) as Record<string, unknown>,
});

function crearRepoCuota() {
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
  return {
    repo,
    usado,
    total: () => [...usado.values()].reduce((a, b) => a + b, 0),
    claves: () => [...usado.keys()],
  };
}

const TEXTO =
  "[00:00:05] Pedro Rojas: Acordamos adelantar el hormigonado de la losa del piso tres al martes.\n" +
  "[00:01:10] Lucía Vera: Me comprometo a entregar los planos de enfierradura el viernes sin falta.";

const SALIDA_IA = {
  asistentes: [
    {
      nombre: "Pedro Rojas",
      rol: "Residente",
      cita: {
        segmento: 1,
        cita: "adelantar el hormigonado de la losa del piso tres al martes",
      },
    },
  ],
  acuerdos: [
    {
      descripcion: "Adelantar hormigonado al martes",
      cita: {
        segmento: 1,
        cita: "adelantar el hormigonado de la losa del piso tres al martes",
      },
    },
  ],
  compromisos: [
    {
      descripcion: "Entregar planos de enfierradura",
      responsable: "Lucía Vera",
      plazoTexto: "el viernes",
      cita: {
        segmento: 2,
        cita: "entregar los planos de enfierradura el viernes sin falta",
      },
    },
  ],
  riesgos: [],
  causasIncumplimiento: [],
  noEncontrado: [],
};

const ACTA_VACIA_BODY = {
  proyectoId: "p1",
  asistentes: [],
  acuerdos: [],
  compromisos: [],
  riesgos: [],
  causasPropuestas: [],
  noEncontrado: [],
};

function datosIniciales() {
  return {
    "proyectos/p1": { organizationId: "orgA", nombre: "Edificio Alameda" },
    "organizaciones/orgA": { razonSocial: "Constructora Demo SpA" },
    "proyectos/p1/plan_semanal/t-bloq": {
      nombreTarea: "Instalación de moldaje piso 3",
      estado: "BLOQUEADA",
      fechaFinPropuesta: "2026-10-09",
      restricciones: ["Falta recepción de fierro"],
    },
    "proyectos/p2": { organizationId: "orgB", nombre: "Obra Ajena" },
    "proyectos/p2/asistente_reuniones/r-p2": {
      id: "r-p2",
      proyectoId: "p2",
      organizationId: "orgB",
      titulo: "Reunión ajena en p2",
      fecha: "2026-10-14",
      hora: null,
      lugar: null,
      tipo: "coordinacion_semanal",
      asistentes: [],
      agenda: [],
      agendaGeneradaEn: "2026-10-14T10:00:00.000Z",
      transcripcion: null,
      acta: null,
      ppc: null,
      estado: "borrador",
      trazabilidad: null,
      envios: [],
      creadoPor: "uB",
      creadoEn: "2026-10-14T10:00:00.000Z",
      actualizadoEn: "2026-10-14T10:00:00.000Z",
      revisadoEn: null,
      emitidoEn: null,
      emitidoPor: null,
    },
    "proyectos/p1/asistente_reuniones/r-ajena": {
      id: "r-ajena",
      proyectoId: "p1",
      organizationId: "orgB",
      titulo: "Reunión con otra org",
      fecha: "2026-10-10",
      hora: null,
      lugar: null,
      tipo: "cliente",
      asistentes: [],
      agenda: [],
      agendaGeneradaEn: "2026-10-10T10:00:00.000Z",
      transcripcion: null,
      acta: null,
      ppc: null,
      estado: "borrador",
      trazabilidad: null,
      envios: [],
      creadoPor: "uB",
      creadoEn: "2026-10-10T10:00:00.000Z",
      actualizadoEn: "2026-10-10T10:00:00.000Z",
      revisadoEn: null,
      emitidoEn: null,
      emitidoPor: null,
    },
  };
}

let mem: DbMemoria;
let cuota: ReturnType<typeof crearRepoCuota>;
let llamadasLLM: number;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-14T15:00:00.000Z"));
  mem = crearDbMemoria(datosIniciales());
  holder.db = mem.db;
  cuota = crearRepoCuota();
  setRepositorioUsoParaTests(cuota.repo);
  llamadasLLM = 0;
  setClienteParaTests({
    async generar() {
      llamadasLLM++;
      return { texto: JSON.stringify(SALIDA_IA) };
    },
  });
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockImplementation(
    async (_token: string, proyectoId: string) => {
      if (proyectoId === "p1") {
        return {
          uid: "u1",
          organizationId: "orgA",
          rolAplicacion: "GERENTE_PROYECTO",
        };
      }
      throw new Error(
        "No autorizado: el proyecto pertenece a otra organización.",
      );
    },
  );
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({
    allowed: true,
    remaining: 100,
    resetInMs: 1000,
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  setRepositorioUsoParaTests(null);
  setClienteParaTests(null);
  holder.db = null;
  vi.restoreAllMocks();
});

async function crearReunion(extra: Record<string, unknown> = {}) {
  const r = await res(
    await CREAR(
      req(BASE, {
        method: "POST",
        body: {
          proyectoId: "p1",
          fecha: "2026-10-14",
          tipo: "coordinacion_semanal",
          ...extra,
        },
      }),
    ),
  );
  expect(r.status).toBe(200);
  return (r.body.reunion as { id: string }).id;
}

describe("seguridad, roles, plan y aislamiento (7 rutas)", () => {
  it("sin sesión → 401 en las 7 rutas, sin escrituras", async () => {
    verifyRequestAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
      }),
    });
    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(401);
    expect(
      (
        await CREAR(
          req(BASE, {
            method: "POST",
            body: { proyectoId: "p1", fecha: "2026-10-14", tipo: "cliente" },
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await DETALLE(req(`${BASE}/r1?proyectoId=p1`), ctxParams("r1"))).status,
    ).toBe(401);
    expect(
      (
        await EDITAR(
          req(`${BASE}/r1`, {
            method: "PATCH",
            body: { proyectoId: "p1", titulo: "x" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await BORRAR(
          req(`${BASE}/r1?proyectoId=p1`, { method: "DELETE" }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await ESTADO(
          req(`${BASE}/r1/estado`, {
            method: "POST",
            body: { proyectoId: "p1", estado: "revisado" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await AGENDA(
          req(`${BASE}/r1/agenda`, { method: "POST", body: { proyectoId: "p1" } }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await TRANSCRIBIR(
          req(`${BASE}/r1/transcripcion`, {
            method: "POST",
            body: { proyectoId: "p1", texto: TEXTO },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/r1/acta`, { method: "PUT", body: ACTA_VACIA_BODY }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/r1/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(401);
    expect(mem.escrituras).toHaveLength(0);
  });

  it("rol solo lectura: puede leer lista/detalle pero recibe 403 en todas las escrituras", async () => {
    const id = await crearReunion();
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });

    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(200);
    expect(
      (await DETALLE(req(`${BASE}/${id}?proyectoId=p1`), ctxParams(id))).status,
    ).toBe(200);

    expect(
      (
        await CREAR(
          req(BASE, {
            method: "POST",
            body: { proyectoId: "p1", fecha: "2026-10-14", tipo: "cliente" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await EDITAR(
          req(`${BASE}/${id}`, {
            method: "PATCH",
            body: { proyectoId: "p1", titulo: "Edit" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await BORRAR(
          req(`${BASE}/${id}?proyectoId=p1`, { method: "DELETE" }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await ESTADO(
          req(`${BASE}/${id}/estado`, {
            method: "POST",
            body: { proyectoId: "p1", estado: "revisado" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await AGENDA(
          req(`${BASE}/${id}/agenda`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await TRANSCRIBIR(
          req(`${BASE}/${id}/transcripcion`, {
            method: "POST",
            body: { proyectoId: "p1", texto: TEXTO },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/${id}/acta`, { method: "PUT", body: ACTA_VACIA_BODY }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/${id}/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(403);
  });

  it("rol sin permiso sobre proyectos (RRHH) → 403 en las 7 rutas", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" });
    expect((await LISTAR(req(`${BASE}?proyectoId=p1`))).status).toBe(403);
    expect(
      (await DETALLE(req(`${BASE}/r1?proyectoId=p1`), ctxParams("r1"))).status,
    ).toBe(403);
    expect(
      (
        await ESTADO(
          req(`${BASE}/r1/estado`, {
            method: "POST",
            body: { proyectoId: "p1", estado: "revisado" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await AGENDA(
          req(`${BASE}/r1/agenda`, { method: "POST", body: { proyectoId: "p1" } }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await TRANSCRIBIR(
          req(`${BASE}/r1/transcripcion`, {
            method: "POST",
            body: { proyectoId: "p1", texto: TEXTO },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/r1/acta`, { method: "PUT", body: ACTA_VACIA_BODY }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/r1/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(403);
  });

  it("plan sin IA → 402 en todas las rutas del asistente", async () => {
    getActivePlan.mockResolvedValue("free");
    const l = await res(await LISTAR(req(`${BASE}?proyectoId=p1`)));
    expect(l.status).toBe(402);
    expect(l.body.codigo).toBe("plan_sin_ia");
    expect(
      (
        await AGENDA(
          req(`${BASE}/r1/agenda`, { method: "POST", body: { proyectoId: "p1" } }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(402);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/r1/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams("r1"),
        )
      ).status,
    ).toBe(402);
  });

  it("aislamiento: proyecto ajeno (p2) → 404 y reunión de otra org dentro de p1 no se ve ni se altera", async () => {
    // 1. Proyecto de otra org
    for (const r of [
      await LISTAR(req(`${BASE}?proyectoId=p2`)),
      await CREAR(
        req(BASE, {
          method: "POST",
          body: { proyectoId: "p2", fecha: "2026-10-14", tipo: "cliente" },
        }),
      ),
      await DETALLE(req(`${BASE}/r-p2?proyectoId=p2`), ctxParams("r-p2")),
      await EDITAR(
        req(`${BASE}/r-p2`, {
          method: "PATCH",
          body: { proyectoId: "p2", titulo: "hack" },
        }),
        ctxParams("r-p2"),
      ),
      await BORRAR(
        req(`${BASE}/r-p2?proyectoId=p2`, { method: "DELETE" }),
        ctxParams("r-p2"),
      ),
      await ESTADO(
        req(`${BASE}/r-p2/estado`, {
          method: "POST",
          body: { proyectoId: "p2", estado: "revisado" },
        }),
        ctxParams("r-p2"),
      ),
      await AGENDA(
        req(`${BASE}/r-p2/agenda`, {
          method: "POST",
          body: { proyectoId: "p2" },
        }),
        ctxParams("r-p2"),
      ),
      await TRANSCRIBIR(
        req(`${BASE}/r-p2/transcripcion`, {
          method: "POST",
          body: { proyectoId: "p2", texto: TEXTO },
        }),
        ctxParams("r-p2"),
      ),
      await GUARDAR_ACTA(
        req(`${BASE}/r-p2/acta`, {
          method: "PUT",
          body: { ...ACTA_VACIA_BODY, proyectoId: "p2" },
        }),
        ctxParams("r-p2"),
      ),
      await GENERAR_ACTA(
        req(`${BASE}/r-p2/acta/generar`, {
          method: "POST",
          body: { proyectoId: "p2" },
        }),
        ctxParams("r-p2"),
      ),
    ]) {
      expect(r.status).toBe(404);
    }
    expect(mem.escriturasEn("proyectos/p2")).toHaveLength(0);

    // 2. Documento con organizationId distinto dentro del mismo proyecto
    const lista = await res(await LISTAR(req(`${BASE}?proyectoId=p1`)));
    expect(lista.body.reuniones).toEqual([]);
    expect(
      (await DETALLE(req(`${BASE}/r-ajena?proyectoId=p1`), ctxParams("r-ajena")))
        .status,
    ).toBe(404);
    expect(
      (
        await EDITAR(
          req(`${BASE}/r-ajena`, {
            method: "PATCH",
            body: { proyectoId: "p1", titulo: "pisado" },
          }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await BORRAR(
          req(`${BASE}/r-ajena?proyectoId=p1`, { method: "DELETE" }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await AGENDA(
          req(`${BASE}/r-ajena/agenda`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await TRANSCRIBIR(
          req(`${BASE}/r-ajena/transcripcion`, {
            method: "POST",
            body: { proyectoId: "p1", texto: TEXTO },
          }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/r-ajena/acta`, { method: "PUT", body: ACTA_VACIA_BODY }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/r-ajena/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(mem.docs.get("proyectos/p1/asistente_reuniones/r-ajena")?.titulo).toBe(
      "Reunión con otra org",
    );
  });
});

describe("validación de entrada y JSON/multipart malformado (400)", () => {
  it("rechaza falta de proyectoId, JSON malformado, ids inválidos y campos fuera de esquema", async () => {
    const id = await crearReunion();
    expect((await LISTAR(req(BASE))).status).toBe(400);
    expect((await CREAR(rawReq(BASE, "POST", "application/json", "{mal"))).status).toBe(400);
    expect(
      (
        await CREAR(
          req(BASE, {
            method: "POST",
            body: { proyectoId: "p1", fecha: "2026-02-31", tipo: "cliente" },
          }),
        )
      ).status,
    ).toBe(400);

    // Ids con caracteres inválidos
    expect(
      (await DETALLE(req(`${BASE}/..%2Fmal?proyectoId=p1`), ctxParams("..%2Fmal")))
        .status,
    ).toBe(400);
    expect(
      (
        await EDITAR(
          rawReq(`${BASE}/${id}`, "PATCH", "application/json", "{mal"),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await EDITAR(
          req(`${BASE}/${id}`, {
            method: "PATCH",
            body: { proyectoId: "p1", hora: "25:99" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);

    // Estado, agenda, acta y generar con JSON inválido o esquema inválido
    expect(
      (
        await ESTADO(
          rawReq(`${BASE}/${id}/estado`, "POST", "application/json", "{mal"),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await ESTADO(
          req(`${BASE}/${id}/estado`, {
            method: "POST",
            body: { proyectoId: "p1", estado: "archivado" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await AGENDA(
          rawReq(`${BASE}/${id}/agenda`, "POST", "application/json", "{mal"),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GUARDAR_ACTA(
          rawReq(`${BASE}/${id}/acta`, "PUT", "application/json", "{mal"),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/${id}/acta`, {
            method: "PUT",
            body: {
              ...ACTA_VACIA_BODY,
              riesgos: [
                { descripcion: "x", severidad: "critica", cita: null },
              ],
            },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GENERAR_ACTA(
          rawReq(`${BASE}/${id}/acta/generar`, "POST", "application/json", "{mal"),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/${id}/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1", semana: "no-fecha" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
  });

  it("transcripcion: JSON malformado, multipart malformado, sin archivo y audio → 400 (nunca 500)", async () => {
    const id = await crearReunion();
    expect(
      (
        await TRANSCRIBIR(
          rawReq(
            `${BASE}/${id}/transcripcion?proyectoId=p1`,
            "POST",
            "application/json",
            "{roto",
          ),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);

    // Regresión: multipart/form-data sin boundary válido debe responder 400 y no 500
    const badMultipart = await res(
      await TRANSCRIBIR(
        rawReq(
          `${BASE}/${id}/transcripcion?proyectoId=p1`,
          "POST",
          "multipart/form-data",
          "cuerpo-invalido",
        ),
        ctxParams(id),
      ),
    );
    expect(badMultipart.status).toBe(400);
    expect(badMultipart.body.codigo).toBe("solicitud_invalida");

    // Multipart sin archivo
    const formVacio = new FormData();
    formVacio.set("proyectoId", "p1");
    expect(
      (
        await TRANSCRIBIR(
          req(`${BASE}/${id}/transcripcion`, { method: "POST", form: formVacio }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);

    // Archivo de audio rechazado con mensaje explícito
    const formAudio = new FormData();
    formAudio.set("proyectoId", "p1");
    formAudio.set(
      "file",
      new File([new Uint8Array(8)], "audio.mp3", { type: "audio/mpeg" }),
    );
    const audio = await res(
      await TRANSCRIBIR(
        req(`${BASE}/${id}/transcripcion`, { method: "POST", form: formAudio }),
        ctxParams(id),
      ),
    );
    expect(audio.status).toBe(400);
    expect(audio.body.error).toMatch(/no transcribe audio/);
  });
});

describe("flujo completo — CRUD, agenda, transcripción, acta y estados", () => {
  it("crear → editar con agenda manual → regenerar agenda conserva lo manual", async () => {
    const id = await crearReunion({ organizationId: "orgB" });
    const det = await res(
      await DETALLE(req(`${BASE}/${id}?proyectoId=p1`), ctxParams(id)),
    );
    expect(det.status).toBe(200);
    expect(det.body.reunion).toMatchObject({
      id,
      organizationId: "orgA",
      estado: "borrador",
    });

    const edit = await res(
      await EDITAR(
        req(`${BASE}/${id}`, {
          method: "PATCH",
          body: {
            proyectoId: "p1",
            titulo: "Coordinación Piso 3",
            hora: "09:30",
            lugar: "Sala de obra",
            asistentes: [
              { nombre: "Pedro Rojas", email: "Pedro@Obra.cl", presente: true },
            ],
            agendaManual: [{ titulo: "Revisar grúa torre" }],
          },
        }),
        ctxParams(id),
      ),
    );
    expect(edit.status).toBe(200);
    expect(edit.body.reunion).toMatchObject({
      titulo: "Coordinación Piso 3",
      hora: "09:30",
      lugar: "Sala de obra",
    });

    const regen = await res(
      await AGENDA(
        req(`${BASE}/${id}/agenda`, {
          method: "POST",
          body: { proyectoId: "p1" },
        }),
        ctxParams(id),
      ),
    );
    expect(regen.status).toBe(200);
    const agenda = (regen.body.reunion as { agenda: { tipo: string; titulo: string }[] })
      .agenda;
    expect(agenda.some((i) => i.tipo === "manual" && i.titulo === "Revisar grúa torre")).toBe(
      true,
    );
    expect(agenda.some((i) => i.tipo === "tarjeta_bloqueada")).toBe(true);
  });

  it("subir transcripción (.txt) → generar acta (cuota + caché) → editar acta (re-verificación) → revisar → emitir", async () => {
    const id = await crearReunion();

    // Sin transcripción, generar falla 400 sin gastar cuota
    expect(
      (
        await GENERAR_ACTA(
          req(`${BASE}/${id}/acta/generar`, {
            method: "POST",
            body: { proyectoId: "p1" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(cuota.total()).toBe(0);

    // Subir .txt
    const form = new FormData();
    form.set("proyectoId", "p1");
    form.set("file", new File([TEXTO], "reunion.txt", { type: "text/plain" }));
    const up = await res(
      await TRANSCRIBIR(
        req(`${BASE}/${id}/transcripcion`, { method: "POST", form }),
        ctxParams(id),
      ),
    );
    expect(up.status).toBe(200);
    expect(up.body.reunion).toMatchObject({
      transcripcion: { formato: "txt", nombreArchivo: "reunion.txt", segmentos: 2 },
    });

    // Generar acta con IA: 1 consulta y citas verificadas
    const gen1 = await res(
      await GENERAR_ACTA(
        req(`${BASE}/${id}/acta/generar`, {
          method: "POST",
          body: { proyectoId: "p1" },
        }),
        ctxParams(id),
      ),
    );
    expect(gen1.status).toBe(200);
    expect(gen1.body.desdeCache).toBe(false);
    expect(llamadasLLM).toBe(1);
    expect(cuota.total()).toBe(1);
    expect(cuota.claves()[0]).toMatch(/^orgA\//);

    // Repetir con las mismas entradas → caché sin gastar cuota
    const gen2 = await res(
      await GENERAR_ACTA(
        req(`${BASE}/${id}/acta/generar`, {
          method: "POST",
          body: { proyectoId: "p1" },
        }),
        ctxParams(id),
      ),
    );
    expect(gen2.status).toBe(200);
    expect(gen2.body.desdeCache).toBe(true);
    expect(llamadasLLM).toBe(1);
    expect(cuota.total()).toBe(1);

    // Editar acta: el servidor re-verifica citas (no confía en verificada:true del cliente)
    const editActa = await res(
      await GUARDAR_ACTA(
        req(`${BASE}/${id}/acta`, {
          method: "PUT",
          body: {
            proyectoId: "p1",
            asistentes: [],
            acuerdos: [
              {
                id: "ac1",
                descripcion: "Acuerdo inventado",
                cita: {
                  segmento: 1,
                  cita: "esta frase jamas existio en la reunion",
                  verificada: true,
                },
              },
            ],
            compromisos: [
              {
                id: "c1",
                descripcion: "Entregar planos de enfierradura",
                responsable: "Lucía Vera",
                plazoTexto: "el viernes",
                fechaCompromiso: "2026-10-16",
                cita: {
                  segmento: 2,
                  cita: "entregar los planos de enfierradura el viernes sin falta",
                },
              },
            ],
            riesgos: [],
            causasPropuestas: [],
            noEncontrado: [],
          },
        }),
        ctxParams(id),
      ),
    );
    expect(editActa.status).toBe(200);
    const actaGuardada = (
      editActa.body.reunion as {
        acta: {
          editadaPorPersona: boolean;
          acuerdos: { cita: { verificada: boolean } }[];
          compromisos: { cita: { verificada: boolean } }[];
        };
      }
    ).acta;
    expect(actaGuardada.editadaPorPersona).toBe(true);
    expect(actaGuardada.acuerdos[0].cita.verificada).toBe(false);
    expect(actaGuardada.compromisos[0].cita.verificada).toBe(true);

    // Estado: revisar exige confirmar cita no verificada
    expect(
      (
        await ESTADO(
          req(`${BASE}/${id}/estado`, {
            method: "POST",
            body: { proyectoId: "p1", estado: "revisado" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);

    const rev = await res(
      await ESTADO(
        req(`${BASE}/${id}/estado`, {
          method: "POST",
          body: {
            proyectoId: "p1",
            estado: "revisado",
            confirmarNoVerificadas: true,
          },
        }),
        ctxParams(id),
      ),
    );
    expect(rev.status).toBe(200);
    expect(rev.body.reunion).toMatchObject({ estado: "revisado" });
    // Al revisar, se sincronizó el compromiso del acta
    expect(mem.docs.has(`proyectos/p1/asistente_compromisos/${id}_c1`)).toBe(
      true,
    );

    // Emitir es final: no se puede volver a editar, regenerar agenda ni borrar
    const em = await res(
      await ESTADO(
        req(`${BASE}/${id}/estado`, {
          method: "POST",
          body: { proyectoId: "p1", estado: "emitido" },
        }),
        ctxParams(id),
      ),
    );
    expect(em.status).toBe(200);
    expect(em.body.reunion).toMatchObject({ estado: "emitido", emitidoPor: "u1" });
    expect(
      (
        await EDITAR(
          req(`${BASE}/${id}`, {
            method: "PATCH",
            body: { proyectoId: "p1", titulo: "Otro" },
          }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GUARDAR_ACTA(
          req(`${BASE}/${id}/acta`, { method: "PUT", body: ACTA_VACIA_BODY }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await BORRAR(
          req(`${BASE}/${id}?proyectoId=p1`, { method: "DELETE" }),
          ctxParams(id),
        )
      ).status,
    ).toBe(400);
  });

  it("DELETE borra reunión en borrador y sus segmentos; falla LLM reembolsa cuota y cuota agotada → 429", async () => {
    const id = await crearReunion();
    await TRANSCRIBIR(
      req(`${BASE}/${id}/transcripcion`, {
        method: "POST",
        body: { proyectoId: "p1", texto: TEXTO },
      }),
      ctxParams(id),
    );

    // Falla LLM → 502 sin filtrar detalles y devuelve cuota
    setClienteParaTests({
      async generar() {
        throw new Error("detalle-interno-secreto");
      },
    });
    const fallo = await res(
      await GENERAR_ACTA(
        req(`${BASE}/${id}/acta/generar`, {
          method: "POST",
          body: { proyectoId: "p1" },
        }),
        ctxParams(id),
      ),
    );
    expect(fallo.status).toBe(502);
    expect(JSON.stringify(fallo.body)).not.toContain("detalle-interno-secreto");
    expect(cuota.total()).toBe(0);

    // Cuota agotada → 429
    cuota.usado.set(`orgA/${claveMes()}`, 500);
    const agotada = await res(
      await GENERAR_ACTA(
        req(`${BASE}/${id}/acta/generar`, {
          method: "POST",
          body: { proyectoId: "p1" },
        }),
        ctxParams(id),
      ),
    );
    expect(agotada.status).toBe(429);

    // Borrar en borrador limpia documento y segmentos
    const del = await res(
      await BORRAR(
        req(`${BASE}/${id}?proyectoId=p1`, { method: "DELETE" }),
        ctxParams(id),
      ),
    );
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ ok: true });
    expect(mem.docs.has(`proyectos/p1/asistente_reuniones/${id}`)).toBe(false);
    expect(
      mem.docs.has(
        `proyectos/p1/asistente_reuniones/${id}/transcripcion/segmentos`,
      ),
    ).toBe(false);
  });
});
