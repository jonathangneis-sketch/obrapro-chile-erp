/**
 * Contrato transversal de las rutas JSON de los asistentes: un cuerpo vacío,
 * no JSON, de otro tipo (null, arreglo, número, texto) o con campos de tipo
 * equivocado responde 400 — nunca 500 — y SIN llegar al handler: no se toca
 * Firestore (el `adminDb` simulado cuenta cada acceso) ni se consume cuota de IA.
 *
 * Complementa a las pruebas por módulo (`contratos/`, `lookahead/`,
 * `reuniones/`, `reporte-semanal/`, `expediente/`), que cubren el flujo y la
 * seguridad de cada una; aquí se fija, en una sola tabla, que NINGUNA ruta
 * con cuerpo JSON se salte la validación.
 *
 * Todo simulado: sin Firestore, sin modelo, sin correo, sin red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, assertAccesoProyecto, getActivePlan, checkRateLimit, adminDb, usoConsumir } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  adminDb: vi.fn(),
  usoConsumir: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth,
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({ assertAccesoProyecto }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit, getClientIp: () => "1.2.3.4" }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb }));

import { setRepositorioUsoParaTests, type RepositorioUso } from "@/lib/ai/asistentes";
import { POST as CONTRATOS_CREAR, PATCH as CONTRATOS_EDITAR } from "../contratos/route";
import { POST as CONTRATOS_ANALIZAR } from "../contratos/analizar/route";
import { POST as EXP_PREGUNTAR } from "../expediente/preguntar/route";
import { POST as EXP_COMPARAR } from "../expediente/comparar/route";
import { POST as LOOK_RESUMEN } from "../lookahead/route";
import { POST as LOOK_SNAPSHOT } from "../lookahead/snapshot/route";
import { POST as LOOK_TARJETAS } from "../lookahead/tarjetas/route";
import { POST as REUNION_CREAR } from "../reuniones/route";
import { PATCH as REUNION_EDITAR } from "../reuniones/[reunionId]/route";
import { POST as REUNION_ESTADO } from "../reuniones/[reunionId]/estado/route";
import { PUT as REUNION_ACTA } from "../reuniones/[reunionId]/acta/route";
import { POST as REUNION_GENERAR } from "../reuniones/[reunionId]/acta/generar/route";
import { POST as REUNION_PPC } from "../reuniones/[reunionId]/ppc/route";
import { POST as REUNION_TRANSCRIPCION } from "../reuniones/[reunionId]/transcripcion/route";
import { POST as COMPROMISO_CREAR } from "../reuniones/compromisos/route";
import { PATCH as COMPROMISO_EDITAR } from "../reuniones/compromisos/[compromisoId]/route";
import { POST as REPORTE_GENERAR, PATCH as REPORTE_EDITAR } from "../reporte-semanal/route";
import { POST as REPORTE_ENVIAR } from "../reporte-semanal/enviar/route";
import { PUT as REPORTE_CONFIG } from "../reporte-semanal/configuracion/route";

const BASE = "http://localhost/api/asistentes";
const H = { Authorization: "Bearer tok-demo" };
const AUTH_OK = { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "ADMIN", payload: {}, error: null };

type Manejador = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
interface Ruta {
  nombre: string;
  metodo: string;
  url: string;
  manejador: unknown;
  /** Cuerpos con el tipo equivocado en algún campo (cada uno debe dar 400). */
  tiposMalos: Array<[string, Record<string, unknown>]>;
}

const RUTAS: Ruta[] = [
  {
    nombre: "contratos POST",
    metodo: "POST",
    url: `${BASE}/contratos`,
    manejador: CONTRATOS_CREAR,
    tiposMalos: [
      ["titulo numérico", { proyectoId: "p1", titulo: 123 }],
      ["titulo vacío", { proyectoId: "p1", titulo: "   " }],
      ["titulo demasiado largo", { proyectoId: "p1", titulo: "x".repeat(161) }],
      ["titulo objeto", { proyectoId: "p1", titulo: { $ne: null } }],
      ["proyectoId objeto", { proyectoId: { $ne: null }, titulo: "Contrato" }],
    ],
  },
  {
    nombre: "contratos PATCH",
    metodo: "PATCH",
    url: `${BASE}/contratos`,
    manejador: CONTRATOS_EDITAR,
    tiposMalos: [
      ["acción desconocida", { proyectoId: "p1", revisionId: "r1", accion: "borrar-todo" }],
      ["estado inventado", { proyectoId: "p1", revisionId: "r1", accion: "estado", estado: "aprobado-por-mi" }],
      ["revisionId numérico", { proyectoId: "p1", revisionId: 5, accion: "titulo", titulo: "x" }],
      ["riesgo sin cambios", { proyectoId: "p1", revisionId: "r1", accion: "riesgo", riesgoId: "x" }],
    ],
  },
  {
    nombre: "contratos analizar POST",
    metodo: "POST",
    url: `${BASE}/contratos/analizar`,
    manejador: CONTRATOS_ANALIZAR,
    tiposMalos: [
      ["sin revisionId", { proyectoId: "p1" }],
      ["revisionId numérico", { proyectoId: "p1", revisionId: 5 }],
      ["forzar como texto", { proyectoId: "p1", revisionId: "r1", forzar: "si" }],
    ],
  },
  {
    nombre: "expediente preguntar POST",
    metodo: "POST",
    url: `${BASE}/expediente/preguntar`,
    manejador: EXP_PREGUNTAR,
    tiposMalos: [
      ["pregunta numérica", { proyectoId: "p1", pregunta: 5 }],
      ["pregunta vacía", { proyectoId: "p1", pregunta: "" }],
      ["pregunta demasiado larga", { proyectoId: "p1", pregunta: "x".repeat(4001) }],
      ["documentoIds como texto", { proyectoId: "p1", pregunta: "hola", documentoIds: "abc" }],
      ["demasiados documentoIds", { proyectoId: "p1", pregunta: "hola", documentoIds: Array.from({ length: 41 }, (_, i) => `d${i}`) }],
    ],
  },
  {
    nombre: "expediente comparar POST",
    metodo: "POST",
    url: `${BASE}/expediente/comparar`,
    manejador: EXP_COMPARAR,
    tiposMalos: [
      ["modo desconocido", { proyectoId: "p1", modo: "todo" }],
      ["modo documentos sin B", { proyectoId: "p1", modo: "documentos", documentoIdA: "a" }],
      ["modo tema con tema numérico", { proyectoId: "p1", modo: "tema", tema: 5 }],
      ["modo tema vacío", { proyectoId: "p1", modo: "tema", tema: "" }],
    ],
  },
  {
    nombre: "lookahead POST (resumen IA)",
    metodo: "POST",
    url: `${BASE}/lookahead`,
    manejador: LOOK_RESUMEN,
    tiposMalos: [
      ["semanas como texto", { proyectoId: "p1", semanas: "4" }],
      ["semanas fuera de rango", { proyectoId: "p1", semanas: 99 }],
      ["semanas decimal", { proyectoId: "p1", semanas: 4.5 }],
      ["regenerar como texto", { proyectoId: "p1", semanas: 4, regenerar: "si" }],
    ],
  },
  {
    nombre: "lookahead snapshot POST",
    metodo: "POST",
    url: `${BASE}/lookahead/snapshot`,
    manejador: LOOK_SNAPSHOT,
    tiposMalos: [
      ["sin semanas", { proyectoId: "p1" }],
      ["resumen con estado inventado", { proyectoId: "p1", semanas: 4, resumen: { texto: "x", accionesSugeridas: [], estado: "publicado" } }],
      ["resumen con acciones como texto", { proyectoId: "p1", semanas: 4, resumen: { texto: "x", accionesSugeridas: "a", estado: "borrador" } }],
    ],
  },
  {
    nombre: "lookahead tarjetas POST",
    metodo: "POST",
    url: `${BASE}/lookahead/tarjetas`,
    manejador: LOOK_TARJETAS,
    tiposMalos: [
      ["selección vacía", { proyectoId: "p1", semanas: 4, seleccion: [] }],
      ["selección como texto", { proyectoId: "p1", semanas: 4, seleccion: "todas" }],
      ["selección con ids numéricos", { proyectoId: "p1", semanas: 4, seleccion: [{ actividadId: 1, restriccionId: 2 }] }],
    ],
  },
  {
    nombre: "reuniones crear POST",
    metodo: "POST",
    url: `${BASE}/reuniones`,
    manejador: REUNION_CREAR,
    tiposMalos: [
      ["fecha inválida", { proyectoId: "p1", fecha: "ayer", tipo: "coordinacion_semanal" }],
      ["tipo inventado", { proyectoId: "p1", fecha: "2026-10-14", tipo: "fiesta" }],
      ["hora inválida", { proyectoId: "p1", fecha: "2026-10-14", tipo: "coordinacion_semanal", hora: "25:99" }],
      ["asistentes como texto", { proyectoId: "p1", fecha: "2026-10-14", tipo: "coordinacion_semanal", asistentes: "todos" }],
      ["asistente sin nombre", { proyectoId: "p1", fecha: "2026-10-14", tipo: "coordinacion_semanal", asistentes: [{ presente: true }] }],
    ],
  },
  {
    nombre: "reuniones editar PATCH",
    metodo: "PATCH",
    url: `${BASE}/reuniones/r1`,
    manejador: REUNION_EDITAR,
    tiposMalos: [
      ["titulo numérico", { proyectoId: "p1", titulo: 5 }],
      ["tipo inventado", { proyectoId: "p1", tipo: "fiesta" }],
      ["agendaManual como texto", { proyectoId: "p1", agendaManual: "x" }],
      ["más de 60 asistentes", { proyectoId: "p1", asistentes: Array.from({ length: 61 }, (_, i) => ({ nombre: `Persona ${i}`, presente: true })) }],
    ],
  },
  {
    nombre: "reuniones estado POST",
    metodo: "POST",
    url: `${BASE}/reuniones/r1/estado`,
    manejador: REUNION_ESTADO,
    tiposMalos: [
      ["estado inventado", { proyectoId: "p1", estado: "aprobado" }],
      ["estado numérico", { proyectoId: "p1", estado: 1 }],
      ["confirmarNoVerificadas como texto", { proyectoId: "p1", estado: "revisado", confirmarNoVerificadas: "si" }],
    ],
  },
  {
    nombre: "reuniones acta PUT",
    metodo: "PUT",
    url: `${BASE}/reuniones/r1/acta`,
    manejador: REUNION_ACTA,
    tiposMalos: [
      ["acuerdos como texto", { proyectoId: "p1", acuerdos: "todo ok" }],
      ["compromisos como número", { proyectoId: "p1", compromisos: 5 }],
    ],
  },
  {
    nombre: "reuniones acta generar POST",
    metodo: "POST",
    url: `${BASE}/reuniones/r1/acta/generar`,
    manejador: REUNION_GENERAR,
    tiposMalos: [
      ["reemplazar como texto", { proyectoId: "p1", reemplazar: "si" }],
      ["semana inválida", { proyectoId: "p1", semana: "la-otra-semana" }],
    ],
  },
  {
    nombre: "reuniones ppc POST",
    metodo: "POST",
    url: `${BASE}/reuniones/r1/ppc`,
    manejador: REUNION_PPC,
    tiposMalos: [
      ["sin semana", { proyectoId: "p1", causas: [] }],
      ["causas como texto", { proyectoId: "p1", semana: "2026-10-08", causas: "ninguna" }],
      ["causa fuera de la taxonomía", { proyectoId: "p1", semana: "2026-10-08", causas: [{ tarjetaId: "t1", causa: "porque-si" }] }],
      ["más de 200 causas", { proyectoId: "p1", semana: "2026-10-08", causas: Array.from({ length: 201 }, (_, i) => ({ tarjetaId: `t${i}`, causa: "porque-si" })) }],
    ],
  },
  {
    nombre: "reuniones transcripcion POST (JSON)",
    metodo: "POST",
    url: `${BASE}/reuniones/r1/transcripcion`,
    manejador: REUNION_TRANSCRIPCION,
    tiposMalos: [
      ["texto numérico", { proyectoId: "p1", texto: 5 }],
      ["texto vacío", { proyectoId: "p1", texto: "" }],
      ["formato inventado", { proyectoId: "p1", texto: "hola", formato: "exe" }],
      ["texto demasiado largo", { proyectoId: "p1", texto: "x".repeat(700_001) }],
    ],
  },
  {
    nombre: "compromisos crear POST",
    metodo: "POST",
    url: `${BASE}/reuniones/compromisos`,
    manejador: COMPROMISO_CREAR,
    tiposMalos: [
      ["sin responsable", { proyectoId: "p1", descripcion: "Entregar planos" }],
      ["descripcion vacía", { proyectoId: "p1", descripcion: "  ", responsable: "Ana" }],
      ["fecha inválida", { proyectoId: "p1", descripcion: "Entregar planos", responsable: "Ana", fechaCompromiso: "pronto" }],
      ["descripcion como objeto", { proyectoId: "p1", descripcion: { a: 1 }, responsable: "Ana" }],
    ],
  },
  {
    nombre: "compromisos editar PATCH",
    metodo: "PATCH",
    url: `${BASE}/reuniones/compromisos/c1`,
    manejador: COMPROMISO_EDITAR,
    tiposMalos: [
      ["estado vencido (solo se calcula)", { proyectoId: "p1", estado: "vencido" }],
      ["estado numérico", { proyectoId: "p1", estado: 1 }],
      ["responsable vacío", { proyectoId: "p1", responsable: "" }],
    ],
  },
  {
    nombre: "reporte-semanal generar POST",
    metodo: "POST",
    url: `${BASE}/reporte-semanal`,
    manejador: REPORTE_GENERAR,
    tiposMalos: [
      ["semana mal formada", { proyectoId: "p1", semana: "2026-42" }],
      ["reemplazar como texto", { proyectoId: "p1", reemplazar: "si" }],
      ["proyectoId numérico", { proyectoId: 1 }],
    ],
  },
  {
    nombre: "reporte-semanal editar PATCH",
    metodo: "PATCH",
    url: `${BASE}/reporte-semanal`,
    manejador: REPORTE_EDITAR,
    tiposMalos: [
      ["clave mal formada", { proyectoId: "p1", clave: "hoy", estado: "revisado" }],
      ["estado inventado", { proyectoId: "p1", clave: "2026-W42", estado: "publicado" }],
      ["resumenTexto numérico", { proyectoId: "p1", clave: "2026-W42", resumenTexto: 5 }],
      ["puntosAtencion como texto", { proyectoId: "p1", clave: "2026-W42", puntosAtencion: "uno" }],
      ["campo no editable (cifras)", { proyectoId: "p1", clave: "2026-W42", cifras: {} }],
    ],
  },
  {
    nombre: "reporte-semanal enviar POST",
    metodo: "POST",
    url: `${BASE}/reporte-semanal/enviar`,
    manejador: REPORTE_ENVIAR,
    tiposMalos: [
      ["clave mal formada", { proyectoId: "p1", clave: "../x" }],
      ["destinatarios en el cuerpo", { proyectoId: "p1", clave: "2026-W42", destinatarios: ["x@y.cl"] }],
    ],
  },
  {
    nombre: "reporte-semanal configuracion PUT",
    metodo: "PUT",
    url: `${BASE}/reporte-semanal/configuracion`,
    manejador: REPORTE_CONFIG,
    tiposMalos: [
      ["envioHabilitado como texto", { proyectoId: "p1", envioHabilitado: "true" }],
      ["destinatarios como texto", { proyectoId: "p1", destinatarios: "a@b.cl" }],
      ["organizationId en el cuerpo", { proyectoId: "p1", organizationId: "orgB" }],
    ],
  },
];

const CUERPOS_NO_VALIDOS: Array<[string, string]> = [
  ["vacío", ""],
  ["no JSON", "{roto"],
  ["JSON truncado", '{"proyectoId": "p1"'],
  ["JSON null", "null"],
  ["arreglo", "[]"],
  ["número", "7"],
  ["texto JSON", '"hola"'],
  ["booleano", "true"],
];

function solicitud(r: Ruta, raw: string): Request {
  return new Request(r.url, { method: r.metodo, headers: { ...H, "content-type": "application/json" }, body: raw });
}
function llamar(r: Ruta, raw: string): Promise<Response> {
  const id: Record<string, string> = /\/compromisos\/c1$/.test(r.url) ? { compromisoId: "c1" } : /\/reuniones\/r1/.test(r.url) ? { reunionId: "r1" } : {};
  return (r.manejador as Manejador)(solicitud(r, raw), { params: Promise.resolve(id) });
}

let usoLlamadas = 0;
function repoUsoContador(): RepositorioUso {
  return {
    async consumir() {
      usoLlamadas++;
      usoConsumir();
      return { permitido: true, usado: 1 };
    },
    async devolver() {},
    async leer(_o, mes) {
      return { mes, consultas: 0, porAsistente: {} };
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  usoLlamadas = 0;
  setRepositorioUsoParaTests(repoUsoContador());
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({ uid: "u1", organizationId: "orgA", rolAplicacion: "ADMIN" });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({ allowed: true, remaining: 100, resetInMs: 1000 });
  // Si algún handler llegara a Firestore, explota con un mensaje reconocible.
  adminDb.mockImplementation(() => {
    throw new Error("FIRESTORE_TOCADO_SECRETO");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  vi.restoreAllMocks();
});

describe.each(RUTAS)("$nombre — cuerpo inválido", (ruta) => {
  it.each(CUERPOS_NO_VALIDOS)("cuerpo %s → 400, sin tocar Firestore ni consumir cuota", async (_n, raw) => {
    const res = await llamar(ruta, raw);
    expect(res.status).toBe(400);
    const texto = await res.text();
    expect(texto).not.toContain("FIRESTORE_TOCADO_SECRETO");
    expect(texto).not.toMatch(/at .*\.(ts|js):\d+/); // sin trazas de pila
    expect(adminDb).not.toHaveBeenCalled();
    expect(usoLlamadas).toBe(0);
  });

  it.each(ruta.tiposMalos)("%s → 400, sin tocar Firestore ni consumir cuota", async (_n, cuerpo) => {
    const res = await llamar(ruta, JSON.stringify(cuerpo));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(typeof json.error).toBe("string");
    expect(adminDb).not.toHaveBeenCalled();
    expect(usoLlamadas).toBe(0);
  });
});

describe("control del arnés: un cuerpo válido SÍ llega al handler", () => {
  // Sin esto, la tabla de arriba podría pasar por una razón equivocada (p. ej.
  // rechazar todo por la sesión). Con cuerpo válido el handler corre, intenta
  // leer Firestore (simulado para fallar) y la ruta responde un error genérico.
  const VALIDOS: Array<[string, string, Record<string, unknown>]> = [
    ["contratos POST", "contratos POST", { proyectoId: "p1", titulo: "Contrato de prueba" }],
    ["reuniones crear POST", "reuniones crear POST", { proyectoId: "p1", fecha: "2026-10-14", tipo: "coordinacion_semanal" }],
    ["compromisos crear POST", "compromisos crear POST", { proyectoId: "p1", descripcion: "Entregar planos", responsable: "Ana Demo" }],
    ["reporte-semanal editar PATCH", "reporte-semanal editar PATCH", { proyectoId: "p1", clave: "2026-W42", estado: "revisado" }],
  ];
  it.each(VALIDOS)("%s", async (_n, nombre, cuerpo) => {
    const ruta = RUTAS.find((r) => r.nombre === nombre)!;
    const res = await llamar(ruta, JSON.stringify(cuerpo));
    expect(adminDb).toHaveBeenCalled();
    expect(res.status).not.toBe(400);
    const texto = await res.text();
    // Aun fallando por dentro, la respuesta no expone el mensaje interno.
    expect(texto).not.toContain("FIRESTORE_TOCADO_SECRETO");
  });
});
