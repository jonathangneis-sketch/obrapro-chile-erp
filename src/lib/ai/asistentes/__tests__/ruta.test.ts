import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const {
  verifyRequestAuth,
  assertAccesoProyecto,
  getActivePlan,
  checkRateLimit,
  planIncluyeModulo,
} = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
  planIncluyeModulo: vi.fn(),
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
vi.mock("@/lib/domain/billing/moduloAcceso", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("@/lib/domain/billing/moduloAcceso")>();
  planIncluyeModulo.mockImplementation(real.planIncluyeModulo);
  return { ...real, planIncluyeModulo };
});
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => n },
}));

import { setRepositorioUsoParaTests, type RepositorioUso } from "../cuota";
import {
  crearRutaAsistente,
  RATE_LIMIT_ASISTENTE,
  type ContextoAsistente,
} from "../ruta";
import { ErrorAsistente } from "../tipos";

// ── Dobles ────────────────────────────────────────────────────────────────────
function repoMemoria() {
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
      return {
        mes,
        consultas: usado.get(`${o}/${mes}`) ?? 0,
        porAsistente: {},
      };
    },
  };
  return { repo, total: () => [...usado.values()].reduce((a, b) => a + b, 0) };
}

const AUTH_OK = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "GERENTE_PROYECTO",
  payload: {},
  error: null,
};

function req(
  opciones: {
    body?: unknown;
    url?: string;
    headers?: Record<string, string>;
    form?: FormData;
  } = {},
) {
  const headers: Record<string, string> = {
    Authorization: "Bearer token-abc",
    ...opciones.headers,
  };
  let body: BodyInit | undefined;
  if (opciones.form) body = opciones.form;
  else if (opciones.body !== undefined) {
    headers["content-type"] = "application/json";
    body =
      typeof opciones.body === "string"
        ? opciones.body
        : JSON.stringify(opciones.body);
  }
  return new Request(opciones.url ?? "http://localhost/api/asistentes/x", {
    method: "POST",
    headers,
    body,
  });
}

const json = async (r: Response) => ({
  status: r.status,
  body: await r.json(),
  headers: r.headers,
});

let mem: ReturnType<typeof repoMemoria>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let handler: ReturnType<typeof vi.fn<any[], any>>;

beforeEach(() => {
  vi.clearAllMocks();
  mem = repoMemoria();
  setRepositorioUsoParaTests(mem.repo);
  verifyRequestAuth.mockResolvedValue(AUTH_OK);
  assertAccesoProyecto.mockResolvedValue({
    uid: "u1",
    organizationId: "orgA",
    rolAplicacion: "GERENTE_PROYECTO",
  });
  getActivePlan.mockResolvedValue("pro");
  checkRateLimit.mockResolvedValue({
    allowed: true,
    remaining: 9,
    resetInMs: 1000,
  });
  handler = vi.fn(async (ctx: ContextoAsistente<unknown>) => ({
    ok: true,
    proyectoId: ctx.proyectoId,
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  setRepositorioUsoParaTests(null);
  vi.restoreAllMocks();
});

const crear = (extra: Record<string, unknown> = {}) =>
  crearRutaAsistente({
    asistente: "revisor-contratos",
    permiso: "proyectos",
    handler,
    ...extra,
  } as never);

describe("crearRutaAsistente — camino feliz", () => {
  it("compone todo y entrega un contexto con org del TOKEN, proyecto, plan y cuota", async () => {
    const POST = crear();
    const r = await json(await POST(req({ body: { proyectoId: "p1" } })));
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, proyectoId: "p1" });
    expect(assertAccesoProyecto).toHaveBeenCalledWith("token-abc", "p1");
    expect(getActivePlan).toHaveBeenCalledWith("orgA");
    const ctx = handler.mock.calls[0][0] as ContextoAsistente<unknown>;
    expect(ctx).toMatchObject({
      uid: "u1",
      organizationId: "orgA",
      proyectoId: "p1",
      plan: "pro",
      rolAplicacion: "GERENTE_PROYECTO",
    });
    expect(ctx.cuota).toMatchObject({ usado: 1, limite: 500 });
    // `trazabilidadBase()` genera un `new Date()` NUEVO en cada llamada, así
    // que comparar dos llamadas distintas era una carrera garantizada en el
    // límite del milisegundo: el test fallaba de vez en cuando y bloqueaba el
    // commit de cualquiera. Se captura UNA vez y se comprueba que redondea.
    const trazas = ctx.trazabilidadBase();
    expect(trazas).toMatchObject({ creadoPor: "u1" });
    expect(new Date(trazas.creadoEn).toISOString()).toBe(trazas.creadoEn);
    expect(mem.total()).toBe(1);
  });

  it("la clave de rate limit incluye asistente, uid e IP; usa la config por defecto o la dada", async () => {
    await crear()(req({ body: { proyectoId: "p1" } }));
    expect(checkRateLimit).toHaveBeenCalledWith(
      "asistente:revisor-contratos:u1:1.2.3.4",
      RATE_LIMIT_ASISTENTE,
    );
    await crear({ rateLimit: { maxRequests: 2, windowMs: 5 } })(
      req({ body: { proyectoId: "p1" } }),
    );
    expect(checkRateLimit).toHaveBeenLastCalledWith(expect.any(String), {
      maxRequests: 2,
      windowMs: 5,
    });
  });

  it("un handler que devuelve Response se pasa tal cual", async () => {
    handler.mockResolvedValue(
      new NextResponse("pdf", { status: 201, headers: { "x-a": "1" } }),
    );
    const r = await crear()(req({ body: { proyectoId: "p1" } }));
    expect(r.status).toBe(201);
    expect(r.headers.get("x-a")).toBe("1");
  });

  it("el body validado con esquemaBody llega tipado y el request original sigue legible", async () => {
    const POST = crear({
      esquemaBody: z.object({ proyectoId: z.string(), n: z.number() }),
    });
    const leer = vi.fn();
    handler.mockImplementation(
      async (ctx: ContextoAsistente<{ n: number }>) => {
        leer(await ctx.req.json(), ctx.body.n);
        return { ok: true };
      },
    );
    await POST(req({ body: { proyectoId: "p1", n: 7 } }));
    expect(leer).toHaveBeenCalledWith({ proyectoId: "p1", n: 7 }, 7);
  });
});

describe("crearRutaAsistente — proyectoId", () => {
  it("lo toma de params (Next 15: Promise), de ?proyectoId=, del JSON o del form-data", async () => {
    const POST = crear();
    await POST(req({ body: {} }), {
      params: Promise.resolve({ id: "pParam" }),
    });
    await POST(req({ body: {} }), { params: { proyectoId: "pParam2" } });
    await POST(req({ url: "http://x/api?proyectoId=pQuery" }));
    await POST(req({ body: { proyectoId: "pJson" } }));
    const form = new FormData();
    form.set("proyectoId", "pForm");
    form.set("file", new Blob(["x"]), "a.pdf");
    await POST(req({ form }));
    expect(assertAccesoProyecto.mock.calls.map((c) => c[1])).toEqual([
      "pParam",
      "pParam2",
      "pQuery",
      "pJson",
      "pForm",
    ]);
  });

  it("sin proyectoId → 400 y no consulta Firestore ni consume cuota", async () => {
    const r = await json(await crear()(req({ body: {} })));
    expect(r).toMatchObject({
      status: 400,
      body: {
        codigo: "solicitud_invalida",
        error: "Falta el identificador del proyecto.",
      },
    });
    expect(assertAccesoProyecto).not.toHaveBeenCalled();
    expect(mem.total()).toBe(0);
  });

  it("el proyectoId del cuerpo nunca define la organización (siempre el claim)", async () => {
    await crear()(
      req({
        body: {
          proyectoId: "p1",
          organizationId: "orgVictima",
          organizacionId: "orgVictima",
        },
      }),
    );
    const ctx = handler.mock.calls[0][0] as ContextoAsistente<unknown>;
    expect(ctx.organizationId).toBe("orgA");
    expect(getActivePlan).toHaveBeenCalledWith("orgA");
  });
});

describe("crearRutaAsistente — rechazos (orden y mensajes)", () => {
  const sinEfectos = () => {
    expect(handler).not.toHaveBeenCalled();
    expect(mem.total()).toBe(0);
  };

  it("401: sin sesión (devuelve la respuesta de verifyRequestAuth)", async () => {
    verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado." }, { status: 401 }),
    });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r.status).toBe(401);
    expect(checkRateLimit).not.toHaveBeenCalled();
    sinEfectos();
  });

  it("429: rate limit, con Retry-After y sin tocar nada más", async () => {
    checkRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 12_300,
    });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r.status).toBe(429);
    expect(r.body).toEqual({
      error: "Demasiadas solicitudes. Intenta de nuevo en 13 segundos.",
      codigo: "demasiadas_solicitudes",
    });
    expect(r.headers.get("Retry-After")).toBe("13");
    expect(assertAccesoProyecto).not.toHaveBeenCalled();
    sinEfectos();
  });

  it("403: rol lector no genera; sí si la ruta es soloLectura", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r).toMatchObject({ status: 403, body: { codigo: "solo_lectura" } });
    sinEfectos();
    const ok = await crear({ soloLectura: true, consumoCuota: 0 })(
      req({ body: { proyectoId: "p1" } }),
    );
    expect(ok.status).toBe(200);
  });

  it("403: el rolAplicacion no está en PERMISSIONS[permiso] (ej. CONTADOR en 'proyectos')", async () => {
    verifyRequestAuth.mockResolvedValue({
      ...AUTH_OK,
      rolAplicacion: "CONTADOR",
    });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r).toMatchObject({
      status: 403,
      body: {
        codigo: "sin_permiso",
        error: "No tienes permiso para usar este asistente.",
      },
    });
    sinEfectos();
  });

  it("403 fail-closed: sin rolAplicacion en el token, o permiso mal escrito en la ruta", async () => {
    verifyRequestAuth.mockResolvedValue({
      ...AUTH_OK,
      rolAplicacion: undefined,
    });
    expect((await crear()(req({ body: { proyectoId: "p1" } }))).status).toBe(
      403,
    );
    verifyRequestAuth.mockResolvedValue(AUTH_OK);
    const r = await json(
      await crear({ permiso: "no_existe" })(
        req({ body: { proyectoId: "p1" } }),
      ),
    );
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).not.toContain("no_existe"); // el detalle va solo al log
    sinEfectos();
  });

  it("400: cuerpo no-JSON o que no cumple el esquema, nombrando el campo", async () => {
    const POST = crear({
      esquemaBody: z.object({
        proyectoId: z.string(),
        documentos: z.array(z.string()).min(1),
      }),
    });
    const a = await json(await POST(req({ body: "{roto" })));
    expect(a).toMatchObject({
      status: 400,
      body: { codigo: "solicitud_invalida" },
    });
    const b = await json(
      await POST(req({ body: { proyectoId: "p1", documentos: [] } })),
    );
    expect(b).toMatchObject({
      status: 400,
      body: { error: 'Solicitud inválida: revisa el campo "documentos".' },
    });
    sinEfectos();
  });

  it("404 homogéneo: proyecto inexistente y de otra organización dan el MISMO mensaje (no revela existencia)", async () => {
    assertAccesoProyecto.mockRejectedValueOnce(
      new Error("Proyecto no encontrado."),
    );
    const a = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    assertAccesoProyecto.mockRejectedValueOnce(
      new Error("No autorizado: el proyecto pertenece a otra organización."),
    );
    const b = await json(await crear()(req({ body: { proyectoId: "p2" } })));
    expect(a).toMatchObject({
      status: 404,
      body: {
        error: "Proyecto no encontrado.",
        codigo: "proyecto_no_encontrado",
      },
    });
    expect({ status: b.status, body: b.body }).toEqual({
      status: a.status,
      body: a.body,
    });
    assertAccesoProyecto.mockRejectedValueOnce(
      new Error("El proyecto no tiene organización asignada."),
    );
    expect((await crear()(req({ body: { proyectoId: "p3" } }))).status).toBe(
      404,
    );
    sinEfectos();
  });

  it("402: plan sin IA (free/estudio) y NO consume cuota", async () => {
    for (const plan of ["free", "estudio"]) {
      getActivePlan.mockResolvedValue(plan);
      const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
      expect(r).toMatchObject({ status: 402, body: { codigo: "plan_sin_ia" } });
      expect(r.body.error).toMatch(/Facturación/);
    }
    sinEfectos();
  });

  it("402: módulo adicional no contratado", async () => {
    planIncluyeModulo.mockReturnValueOnce(false);
    const r = await json(
      await crear({ modulo: "abastecimiento" })(
        req({ body: { proyectoId: "p1" } }),
      ),
    );
    expect(r).toMatchObject({
      status: 402,
      body: { codigo: "modulo_no_incluido" },
    });
    expect(r.body.error).toMatch(/Abastecimiento/);
    sinEfectos();
  });

  it("429: cuota mensual agotada", async () => {
    mem.repo.consumir = async () => ({ permitido: false, usado: 500 });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r).toMatchObject({ status: 429, body: { codigo: "cuota_agotada" } });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("crearRutaAsistente — cuota y errores del handler", () => {
  it("consumoCuota 0: no consume pero exige plan con IA", async () => {
    const POST = crear({ consumoCuota: 0 });
    expect((await POST(req({ body: { proyectoId: "p1" } }))).status).toBe(200);
    expect(mem.total()).toBe(0);
    expect(
      (handler.mock.calls[0][0] as ContextoAsistente<unknown>).cuota,
    ).toBeNull();
    getActivePlan.mockResolvedValue("free");
    expect((await POST(req({ body: { proyectoId: "p1" } }))).status).toBe(402);
  });

  it("consumirCuotaExtra suma consultas y respeta el tope", async () => {
    handler.mockImplementation(async (ctx: ContextoAsistente<unknown>) => {
      const e = await ctx.consumirCuotaExtra(2);
      return { usado: e.usado };
    });
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r.body).toEqual({ usado: 3 });
    expect(mem.total()).toBe(3);
  });

  it("si el modelo falla (ia_timeout / salida_invalida / ia_no_disponible) se DEVUELVE toda la cuota consumida", async () => {
    for (const codigo of [
      "ia_timeout",
      "salida_invalida",
      "ia_no_disponible",
    ] as const) {
      handler.mockImplementation(async (ctx: ContextoAsistente<unknown>) => {
        await ctx.consumirCuotaExtra(1);
        throw new ErrorAsistente(codigo, "Falló el asistente.", {
          detalleInterno: "detalle secreto del proveedor",
        });
      });
      const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
      expect(r.body).toEqual({ error: "Falló el asistente.", codigo });
      expect(mem.total()).toBe(0);
    }
  });

  it("errores del usuario (documento escaneado, entrada grande) NO devuelven la cuota", async () => {
    handler.mockRejectedValue(
      new ErrorAsistente("documento_escaneado", "PDF escaneado."),
    );
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r).toMatchObject({
      status: 422,
      body: { codigo: "documento_escaneado" },
    });
    expect(mem.total()).toBe(1);
  });

  it("error inesperado → 500 genérico, sin mensaje ni stack del error original", async () => {
    handler.mockRejectedValue(
      new Error("ECONNREFUSED 10.0.0.5:5432 password=hunter2"),
    );
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(r).toEqual({
      status: 500,
      body: {
        error: "Ocurrió un error interno. Intenta de nuevo.",
        codigo: "error_interno",
      },
      headers: expect.anything(),
    });
    expect(JSON.stringify(r.body)).not.toContain("hunter2");
    expect(console.error).toHaveBeenCalled();
  });

  it("el detalle interno de un ErrorAsistente va al log y no a la respuesta", async () => {
    handler.mockRejectedValue(
      new ErrorAsistente("ia_no_disponible", "No disponible.", {
        detalleInterno: "403 key AIza-XYZ",
      }),
    );
    const r = await json(await crear()(req({ body: { proyectoId: "p1" } })));
    expect(JSON.stringify(r.body)).not.toContain("AIza");
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("AIza-XYZ"),
    );
  });
});
