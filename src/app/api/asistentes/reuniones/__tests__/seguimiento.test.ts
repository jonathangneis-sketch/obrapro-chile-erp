/**
 * Rutas `/api/asistentes/reuniones/**` (parte 2 de 2):
 *  - `[reunionId]/correo/route.ts` (GET)
 *  - `[reunionId]/correo/enviar/route.ts` (POST)
 *  - `[reunionId]/pdf/route.ts` (GET)
 *  - `[reunionId]/ppc/route.ts` (GET, POST)
 *  - `compromisos/route.ts` (GET, POST)
 *  - `compromisos/[compromisoId]/route.ts` (PATCH, DELETE)
 *
 * Usa `servicioReunionesReal` + `ReunionesAdminRepository` reales respaldados
 * por `dbMemoria`, con auth/plan/rate-limit y transporte de correo simulados.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const {
  verifyRequestAuth,
  assertAccesoProyecto,
  getActivePlan,
  checkRateLimit,
  enviarPorResend,
  holder,
} = vi.hoisted(() => ({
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
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend,
  remitente: () => "ObraPro <notificaciones@obrapro.cl>",
}));

import { GET as BORRADOR_CORREO } from "../[reunionId]/correo/route";
import { POST as ENVIAR_CORREO } from "../[reunionId]/correo/enviar/route";
import { GET as GET_PDF } from "../[reunionId]/pdf/route";
import { GET as GET_PPC, POST as POST_PPC } from "../[reunionId]/ppc/route";
import {
  GET as LISTAR_COMPROMISOS,
  POST as CREAR_COMPROMISO,
} from "../compromisos/route";
import {
  DELETE as BORRAR_COMPROMISO,
  PATCH as EDITAR_COMPROMISO,
} from "../compromisos/[compromisoId]/route";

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

function req(url: string, init: { method?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { ...H };
  let body: BodyInit | undefined;
  if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  return new Request(url, { method: init.method ?? "GET", headers, body });
}

function rawJsonReq(url: string, method: string, raw: string) {
  return new Request(url, {
    method,
    headers: { ...H, "content-type": "application/json" },
    body: raw,
  });
}

const ctxReunion = (reunionId: string) => ({
  params: Promise.resolve({ reunionId }),
});
const ctxCompromiso = (compromisoId: string) => ({
  params: Promise.resolve({ compromisoId }),
});

const res = async (r: Response) => ({
  status: r.status,
  body: (await r.json()) as Record<string, unknown>,
});

const ACTA_BASE = {
  asistentes: [
    { id: "as1", nombre: "Pedro Rojas", rol: "Residente", cita: null },
  ],
  acuerdos: [
    {
      id: "ac1",
      descripcion: "Adelantar hormigonado al martes",
      cita: {
        segmento: 1,
        cita: "adelantar el hormigonado",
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
        cita: "entregar los planos de enfierradura",
        verificada: true,
      },
    },
  ],
  riesgos: [],
  causasPropuestas: [],
  noEncontrado: [],
  generadaConIA: true,
  editadaPorPersona: false,
};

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
    asistentes: [
      { nombre: "Lucía Vera", email: "lucia@obra.cl", presente: true },
    ],
    agenda: [],
    agendaGeneradaEn: "2026-10-14T10:00:00.000Z",
    transcripcion: {
      formato: "pegado",
      segmentos: 2,
      caracteres: 120,
      hablantes: ["Pedro Rojas", "Lucía Vera"],
      hash: "a".repeat(64),
      cargadaEn: "2026-10-14T11:00:00.000Z",
      cargadaPor: "u1",
      advertencias: [],
    },
    acta: ACTA_BASE,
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

function datosIniciales() {
  return {
    "proyectos/p1": { organizationId: "orgA", nombre: "Edificio Alameda" },
    "organizaciones/orgA": { razonSocial: "Constructora Demo SpA" },
    "proyectos/p1/asistente_reuniones/r1": reunionDoc(),
    "proyectos/p1/asistente_reuniones/r-borrador": reunionDoc({
      id: "r-borrador",
      estado: "borrador",
      revisadoEn: null,
    }),
    "proyectos/p1/asistente_reuniones/r-sin-acta": reunionDoc({
      id: "r-sin-acta",
      estado: "borrador",
      acta: null,
      revisadoEn: null,
    }),
    "proyectos/p1/asistente_reuniones/r-ajena": reunionDoc({
      id: "r-ajena",
      organizationId: "orgB",
    }),
    "proyectos/p1/asistente_reuniones/r1/transcripcion/segmentos": {
      segmentos: [
        { n: 1, hablante: "Pedro Rojas", texto: "Acordamos adelantar el hormigonado." },
        { n: 2, hablante: "Lucía Vera", texto: "Voy a entregar los planos de enfierradura." },
      ],
    },
    // Semana del 5 al 11 de octubre (revisada en reunión del miércoles 14)
    "proyectos/p1/plan_semanal/t-ok": {
      nombreTarea: "Excavación eje A",
      estado: "TERMINADA",
      fechaFinPropuesta: "2026-10-07",
      restricciones: [],
    },
    "proyectos/p1/plan_semanal/t-mold": {
      nombreTarea: "Moldaje losa piso 2",
      estado: "EN_CURSO",
      fechaFinPropuesta: "2026-10-08",
      restricciones: ["Material atrasado"],
    },
    "proyectos/p1/plan_semanal/t-perm": {
      nombreTarea: "Conexión empalme provisorio",
      estado: "BLOQUEADA",
      fechaFinPropuesta: "2026-10-09",
      restricciones: ["Falta VB ITO"],
    },
    "proyectos/p1/asistente_compromisos/r1_c1": {
      id: "r1_c1",
      reunionId: "r1",
      descripcion: "Entregar planos de enfierradura",
      responsable: "Lucía Vera",
      fechaCompromiso: "2026-10-16",
      estado: "abierto",
      cumplidoEn: null,
      cumplidoPor: null,
      nota: null,
      origen: "acta",
      actaItemId: "c1",
      cita: null,
      creadoPor: "u1",
      creadoEn: "2026-10-14T11:30:00.000Z",
      actualizadoEn: "2026-10-14T11:30:00.000Z",
    },
    "proyectos/p2": { organizationId: "orgB", nombre: "Obra Ajena" },
    "proyectos/p2/asistente_reuniones/r-p2": reunionDoc({
      id: "r-p2",
      proyectoId: "p2",
      organizationId: "orgB",
    }),
    "proyectos/p2/asistente_compromisos/c-p2": {
      id: "c-p2",
      reunionId: "r-p2",
      descripcion: "Compromiso ajeno",
      responsable: "Otro",
      fechaCompromiso: "2026-10-16",
      estado: "abierto",
      cumplidoEn: null,
      cumplidoPor: null,
      nota: null,
      origen: "manual",
      actaItemId: null,
      cita: null,
      creadoPor: "uB",
      creadoEn: "2026-10-14T10:00:00.000Z",
      actualizadoEn: "2026-10-14T10:00:00.000Z",
    },
  };
}

let mem: DbMemoria;
let resendPrevio: string | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-14T15:00:00.000Z"));
  resendPrevio = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "re_test_key";
  mem = crearDbMemoria(datosIniciales());
  holder.db = mem.db;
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
  enviarPorResend.mockResolvedValue({ ok: true, messageId: "msg-1" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  if (resendPrevio === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = resendPrevio;
  holder.db = null;
  vi.restoreAllMocks();
});

describe("seguridad, roles, plan y aislamiento (6 rutas)", () => {
  it("sin sesión → 401 en las 6 rutas, sin escrituras ni correos", async () => {
    verifyRequestAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
      }),
    });
    expect(
      (await BORRADOR_CORREO(req(`${BASE}/r1/correo?proyectoId=p1`), ctxReunion("r1")))
        .status,
    ).toBe(401);
    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r1/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["a@b.cl"],
              asunto: "Acta",
              cuerpo: "Detalle",
              confirmado: true,
            },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (await GET_PDF(req(`${BASE}/r1/pdf?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(401);
    expect(
      (await GET_PPC(req(`${BASE}/r1/ppc?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(401);
    expect(
      (
        await POST_PPC(
          req(`${BASE}/r1/ppc`, {
            method: "POST",
            body: { proyectoId: "p1", semana: "2026-10-08", causas: [] },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(401);
    expect((await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1`))).status).toBe(
      401,
    );
    expect(
      (
        await CREAR_COMPROMISO(
          req(`${BASE}/compromisos`, {
            method: "POST",
            body: { proyectoId: "p1", descripcion: "x", responsable: "y" },
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await EDITAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1`, {
            method: "PATCH",
            body: { proyectoId: "p1", estado: "cumplido" },
          }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await BORRAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1?proyectoId=p1`, { method: "DELETE" }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(401);
    expect(mem.escrituras).toHaveLength(0);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it("rol solo lectura: puede leer correo/pdf/ppc/compromisos, pero recibe 403 en escrituras", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect(
      (await BORRADOR_CORREO(req(`${BASE}/r1/correo?proyectoId=p1`), ctxReunion("r1")))
        .status,
    ).toBe(200);
    expect(
      (await GET_PPC(req(`${BASE}/r1/ppc?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(200);
    expect(
      (await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1`))).status,
    ).toBe(200);
    expect(
      (await GET_PDF(req(`${BASE}/r1/pdf?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(200);

    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r1/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["a@b.cl"],
              asunto: "Acta",
              cuerpo: "Detalle",
              confirmado: true,
            },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await POST_PPC(
          req(`${BASE}/r1/ppc`, {
            method: "POST",
            body: { proyectoId: "p1", semana: "2026-10-08", causas: [] },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await CREAR_COMPROMISO(
          req(`${BASE}/compromisos`, {
            method: "POST",
            body: { proyectoId: "p1", descripcion: "x", responsable: "y" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await EDITAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1`, {
            method: "PATCH",
            body: { proyectoId: "p1", estado: "cumplido" },
          }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await BORRAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1?proyectoId=p1`, { method: "DELETE" }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(403);
  }, 60_000);

  it("rol sin permiso sobre proyectos (RRHH) → 403 y plan sin IA → 402 en las 6 rutas", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" });
    expect(
      (await BORRADOR_CORREO(req(`${BASE}/r1/correo?proyectoId=p1`), ctxReunion("r1")))
        .status,
    ).toBe(403);
    expect(
      (await GET_PDF(req(`${BASE}/r1/pdf?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(403);
    expect(
      (await GET_PPC(req(`${BASE}/r1/ppc?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(403);
    expect(
      (await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1`))).status,
    ).toBe(403);
    expect(
      (
        await EDITAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1`, {
            method: "PATCH",
            body: { proyectoId: "p1", estado: "cumplido" },
          }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(403);

    verifyRequestAuth.mockResolvedValue(AUTH_OK);
    getActivePlan.mockResolvedValue("free");
    expect(
      (await BORRADOR_CORREO(req(`${BASE}/r1/correo?proyectoId=p1`), ctxReunion("r1")))
        .status,
    ).toBe(402);
    expect(
      (await GET_PDF(req(`${BASE}/r1/pdf?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(402);
    expect(
      (await GET_PPC(req(`${BASE}/r1/ppc?proyectoId=p1`), ctxReunion("r1"))).status,
    ).toBe(402);
    expect(
      (await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1`))).status,
    ).toBe(402);
  });

  it("aislamiento multi-tenant: proyecto p2 y reunión r-ajena → 404 y nunca alteran datos de orgB", async () => {
    for (const r of [
      await BORRADOR_CORREO(req(`${BASE}/r-p2/correo?proyectoId=p2`), ctxReunion("r-p2")),
      await ENVIAR_CORREO(
        req(`${BASE}/r-p2/correo/enviar`, {
          method: "POST",
          body: {
            proyectoId: "p2",
            destinatarios: ["a@b.cl"],
            asunto: "x",
            cuerpo: "y",
            confirmado: true,
          },
        }),
        ctxReunion("r-p2"),
      ),
      await GET_PDF(req(`${BASE}/r-p2/pdf?proyectoId=p2`), ctxReunion("r-p2")),
      await GET_PPC(req(`${BASE}/r-p2/ppc?proyectoId=p2`), ctxReunion("r-p2")),
      await POST_PPC(
        req(`${BASE}/r-p2/ppc`, {
          method: "POST",
          body: { proyectoId: "p2", semana: "2026-10-08", causas: [] },
        }),
        ctxReunion("r-p2"),
      ),
      await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p2`)),
      await CREAR_COMPROMISO(
        req(`${BASE}/compromisos`, {
          method: "POST",
          body: { proyectoId: "p2", descripcion: "x", responsable: "y" },
        }),
      ),
      await EDITAR_COMPROMISO(
        req(`${BASE}/compromisos/c-p2`, {
          method: "PATCH",
          body: { proyectoId: "p2", estado: "cumplido" },
        }),
        ctxCompromiso("c-p2"),
      ),
      await BORRAR_COMPROMISO(
        req(`${BASE}/compromisos/c-p2?proyectoId=p2`, { method: "DELETE" }),
        ctxCompromiso("c-p2"),
      ),
    ]) {
      expect(r.status).toBe(404);
    }
    expect(mem.escriturasEn("proyectos/p2")).toHaveLength(0);

    // Reunión de otra organización dentro de p1
    expect(
      (await BORRADOR_CORREO(req(`${BASE}/r-ajena/correo?proyectoId=p1`), ctxReunion("r-ajena")))
        .status,
    ).toBe(404);
    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r-ajena/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["a@b.cl"],
              asunto: "x",
              cuerpo: "y",
              confirmado: true,
            },
          }),
          ctxReunion("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (await GET_PDF(req(`${BASE}/r-ajena/pdf?proyectoId=p1`), ctxReunion("r-ajena"))).status,
    ).toBe(404);
    expect(
      (await GET_PPC(req(`${BASE}/r-ajena/ppc?proyectoId=p1`), ctxReunion("r-ajena"))).status,
    ).toBe(404);
    expect(
      (
        await POST_PPC(
          req(`${BASE}/r-ajena/ppc`, {
            method: "POST",
            body: { proyectoId: "p1", semana: "2026-10-08", causas: [] },
          }),
          ctxReunion("r-ajena"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await CREAR_COMPROMISO(
          req(`${BASE}/compromisos`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              reunionId: "r-ajena",
              descripcion: "x",
              responsable: "y",
            },
          }),
        )
      ).status,
    ).toBe(404);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });
});

describe("correo y envío (/correo y /correo/enviar)", () => {
  it("GET /correo arma borrador desde el acta sin enviar correo; sin acta → 400", async () => {
    const ok = await res(
      await BORRADOR_CORREO(req(`${BASE}/r1/correo?proyectoId=p1`), ctxReunion("r1")),
    );
    expect(ok.status).toBe(200);
    expect(ok.body.asunto).toContain("Edificio Alameda");
    expect(ok.body.cuerpo).toContain("Entregar planos de enfierradura");
    expect(ok.body.destinatariosSugeridos).toContain("lucia@obra.cl");
    expect(enviarPorResend).not.toHaveBeenCalled();

    expect(
      (
        await BORRADOR_CORREO(
          req(`${BASE}/r-sin-acta/correo?proyectoId=p1`),
          ctxReunion("r-sin-acta"),
        )
      ).status,
    ).toBe(400);
  });

  it("POST /correo/enviar valida JSON, confirmado:true, correos válidos y acta revisada", async () => {
    expect(
      (
        await ENVIAR_CORREO(
          rawJsonReq(`${BASE}/r1/correo/enviar`, "POST", "{roto"),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);
    // Sin confirmado:true
    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r1/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["a@b.cl"],
              asunto: "Acta",
              cuerpo: "Texto",
              confirmado: false,
            },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);
    // Correo inválido
    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r1/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["no-es-correo"],
              asunto: "Acta",
              cuerpo: "Texto",
              confirmado: true,
            },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);
    // Reunión todavía en borrador
    expect(
      (
        await ENVIAR_CORREO(
          req(`${BASE}/r-borrador/correo/enviar`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              destinatarios: ["a@b.cl"],
              asunto: "Acta",
              cuerpo: "Texto",
              confirmado: true,
            },
          }),
          ctxReunion("r-borrador"),
        )
      ).status,
    ).toBe(400);
    expect(enviarPorResend).not.toHaveBeenCalled();
  });

  it("POST /correo/enviar envía, deduplica destinatarios y registra el envío; si falla proveedor → 503 sin registrar", async () => {
    // Falla proveedor → 503 y no guarda envío
    enviarPorResend.mockResolvedValueOnce({ ok: false, error: "Rechazado" });
    const fallo = await res(
      await ENVIAR_CORREO(
        req(`${BASE}/r1/correo/enviar`, {
          method: "POST",
          body: {
            proyectoId: "p1",
            destinatarios: ["lucia@obra.cl"],
            asunto: "Seguimiento",
            cuerpo: "Resumen de reunión",
            confirmado: true,
          },
        }),
        ctxReunion("r1"),
      ),
    );
    expect(fallo.status).toBe(503);
    expect(
      (mem.docs.get("proyectos/p1/asistente_reuniones/r1")?.envios as unknown[])
        .length,
    ).toBe(0);

    // Éxito → 200, deduplica y registra envío
    const ok = await res(
      await ENVIAR_CORREO(
        req(`${BASE}/r1/correo/enviar`, {
          method: "POST",
          body: {
            proyectoId: "p1",
            destinatarios: ["Lucia@Obra.cl", "lucia@obra.cl", "pedro@obra.cl"],
            asunto: "Seguimiento",
            cuerpo: "Resumen de reunión",
            confirmado: true,
          },
        }),
        ctxReunion("r1"),
      ),
    );
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);
    expect(enviarPorResend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["lucia@obra.cl", "pedro@obra.cl"],
        subject: "Seguimiento",
      }),
      expect.objectContaining({ evento: "acta_reunion" }),
    );
    const envios = (ok.body.reunion as { envios: { destinatarios: string[] }[] })
      .envios;
    expect(envios).toHaveLength(1);
    expect(envios[0].destinatarios).toEqual(["lucia@obra.cl", "pedro@obra.cl"]);
  });
});

describe("PDF del acta (/pdf)", () => {
  it("genera PDF real con cabecera segura y rechaza reunión sin acta (400)", async () => {
    const r = await GET_PDF(req(`${BASE}/r1/pdf?proyectoId=p1`), ctxReunion("r1"));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("content-disposition")).toContain(
      "Acta_2026-10-14_Coordinacion_semanal.pdf",
    );
    expect(r.headers.get("cache-control")).toContain("no-store");
    const bytes = new Uint8Array(await r.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");

    expect(
      (
        await GET_PDF(
          req(`${BASE}/r-sin-acta/pdf?proyectoId=p1`),
          ctxReunion("r-sin-acta"),
        )
      ).status,
    ).toBe(400);
  }, 60_000);
});

describe("PPC semanal (/ppc)", () => {
  it("GET valida semana, calcula PPC en vivo y POST congela foto + Pareto descartando tarjetas cumplidas/falsas", async () => {
    expect(
      (
        await GET_PPC(
          req(`${BASE}/r1/ppc?proyectoId=p1&semana=no-fecha`),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST_PPC(
          rawJsonReq(`${BASE}/r1/ppc`, "POST", "{mal"),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST_PPC(
          req(`${BASE}/r1/ppc`, {
            method: "POST",
            body: {
              proyectoId: "p1",
              semana: "2026-10-08",
              causas: [{ tarjetaId: "t-mold", causa: "inexistente" }],
            },
          }),
          ctxReunion("r1"),
        )
      ).status,
    ).toBe(400);

    const vivo = await res(
      await GET_PPC(req(`${BASE}/r1/ppc?proyectoId=p1`), ctxReunion("r1")),
    );
    expect(vivo.status).toBe(200);
    expect(vivo.body.calculo).toMatchObject({
      planificadas: 3,
      cumplidas: 1,
      ppc: 33.3,
    });
    expect(vivo.body.confirmado).toBeNull();

    const conf = await res(
      await POST_PPC(
        req(`${BASE}/r1/ppc`, {
          method: "POST",
          body: {
            proyectoId: "p1",
            semana: "2026-10-08",
            causas: [
              { tarjetaId: "t-mold", causa: "materiales", origen: "ia" },
              { tarjetaId: "t-perm", causa: "permisos", nota: "Falta VB ITO" },
              { tarjetaId: "t-ok", causa: "clima" },
              { tarjetaId: "t-fantasma", causa: "equipos" },
            ],
          },
        }),
        ctxReunion("r1"),
      ),
    );
    expect(conf.status).toBe(200);
    expect(conf.body.reunion).toMatchObject({
      ppc: { planificadas: 3, cumplidas: 1, ppc: 33.3, confirmadoPor: "u1" },
    });
    expect(
      (conf.body.descartadas as { tarjetaId: string }[]).map((d) => d.tarjetaId),
    ).toEqual(["t-ok", "t-fantasma"]);

    // Cambiar tarjetas en plan_semanal después no altera el PPC confirmado
    mem.docs.set("proyectos/p1/plan_semanal/t-mold", {
      nombreTarea: "Moldaje losa piso 2",
      estado: "TERMINADA",
      fechaFinPropuesta: "2026-10-08",
      restricciones: [],
    });
    const trasCambio = await res(
      await GET_PPC(
        req(`${BASE}/r1/ppc?proyectoId=p1&semana=2026-10-08`),
        ctxReunion("r1"),
      ),
    );
    expect((trasCambio.body.calculo as { ppc: number }).ppc).toBe(66.7);
    expect((trasCambio.body.confirmado as { ppc: number }).ppc).toBe(33.3);
  });
});

describe("compromisos (/compromisos y /compromisos/[compromisoId])", () => {
  it("valida filtros, JSON malformado y rechaza borrar compromisos provenientes del acta", async () => {
    expect(
      (await LISTAR_COMPROMISOS(req(`${BASE}/compromisos?proyectoId=p1&estado=raro`)))
        .status,
    ).toBe(400);
    expect(
      (
        await LISTAR_COMPROMISOS(
          req(`${BASE}/compromisos?proyectoId=p1&reunionId=..%2Fmal`),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await CREAR_COMPROMISO(
          rawJsonReq(`${BASE}/compromisos`, "POST", "{mal"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await CREAR_COMPROMISO(
          req(`${BASE}/compromisos`, {
            method: "POST",
            body: { proyectoId: "p1", descripcion: "", responsable: "Ana" },
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await EDITAR_COMPROMISO(
          rawJsonReq(`${BASE}/compromisos/r1_c1`, "PATCH", "{mal"),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await EDITAR_COMPROMISO(
          req(`${BASE}/compromisos/r1_c1`, {
            method: "PATCH",
            body: { proyectoId: "p1", estado: "vencido" },
          }),
          ctxCompromiso("r1_c1"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await BORRAR_COMPROMISO(
          req(`${BASE}/compromisos/..%2Fmal?proyectoId=p1`, { method: "DELETE" }),
          ctxCompromiso("..%2Fmal"),
        )
      ).status,
    ).toBe(400);

    // Compromiso de origen "acta" no se borra a mano
    const delActa = await res(
      await BORRAR_COMPROMISO(
        req(`${BASE}/compromisos/r1_c1?proyectoId=p1`, { method: "DELETE" }),
        ctxCompromiso("r1_c1"),
      ),
    );
    expect(delActa.status).toBe(400);
    expect(delActa.body.error).toMatch(/acta/);
  });

  it("flujo manual: crear vencido → filtrar → cumplir → reabrir → eliminar; inexistente → 404", async () => {
    const creado = await res(
      await CREAR_COMPROMISO(
        req(`${BASE}/compromisos`, {
          method: "POST",
          body: {
            proyectoId: "p1",
            reunionId: "r1",
            descripcion: "Pedir cotización de grúa",
            responsable: "Ana Soto",
            fechaCompromiso: "2026-10-10",
            nota: "Urgente",
          },
        }),
      ),
    );
    expect(creado.status).toBe(200);
    const comp = creado.body.compromiso as {
      id: string;
      estado: string;
      estadoEfectivo: string;
      diasAtraso: number;
      origen: string;
    };
    expect(comp).toMatchObject({
      estado: "abierto",
      estadoEfectivo: "vencido",
      diasAtraso: 4,
      origen: "manual",
    });

    // Filtrar por estado=vencido
    const vencidos = await res(
      await LISTAR_COMPROMISOS(
        req(`${BASE}/compromisos?proyectoId=p1&estado=vencido&reunionId=r1`),
      ),
    );
    expect(vencidos.status).toBe(200);
    expect(vencidos.body.compromisos).toHaveLength(1);
    expect(vencidos.body.resumen).toEqual({
      abierto: 1,
      cumplido: 0,
      vencido: 1,
    });

    // Cumplir
    const cumplido = await res(
      await EDITAR_COMPROMISO(
        req(`${BASE}/compromisos/${comp.id}`, {
          method: "PATCH",
          body: { proyectoId: "p1", estado: "cumplido", nota: "Cotizado" },
        }),
        ctxCompromiso(comp.id),
      ),
    );
    expect(cumplido.status).toBe(200);
    expect(cumplido.body.compromiso).toMatchObject({
      estadoEfectivo: "cumplido",
      cumplidoPor: "u1",
      nota: "Cotizado",
    });

    // Reabrir
    const reabierto = await res(
      await EDITAR_COMPROMISO(
        req(`${BASE}/compromisos/${comp.id}`, {
          method: "PATCH",
          body: { proyectoId: "p1", estado: "abierto" },
        }),
        ctxCompromiso(comp.id),
      ),
    );
    expect(reabierto.status).toBe(200);
    expect(reabierto.body.compromiso).toMatchObject({
      estado: "abierto",
      cumplidoEn: null,
    });

    // Eliminar manual
    const del = await res(
      await BORRAR_COMPROMISO(
        req(`${BASE}/compromisos/${comp.id}?proyectoId=p1`, { method: "DELETE" }),
        ctxCompromiso(comp.id),
      ),
    );
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ ok: true });
    expect(
      mem.docs.has(`proyectos/p1/asistente_compromisos/${comp.id}`),
    ).toBe(false);

    // Inexistente → 404
    expect(
      (
        await EDITAR_COMPROMISO(
          req(`${BASE}/compromisos/no-existe`, {
            method: "PATCH",
            body: { proyectoId: "p1", estado: "cumplido" },
          }),
          ctxCompromiso("no-existe"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await BORRAR_COMPROMISO(
          req(`${BASE}/compromisos/no-existe?proyectoId=p1`, { method: "DELETE" }),
          ctxCompromiso("no-existe"),
        )
      ).status,
    ).toBe(404);
  });
});
