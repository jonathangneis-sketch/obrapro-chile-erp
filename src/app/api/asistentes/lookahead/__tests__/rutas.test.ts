/**
 * Rutas de `/api/asistentes/lookahead/**` (`route`, `snapshot`, `tarjetas`)
 * con Firestore en memoria (`dbMemoria`), auth/plan/rate-limit simulados y LLM
 * simulado. Cubre seguridad (401/402/403/429), validación (400), aislamiento
 * multi-tenant y flujo completo de negocio.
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
import { GET, POST } from "../route";
import { POST as POST_SNAPSHOT } from "../snapshot/route";
import { POST as POST_TARJETAS } from "../tarjetas/route";

const URL_BASE = "http://localhost/api/asistentes/lookahead";
const URL_SNAPSHOT = `${URL_BASE}/snapshot`;
const URL_TARJETAS = `${URL_BASE}/tarjetas`;
const H = { Authorization: "Bearer tok" };

const AUTH_OK = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "GERENTE_PROYECTO",
  payload: {},
  error: null,
};

const jsonReq = (url: string, body: unknown) =>
  new Request(url, {
    method: "POST",
    headers: { ...H, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const rawJsonReq = (url: string, raw: string) =>
  new Request(url, {
    method: "POST",
    headers: { ...H, "content-type": "application/json" },
    body: raw,
  });

const getReq = (qs = "") =>
  new Request(qs ? `${URL_BASE}?${qs}` : URL_BASE, { headers: H });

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

function datosIniciales() {
  return {
    "proyectos/p1": { organizationId: "orgA", nombre: "Edificio Los Alerces" },
    "proyectos/p1/herramientas/programacion": {
      data: {
        tareas: [
          {
            tareaId: "1",
            partidaId: "pid-1",
            duracionDias: 4,
            inicioEstimado: "2026-10-13",
            predecesoras: [],
            avanceReal: 0,
          },
          {
            tareaId: "2",
            partidaId: "pid-2",
            duracionDias: 4,
            inicioEstimado: "2026-10-20",
            predecesoras: ["1"],
            avanceReal: 0,
          },
        ],
      },
    },
    "proyectos/p1/presupuesto_partidas/pid-1": {
      codigo: "1.1",
      descripcion: "Excavación",
      avancePct: 0,
    },
    "proyectos/p1/presupuesto_partidas/pid-2": {
      codigo: "1.2",
      descripcion: "Moldaje",
      avancePct: 0,
    },
    "ordenes_compra/oc1": {
      organizationId: "orgA",
      proyectoId: "p1",
      numero: "OC-1",
      estado: "APROBADA",
      proveedorNombre: "Acme",
      fechaEntregaEsperada: "2026-10-25",
      items: [{ partidaId: "pid-2", descripcion: "Madera", cantidad: 5 }],
    },
    "ordenes_compra/oc-ajena": {
      organizationId: "orgB",
      proyectoId: "p1",
      numero: "OC-AJENA",
      estado: "APROBADA",
      proveedorNombre: "Proveedor Externo",
      fechaEntregaEsperada: "2026-10-28",
      items: [{ partidaId: "pid-1", descripcion: "Fierro ajeno", cantidad: 10 }],
    },
    "proyectos/p2": { organizationId: "orgB", nombre: "Obra Ajena" },
    "proyectos/p2/asistente_lookahead/2026-10-14_4s": {
      id: "2026-10-14_4s",
      fecha: "2026-10-14",
      semanas: 4,
      versionMotor: 1,
      resultado: null,
      resultadoOmitido: false,
      resumen: null,
      guardadoPor: "otro",
      guardadoEn: "2026-10-14T10:00:00.000Z",
    },
  };
}

let mem: DbMemoria;
let cuota: ReturnType<typeof crearRepoCuota>;
let llamadasModelo: number;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-14T15:00:00.000Z")); // miércoles 14-oct en Chile
  mem = crearDbMemoria(datosIniciales());
  holder.db = mem.db;
  cuota = crearRepoCuota();
  setRepositorioUsoParaTests(cuota.repo);
  llamadasModelo = 0;
  setClienteParaTests({
    async generar() {
      llamadasModelo++;
      return {
        texto: JSON.stringify({
          resumen:
            "Hay 1 actividad bloqueada: 1.2 Moldaje espera la OC OC-1 con entrega el 25-10-2026.",
          accionesSugeridas: ["Pedir a Acme adelantar la entrega de la OC-1."],
        }),
      };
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
    remaining: 9,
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

describe("seguridad, roles, plan y aislamiento (3 rutas)", () => {
  it("sin sesión → 401 en GET, POST, snapshot y tarjetas, sin escrituras", async () => {
    verifyRequestAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
      }),
    });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(401);
    expect(
      (await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 }))).status,
    ).toBe(401);
    expect(
      (await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p1", semanas: 4 })))
        .status,
    ).toBe(401);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 4,
            seleccion: [{ actividadId: "2", restriccionId: "r1" }],
          }),
        )
      ).status,
    ).toBe(401);
    expect(mem.escrituras).toHaveLength(0);
  });

  it("rol solo lectura: puede usar GET, pero recibe 403 en POST, snapshot y tarjetas", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(200);
    const post = await res(
      await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 })),
    );
    expect(post.status).toBe(403);
    expect(post.body.codigo).toBe("solo_lectura");
    expect(
      (await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p1", semanas: 4 })))
        .status,
    ).toBe(403);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 4,
            seleccion: [{ actividadId: "2", restriccionId: "r1" }],
          }),
        )
      ).status,
    ).toBe(403);
  });

  it("rol sin permiso de proyectos (RRHH) → 403 en todas las rutas", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(403);
    expect(
      (await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 }))).status,
    ).toBe(403);
    expect(
      (await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p1", semanas: 4 })))
        .status,
    ).toBe(403);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 4,
            seleccion: [{ actividadId: "2", restriccionId: "r1" }],
          }),
        )
      ).status,
    ).toBe(403);
  });

  it("plan sin IA: POST resumen → 402, mientras GET, snapshot y tarjetas (deterministas) funcionan en 200", async () => {
    getActivePlan.mockResolvedValue("free");
    const ia = await res(
      await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 })),
    );
    expect(ia.status).toBe(402);
    expect(ia.body.codigo).toBe("plan_sin_ia");
    expect(llamadasModelo).toBe(0);

    expect((await GET(getReq("proyectoId=p1"))).status).toBe(200);
    expect(
      (await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p1", semanas: 4 })))
        .status,
    ).toBe(200);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 4,
            seleccion: [{ actividadId: "2", restriccionId: "inexistente" }],
          }),
        )
      ).status,
    ).toBe(200);
  });

  it("rate limit excedido → 429 con Retry-After en rutas deterministas e IA", async () => {
    checkRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 12_000,
    });
    const g = await GET(getReq("proyectoId=p1"));
    expect(g.status).toBe(429);
    expect(g.headers.get("Retry-After")).toBe("12");
    const p = await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 }));
    expect(p.status).toBe(429);
  });

  it("aislamiento multi-tenant: proyecto de otra org → 404 genérico y no toca sus datos", async () => {
    const rGet = await res(await GET(getReq("proyectoId=p2")));
    expect(rGet.status).toBe(404);
    expect(rGet.body.error).toBe("Proyecto no encontrado.");

    const rPost = await res(
      await POST(jsonReq(URL_BASE, { proyectoId: "p2", semanas: 4 })),
    );
    expect(rPost.status).toBe(404);

    const rSnap = await res(
      await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p2", semanas: 4 })),
    );
    expect(rSnap.status).toBe(404);

    const rTarj = await res(
      await POST_TARJETAS(
        jsonReq(URL_TARJETAS, {
          proyectoId: "p2",
          semanas: 4,
          seleccion: [{ actividadId: "2", restriccionId: "r1" }],
        }),
      ),
    );
    expect(rTarj.status).toBe(404);
    expect(mem.escriturasEn("proyectos/p2")).toHaveLength(0);
    expect(llamadasModelo).toBe(0);
    expect(cuota.total()).toBe(0);
  });

  it("las lecturas filtran por organizationId del token (no mezclan OC de orgB)", async () => {
    const r = await res(await GET(getReq("proyectoId=p1&semanas=4")));
    expect(r.status).toBe(200);
    const jsonTexto = JSON.stringify(r.body);
    expect(jsonTexto).toContain("OC-1");
    expect(jsonTexto).not.toContain("OC-AJENA");
    expect(jsonTexto).not.toContain("Fierro ajeno");
    const consultaOc = mem.consultas.find((c) => c.coleccion === "ordenes_compra");
    expect(consultaOc?.filtros).toContainEqual(["organizationId", "==", "orgA"]);
  });
});

describe("validación de entrada y JSON malformado (400)", () => {
  it("GET sin proyectoId → 400", async () => {
    const r = await res(await GET(getReq("")));
    expect(r.status).toBe(400);
  });

  it("POST /lookahead rechaza JSON malformado, semanas fuera de rango y falta de proyectoId", async () => {
    expect((await POST(rawJsonReq(URL_BASE, "{no-es-json"))).status).toBe(400);
    expect(
      (await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 2 }))).status,
    ).toBe(400);
    expect(
      (await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 7 }))).status,
    ).toBe(400);
    expect((await POST(jsonReq(URL_BASE, { semanas: 4 }))).status).toBe(400);
  });

  it("POST /lookahead/snapshot rechaza JSON malformado, semanas fuera de rango y estado inválido", async () => {
    expect(
      (await POST_SNAPSHOT(rawJsonReq(URL_SNAPSHOT, "<<<"))).status,
    ).toBe(400);
    expect(
      (await POST_SNAPSHOT(jsonReq(URL_SNAPSHOT, { proyectoId: "p1", semanas: 9 })))
        .status,
    ).toBe(400);
    expect(
      (
        await POST_SNAPSHOT(
          jsonReq(URL_SNAPSHOT, {
            proyectoId: "p1",
            semanas: 4,
            resumen: {
              texto: "ok",
              accionesSugeridas: [],
              estado: "aprobado",
            },
          }),
        )
      ).status,
    ).toBe(400);
  });

  it("POST /lookahead/tarjetas rechaza JSON malformado, selección vacía y semanas inválidas", async () => {
    expect(
      (await POST_TARJETAS(rawJsonReq(URL_TARJETAS, "{roto"))).status,
    ).toBe(400);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 4,
            seleccion: [],
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST_TARJETAS(
          jsonReq(URL_TARJETAS, {
            proyectoId: "p1",
            semanas: 1,
            seleccion: [{ actividadId: "2", restriccionId: "r1" }],
          }),
        )
      ).status,
    ).toBe(400);
  });
});

describe("flujo completo — GET, POST IA, snapshot y tarjetas", () => {
  it("GET calcula el lookahead determinista, acota semanas y devuelve snapshot cuando existe", async () => {
    const r = await res(await GET(getReq("proyectoId=p1&semanas=abc")));
    expect(r.status).toBe(200);
    const resultado = r.body.resultado as {
      hoy: string;
      semanasSolicitadas: number;
      actividades: { id: string; estado: string }[];
    };
    expect(resultado.hoy).toBe("2026-10-14");
    expect(resultado.semanasSolicitadas).toBe(4);
    expect(resultado.actividades.find((a) => a.id === "2")?.estado).toBe(
      "bloqueada",
    );
    expect(r.body.snapshot).toBeNull();
    expect(cuota.total()).toBe(0);
    expect(llamadasModelo).toBe(0);
  });

  it("POST resumen IA: genera borrador, cobra 1 consulta bajo orgA, usa caché al repetir y reembolsa si falla", async () => {
    const first = await res(
      await POST(
        jsonReq(URL_BASE, {
          proyectoId: "p1",
          semanas: 4,
          organizationId: "orgB",
        }),
      ),
    );
    expect(first.status).toBe(200);
    expect(first.body.desdeCache).toBe(false);
    expect(first.body.resumen).toMatchObject({
      estado: "borrador",
      generadoConIA: true,
    });
    expect(llamadasModelo).toBe(1);
    expect(cuota.total()).toBe(1);
    expect(cuota.claves()[0]).toMatch(/^orgA\//);
    expect(mem.docs.has("proyectos/p1/asistente_lookahead/2026-10-14_4s")).toBe(
      true,
    );

    // Repetir con las mismas entradas → caché y devuelve la consulta
    const cached = await res(
      await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 })),
    );
    expect(cached.status).toBe(200);
    expect(cached.body.desdeCache).toBe(true);
    expect(llamadasModelo).toBe(1);
    expect(cuota.total()).toBe(1);

    // GET ahora entrega el snapshot guardado
    const conSnap = await res(await GET(getReq("proyectoId=p1&semanas=4")));
    expect(conSnap.body.snapshot).toMatchObject({ id: "2026-10-14_4s" });

    // Si falla el modelo al regenerar, devuelve 502 sin filtrar detalles y devuelve la cuota
    setClienteParaTests({
      async generar() {
        throw new Error("secret-upstream-error-503");
      },
    });
    const fallo = await res(
      await POST(
        jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4, regenerar: true }),
      ),
    );
    expect(fallo.status).toBe(502);
    expect(JSON.stringify(fallo.body)).not.toContain("secret-upstream-error");
    expect(cuota.total()).toBe(1);
  });

  it("cuota agotada → 429 antes de llamar al modelo", async () => {
    cuota.usado.set(`orgA/${claveMes()}`, 500);
    const r = await res(
      await POST(jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4 })),
    );
    expect(r.status).toBe(429);
    expect(r.body.codigo).toBe("cuota_agotada");
    expect(llamadasModelo).toBe(0);
  });

  it("POST /snapshot: guarda y controla transiciones borrador → revisado → emitido (emitido bloquea POST IA y ediciones)", async () => {
    const s0 = await res(
      await POST_SNAPSHOT(
        jsonReq(URL_SNAPSHOT, {
          proyectoId: "p1",
          semanas: 4,
          resumen: {
            texto: "Borrador inicial",
            accionesSugeridas: ["Revisar OC-1"],
            estado: "borrador",
          },
        }),
      ),
    );
    expect(s0.status).toBe(200);
    expect(s0.body.id).toBe("2026-10-14_4s");

    // Saltar borrador → emitido falla con 400
    const salto = await res(
      await POST_SNAPSHOT(
        jsonReq(URL_SNAPSHOT, {
          proyectoId: "p1",
          semanas: 4,
          resumen: {
            texto: "Borrador inicial",
            accionesSugeridas: ["Revisar OC-1"],
            estado: "emitido",
          },
        }),
      ),
    );
    expect(salto.status).toBe(400);

    // borrador → revisado → emitido
    const rev = await res(
      await POST_SNAPSHOT(
        jsonReq(URL_SNAPSHOT, {
          proyectoId: "p1",
          semanas: 4,
          resumen: {
            texto: "Texto revisado",
            accionesSugeridas: ["Revisar OC-1"],
            estado: "revisado",
          },
        }),
      ),
    );
    expect(rev.status).toBe(200);
    expect(rev.body.resumen).toMatchObject({ estado: "revisado", editadoPor: "u1" });

    const em = await res(
      await POST_SNAPSHOT(
        jsonReq(URL_SNAPSHOT, {
          proyectoId: "p1",
          semanas: 4,
          resumen: {
            texto: "Texto revisado",
            accionesSugeridas: ["Revisar OC-1"],
            estado: "emitido",
          },
        }),
      ),
    );
    expect(em.status).toBe(200);
    expect(em.body.resumen).toMatchObject({ estado: "emitido" });

    // Emitido ya no se edita ni se pisa con IA (y POST IA devuelve la cuota)
    expect(
      (
        await POST_SNAPSHOT(
          jsonReq(URL_SNAPSHOT, {
            proyectoId: "p1",
            semanas: 4,
            resumen: { texto: "Otro", accionesSugeridas: [], estado: "borrador" },
          }),
        )
      ).status,
    ).toBe(400);

    const iaTrasEmitir = await res(
      await POST(
        jsonReq(URL_BASE, { proyectoId: "p1", semanas: 4, regenerar: true }),
      ),
    );
    expect(iaTrasEmitir.status).toBe(400);
    expect(llamadasModelo).toBe(0);
    expect(cuota.total()).toBe(0);
  });

  it("POST /tarjetas: crea tarjetas determinísticas en plan_semanal sin duplicar y reporta inexistentes", async () => {
    const vista = await res(await GET(getReq("proyectoId=p1&semanas=4")));
    const actividades = (
      vista.body.resultado as {
        actividades: { id: string; restricciones: { id: string }[] }[];
      }
    ).actividades;
    const act2 = actividades.find((a) => a.id === "2")!;
    const restriccionId = act2.restricciones[0].id;

    const r1 = await res(
      await POST_TARJETAS(
        jsonReq(URL_TARJETAS, {
          proyectoId: "p1",
          semanas: 4,
          seleccion: [
            { actividadId: "2", restriccionId },
            { actividadId: "2", restriccionId: "no-existe" },
          ],
        }),
      ),
    );
    expect(r1.status).toBe(200);
    expect(r1.body).toMatchObject({
      creadas: 1,
      yaExistian: 0,
      omitidas: [{ restriccionId: "no-existe", motivo: "no_existe" }],
    });
    const ids = r1.body.ids as string[];
    expect(ids).toHaveLength(1);
    expect(mem.docs.get(`proyectos/p1/plan_semanal/${ids[0]}`)).toMatchObject({
      tareaGanttId: "sin-vincular",
      estado: "POR_HACER",
    });

    // Repetir la llamada no duplica la tarjeta en Firestore
    const r2 = await res(
      await POST_TARJETAS(
        jsonReq(URL_TARJETAS, {
          proyectoId: "p1",
          semanas: 4,
          seleccion: [{ actividadId: "2", restriccionId }],
        }),
      ),
    );
    expect(r2.status).toBe(200);
    expect(r2.body.creadas).toBe(0);
    expect(r2.body.omitidas).toEqual([
      { restriccionId, motivo: "ya_tiene_tarjeta" },
    ]);
  });
});
