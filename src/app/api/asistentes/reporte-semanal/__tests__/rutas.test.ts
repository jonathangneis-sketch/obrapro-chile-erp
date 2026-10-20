/**
 * Rutas del Reporte del domingo con auth, plan, cuota, modelo, correo y
 * persistencia SIMULADOS: verifica el cableado real de `crearRutaAsistente` +
 * servicio. Lo que no se puede probar sin red (Firestore, Gemini, Resend reales)
 * queda anotado en el informe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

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
  holder: { deps: null as unknown, obras: null as unknown },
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
    throw new Error("sin Firestore en tests");
  },
}));
vi.mock(
  "@/lib/repositories/asistentes/ReporteSemanalAdminRepository",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/lib/repositories/asistentes/ReporteSemanalAdminRepository")
    >()),
    leerOrganizacion: async () => ({
      razonSocial: "Constructora Demo SpA",
      rut: "76.123.456-7",
    }),
  }),
);
// Se conserva `puertaIAManual` real (devuelve la cuota de verdad); solo se sustituyen las dependencias de Firestore/Resend.
vi.mock(
  "@/lib/services/asistentes/reporteSemanalDeps",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/lib/services/asistentes/reporteSemanalDeps")
    >()),
    dependenciasReporteProduccion: () => holder.deps,
    obrasCronProduccion: {
      listar: () =>
        (holder.obras as { listar: () => Promise<unknown[]> }).listar(),
      iaPara: (o: unknown) =>
        (holder.obras as { iaPara: (o: unknown) => unknown }).iaPara(o),
    },
  }),
);

import {
  setClienteParaTests,
  setRepositorioUsoParaTests,
  type RepositorioUso,
} from "@/lib/ai/asistentes";
import {
  aplicarConfig,
  armarCifras,
  fmt,
  type ReporteSemanalDoc,
} from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";
import type {
  DependenciasReporte,
  PuertoObrasCron,
} from "@/lib/services/asistentes/reporteSemanalService";
import {
  crearCorreo,
  crearReportesMemoria,
  fuentesDe,
} from "@/lib/services/asistentes/__tests__/reporteSemanalDobles";
import { GET as GET_CRON } from "@/app/api/cron/reporte-semanal/route";
import { GET as GET_CONFIG, PUT as PUT_CONFIG } from "../configuracion/route";
import { POST as POST_ENVIAR } from "../enviar/route";
import { GET as GET_PDF } from "../pdf/route";
import { GET, PATCH, POST } from "../route";

const URL_BASE = "http://localhost/api/asistentes/reporte-semanal";
const H = { Authorization: "Bearer tok" };
const AUTH_OK = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "GERENTE_PROYECTO",
  payload: {},
  error: null,
};
const AUTH_ADMIN = { ...AUTH_OK, rolAplicacion: "ADMIN" };

const jsonReq = (metodo: string, url: string, body?: unknown) =>
  new Request(url, {
    method: metodo,
    headers: {
      ...H,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
const getReq = (qs: string, base = URL_BASE) =>
  new Request(`${base}?${qs}`, { headers: H });
const res = async (r: Response) => ({ status: r.status, body: await r.json() });

const CIFRAS = armarCifras({
  ...entradaCompleta(),
  generadoEn: new Date("2026-10-18T22:00:00Z"),
});
const SALIDA_IA = {
  resumen: `La obra lleva ${fmt(CIFRAS.indicadores.realAcumulado!)} % de avance real frente a ${fmt(CIFRAS.indicadores.programadoAcumulado!)} % programado en la semana.`,
  puntosAtencion: [],
};

function repoCuota(permitir = true) {
  const usado = new Map<string, number>();
  const repo: RepositorioUso = {
    async consumir(s) {
      if (!permitir) return { permitido: false, usado: 999 };
      const k = `${s.organizationId}/${s.mes}`;
      usado.set(k, (usado.get(k) ?? 0) + s.cantidad);
      return { permitido: true, usado: usado.get(k)! };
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

let mem: ReturnType<typeof crearReportesMemoria>;
let correo: ReturnType<typeof crearCorreo>;
let llamadasModelo: number;
let cuota: ReturnType<typeof repoCuota>;

function montarDeps(
  correoResultado: { ok: boolean; error?: string } = { ok: true },
) {
  mem = crearReportesMemoria();
  correo = crearCorreo(correoResultado);
  const deps: DependenciasReporte = {
    fuentes: { leer: async () => fuentesDe() },
    reportes: mem.repo,
    correo: correo.correo,
    appOrigin: "https://app.test",
    nombreOrganizacion: async () => "Constructora Demo SpA",
    retryIA: { retries: 0, baseDelayMs: 1, maxDelayMs: 1 },
  };
  holder.deps = deps;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-18T22:00:00Z")); // domingo 19:00 en Chile, semana 2026-W42
  montarDeps();
  cuota = repoCuota();
  setRepositorioUsoParaTests(cuota.repo);
  llamadasModelo = 0;
  setClienteParaTests({
    async generar() {
      llamadasModelo++;
      return { texto: JSON.stringify(SALIDA_IA) };
    },
  });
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
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  setRepositorioUsoParaTests(null);
  setClienteParaTests(null);
  vi.restoreAllMocks();
  delete process.env.CRON_SECRET;
});

async function generar(extra: Record<string, unknown> = {}) {
  return res(
    await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1", ...extra })),
  );
}

describe("seguridad y cableado común", () => {
  it("sin sesión → 401 en todas las rutas", async () => {
    verifyRequestAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ error: "no" }), { status: 401 }),
    });
    expect(
      (await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1" }))).status,
    ).toBe(401);
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(401);
    expect(
      (
        await PATCH(
          jsonReq("PATCH", URL_BASE, {
            proyectoId: "p1",
            clave: "2026-W42",
            estado: "revisado",
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await GET_CONFIG(getReq("proyectoId=p1", `${URL_BASE}/configuracion`)))
        .status,
    ).toBe(401);
    expect(
      (
        await POST_ENVIAR(
          jsonReq("POST", `${URL_BASE}/enviar`, {
            proyectoId: "p1",
            clave: "2026-W42",
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await GET_PDF(getReq("proyectoId=p1&clave=2026-W42", `${URL_BASE}/pdf`)))
        .status,
    ).toBe(401);
  });

  it("proyecto de otra organización → 404 genérico", async () => {
    assertAccesoProyecto.mockRejectedValue(
      new Error("No autorizado: el proyecto pertenece a otra organización."),
    );
    const r = await res(await GET(getReq("proyectoId=ajeno")));
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("Proyecto no encontrado.");
  });

  it("plan sin IA → 402", async () => {
    getActivePlan.mockResolvedValue("free");
    const r = await res(await GET(getReq("proyectoId=p1")));
    expect(r.status).toBe(402);
    expect(r.body.codigo).toBe("plan_sin_ia");
  });

  it("rol de solo lectura: puede LEER y descargar, pero no generar, editar ni enviar", async () => {
    await generar();
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, role: "lector" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(200);
    expect(
      (await GET_PDF(getReq("proyectoId=p1&clave=2026-W42", `${URL_BASE}/pdf`)))
        .status,
    ).toBe(200);
    expect(
      (await POST(jsonReq("POST", URL_BASE, { proyectoId: "p1" }))).status,
    ).toBe(403);
    expect(
      (
        await PATCH(
          jsonReq("PATCH", URL_BASE, {
            proyectoId: "p1",
            clave: "2026-W42",
            estado: "revisado",
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await POST_ENVIAR(
          jsonReq("POST", `${URL_BASE}/enviar`, {
            proyectoId: "p1",
            clave: "2026-W42",
          }),
        )
      ).status,
    ).toBe(403);
    // Genera y renderiza un PDF real (igual que el test de "GET pdf" de abajo):
    // bajo la carga de la suite completa supera el default de 5 s y da flaky.
  }, 60_000);

  it("rol sin permiso sobre proyectos → 403", async () => {
    verifyRequestAuth.mockResolvedValue({ ...AUTH_OK, rolAplicacion: "RRHH" });
    expect((await GET(getReq("proyectoId=p1"))).status).toBe(403);
  });

  it("los listados, ediciones y envíos no comparten contador de rate limit con la generación", async () => {
    await GET(getReq("proyectoId=p1"));
    await generar();
    const claves = checkRateLimit.mock.calls.map((k) => k[0] as string);
    expect(claves[0]).toContain("reporte-semanal-lectura");
    expect(claves[1]).toBe("asistente:reporte-semanal:u1:1.2.3.4");
  });
});

describe("POST — generar", () => {
  it("crea el borrador de la semana actual con resumen del asistente y consume UNA consulta", async () => {
    const r = await generar();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, creado: true });
    expect(r.body.reporte).toMatchObject({
      clave: "2026-W42",
      estado: "borrador",
      origen: "manual",
      organizationId: "orgA",
      proyectoId: "p1",
    });
    expect(r.body.reporte.resumen.origen).toBe("ia");
    expect(llamadasModelo).toBe(1);
    expect(cuota.total()).toBe(1);
    expect(mem.docs.has("p1/2026-W42")).toBe(true);
  });

  it("la organización sale del token, nunca del cuerpo", async () => {
    const r = await generar({ organizationId: "otra-org" });
    expect(r.body.reporte.organizationId).toBe("orgA");
  });

  it("sin cuota genera igual con la plantilla y no llama al modelo", async () => {
    setRepositorioUsoParaTests(repoCuota(false).repo);
    const r = await generar();
    expect(r.status).toBe(200);
    expect(r.body.reporte.resumen).toMatchObject({
      origen: "plantilla",
      iaNoUsada: { motivo: "cuota_agotada" },
    });
    expect(llamadasModelo).toBe(0);
  });

  it("si el modelo inventa una cifra, el reporte sale con la plantilla y la consulta se cobra", async () => {
    setClienteParaTests({
      async generar() {
        llamadasModelo++;
        return {
          texto: JSON.stringify({
            resumen: "El avance real es 91 % y el SPI es de 2,4 en la semana.",
            puntosAtencion: [],
          }),
        };
      },
    });
    const r = await generar();
    expect(r.body.reporte.resumen).toMatchObject({
      origen: "plantilla",
      iaNoUsada: { motivo: "numeros_no_verificados" },
    });
    expect(cuota.total()).toBe(1);
  });

  it("si el proveedor falla, genera con la plantilla y devuelve la consulta", async () => {
    setClienteParaTests({
      async generar() {
        throw new Error("fetch failed");
      },
    });
    const r = await generar();
    expect(r.status).toBe(200);
    expect(r.body.reporte.resumen.iaNoUsada.motivo).toBe("ia_no_disponible");
    expect(cuota.total()).toBe(0);
  });

  it("ya existe → 400 sin gastar IA; con reemplazar:true reemplaza y sube la versión", async () => {
    await generar();
    const consumoAntes = cuota.total();
    const dup = await generar();
    expect(dup.status).toBe(400);
    expect(dup.body.error).toMatch(/Ya existe/);
    expect(cuota.total()).toBe(consumoAntes);
    const r = await generar({ reemplazar: true });
    expect(r.status).toBe(200);
    expect(r.body.reporte.version).toBe(2);
  });

  it("semana explícita: la anterior se puede generar; la futura y las claves inválidas no", async () => {
    expect((await generar({ semana: "2026-W41" })).body.reporte.clave).toBe(
      "2026-W41",
    );
    expect((await generar({ semana: "2026-W44" })).status).toBe(400);
    expect((await generar({ semana: "2026-W99" })).status).toBe(400);
    expect((await generar({ semana: "hoy" })).status).toBe(400);
    expect((await generar({ semana: "2026-W53" })).status).toBe(400); // 2026 tiene 53 semanas ISO: la W53 existe, pero es futura
  });

  it("no envía correo aunque el envío esté habilitado: generar solo crea el borrador", async () => {
    mem.setConfig(
      aplicarConfig(
        null,
        {
          envioHabilitado: true,
          envioAutomatico: true,
          destinatarios: ["a@obra.cl"],
        },
        "admin",
        "2026-10-01T00:00:00Z",
      ),
    );
    await generar();
    expect(correo.enviados).toHaveLength(0);
  });

  it("falta proyectoId → 400", async () => {
    expect((await POST(jsonReq("POST", URL_BASE, {}))).status).toBe(400);
  });
});

describe("GET — lista y detalle", () => {
  it("lista los reportes (más reciente primero) con la semana actual y sin las cifras completas", async () => {
    await generar({ semana: "2026-W41" });
    await generar();
    const r = await res(await GET(getReq("proyectoId=p1")));
    expect(r.status).toBe(200);
    expect(r.body.semanaActual).toBe("2026-W42");
    expect(r.body.reportes.map((x: { clave: string }) => x.clave)).toEqual([
      "2026-W42",
      "2026-W41",
    ]);
    expect(r.body.reportes[0]).not.toHaveProperty("cifras");
    expect(r.body.reportes[0]).toMatchObject({
      estado: "borrador",
      nuevoSinRevisar: false,
    });
  });

  it("no mezcla reportes de otra organización", async () => {
    await generar();
    const ajeno = {
      ...structuredClone(mem.docs.get("p1/2026-W42")!),
      clave: "2026-W40",
      organizationId: "otra",
    } as ReporteSemanalDoc;
    mem.docs.set("p1/2026-W40", ajeno);
    const lista = await res(await GET(getReq("proyectoId=p1")));
    expect(lista.body.reportes.map((x: { clave: string }) => x.clave)).toEqual([
      "2026-W42",
    ]);
    expect((await GET(getReq("proyectoId=p1&clave=2026-W40"))).status).toBe(
      404,
    );
  });

  it("detalle con verificación de integridad; clave inválida 400; inexistente 404", async () => {
    await generar();
    const ok = await res(await GET(getReq("proyectoId=p1&clave=2026-W42")));
    expect(ok.body.reporte.integridadOk).toBe(true);
    mem.docs.get("p1/2026-W42")!.cifras.indicadores.realAcumulado = 1;
    expect(
      (await res(await GET(getReq("proyectoId=p1&clave=2026-W42")))).body
        .reporte.integridadOk,
    ).toBe(false);
    expect((await GET(getReq("proyectoId=p1&clave=../../x"))).status).toBe(400);
    expect((await GET(getReq("proyectoId=p1&clave=2026-W01"))).status).toBe(
      404,
    );
  });
});

describe("PATCH — editar y cambiar de estado", () => {
  const patch = (b: Record<string, unknown>) =>
    PATCH(
      jsonReq("PATCH", URL_BASE, { proyectoId: "p1", clave: "2026-W42", ...b }),
    );

  it("edita el resumen (queda marcado como editado) sin tocar las cifras", async () => {
    await generar();
    const antes = JSON.stringify(mem.docs.get("p1/2026-W42")!.cifras);
    const r = await res(
      await patch({ resumenTexto: "Resumen corregido por el residente." }),
    );
    expect(r.status).toBe(200);
    expect(r.body.reporte.resumen).toMatchObject({
      texto: "Resumen corregido por el residente.",
      editado: true,
      editadoPor: "u1",
    });
    expect(JSON.stringify(mem.docs.get("p1/2026-W42")!.cifras)).toBe(antes);
  });

  it("borrador → revisado → emitido; saltarse un paso o editar un emitido se rechaza", async () => {
    await generar();
    expect((await res(await patch({ estado: "emitido" }))).status).toBe(400);
    expect(
      (await res(await patch({ estado: "revisado" }))).body.reporte,
    ).toMatchObject({ estado: "revisado", revisadoPor: "u1" });
    expect(
      (await res(await patch({ estado: "emitido" }))).body.reporte.estado,
    ).toBe("emitido");
    const r = await res(await patch({ resumenTexto: "otra cosa" }));
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/emitido/);
  });

  it("rechaza campos que no se pueden editar (cifras, hash, organización) y cuerpos vacíos", async () => {
    await generar();
    expect((await patch({ cifras: {} })).status).toBe(400);
    expect((await patch({ cifrasHash: "x" })).status).toBe(400);
    expect((await patch({ organizationId: "otra" })).status).toBe(400);
    expect((await patch({})).status).toBe(400);
    expect((await patch({ resumenTexto: "   " })).status).toBe(400);
    expect((await patch({ clave: "2026-W01", resumenTexto: "x" })).status).toBe(
      404,
    );
  });

  it("no puede editar el reporte de otra organización", async () => {
    await generar();
    mem.docs.get("p1/2026-W42")!.organizationId = "otra";
    const r = await patch({ resumenTexto: "intento cruzado" });
    expect(r.status).toBe(404);
    expect(mem.docs.get("p1/2026-W42")!.resumen.texto).not.toBe(
      "intento cruzado",
    );
  });
});

describe("configuración", () => {
  const URL_CFG = `${URL_BASE}/configuracion`;
  const put = (b: Record<string, unknown>) =>
    PUT_CONFIG(jsonReq("PUT", URL_CFG, { proyectoId: "p1", ...b }));

  it("por defecto todo apagado y sin destinatarios", async () => {
    const r = await res(await GET_CONFIG(getReq("proyectoId=p1", URL_CFG)));
    expect(r.body.config).toMatchObject({
      envioHabilitado: false,
      envioAutomatico: false,
      destinatarios: [],
    });
    expect(r.body.puedeEditar).toBe(false);
  });

  it("solo ADMIN/SUPER_ADMIN pueden cambiarla; el resto recibe 403", async () => {
    expect((await put({ destinatarios: ["a@obra.cl"] })).status).toBe(403);
    verifyRequestAuth.mockResolvedValue(AUTH_ADMIN);
    const r = await res(
      await put({ destinatarios: ["A@Obra.cl"], envioHabilitado: true }),
    );
    expect(r.status).toBe(200);
    expect(r.body.config).toMatchObject({
      envioHabilitado: true,
      destinatarios: ["a@obra.cl"],
      habilitadoPor: "u1",
      envioAutomatico: false,
    });
    expect(
      (await res(await GET_CONFIG(getReq("proyectoId=p1", URL_CFG)))).body
        .puedeEditar,
    ).toBe(true);
  });

  it("valida: sin destinatarios no se habilita; correos inválidos; automático exige habilitado; campos extra", async () => {
    verifyRequestAuth.mockResolvedValue(AUTH_ADMIN);
    expect((await put({ envioHabilitado: true })).status).toBe(400);
    expect((await put({ destinatarios: ["no-es-correo"] })).status).toBe(400);
    expect(
      (await put({ destinatarios: ["a@obra.cl"], envioAutomatico: true }))
        .status,
    ).toBe(400);
    expect(
      (await put({ destinatarios: ["a@obra.cl"], organizationId: "otra" }))
        .status,
    ).toBe(400);
    await expect(mem.repo.leerConfig("p1")).resolves.toBeNull();
  });

  it("activar el envío automático queda registrado (quién y cuándo) y apagarlo lo limpia", async () => {
    verifyRequestAuth.mockResolvedValue(AUTH_ADMIN);
    const on = await res(
      await put({
        destinatarios: ["a@obra.cl"],
        envioHabilitado: true,
        envioAutomatico: true,
      }),
    );
    expect(on.body.config).toMatchObject({
      envioAutomatico: true,
      automaticoPor: "u1",
      automaticoEn: expect.any(String),
    });
    const off = await res(await put({ envioAutomatico: false }));
    expect(off.body.config).toMatchObject({
      envioAutomatico: false,
      automaticoPor: null,
      automaticoEn: null,
      envioHabilitado: true,
    });
  });
});

describe("POST enviar — solo con confirmación explícita y envío habilitado", () => {
  const enviar = (clave = "2026-W42") =>
    POST_ENVIAR(
      jsonReq("POST", `${URL_BASE}/enviar`, { proyectoId: "p1", clave }),
    );
  const patch = (b: Record<string, unknown>) =>
    PATCH(
      jsonReq("PATCH", URL_BASE, { proyectoId: "p1", clave: "2026-W42", ...b }),
    );
  const habilitar = () =>
    mem.setConfig(
      aplicarConfig(
        null,
        {
          envioHabilitado: true,
          destinatarios: ["jefe@obra.cl", "gerente@obra.cl"],
        },
        "admin",
        "2026-10-01T00:00:00Z",
      ),
    );

  it("con el envío apagado (por defecto) no sale nada", async () => {
    await generar();
    await patch({ estado: "revisado" });
    const r = await res(await enviar());
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/no está habilitado/);
    expect(correo.enviados).toHaveLength(0);
  });

  it("habilitado pero en borrador: pide revisar primero", async () => {
    await generar();
    habilitar();
    const r = await res(await enviar());
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/revisado/);
    expect(correo.enviados).toHaveLength(0);
  });

  it("revisado y habilitado: envía, registra el envío y deja el reporte emitido", async () => {
    await generar();
    await patch({ estado: "revisado" });
    habilitar();
    const r = await res(await enviar());
    expect(r.status).toBe(200);
    expect(r.body.reporte.estado).toBe("emitido");
    expect(r.body.envio).toMatchObject({
      ok: true,
      automatico: false,
      enviadoPor: "u1",
      destinatarios: ["jefe@obra.cl", "gerente@obra.cl"],
    });
    expect(correo.enviados).toHaveLength(1);
  });

  it("si el correo no sale responde 502 con el motivo, sin emitir, y lo deja registrado", async () => {
    montarDeps({
      ok: false,
      error: "El envío de correos no está configurado en el servidor.",
    });
    await generar();
    await patch({ estado: "revisado" });
    habilitar();
    const r = await res(await enviar());
    expect(r.status).toBe(502);
    expect(r.body).toMatchObject({ ok: false, codigo: "envio_fallido" });
    expect(mem.docs.get("p1/2026-W42")).toMatchObject({ estado: "revisado" });
    expect(mem.docs.get("p1/2026-W42")!.envios[0].ok).toBe(false);
  });

  it("no envía reportes de otra organización ni de semanas inexistentes", async () => {
    await generar();
    await patch({ estado: "revisado" });
    habilitar();
    mem.docs.get("p1/2026-W42")!.organizationId = "otra";
    expect((await enviar()).status).toBe(404);
    expect((await enviar("2026-W01")).status).toBe(404);
    expect(correo.enviados).toHaveLength(0);
  });

  it("rechaza cuerpos con campos de más (no se puede inyectar destinatarios)", async () => {
    await generar();
    const r = await POST_ENVIAR(
      jsonReq("POST", `${URL_BASE}/enviar`, {
        proyectoId: "p1",
        clave: "2026-W42",
        destinatarios: ["x@y.cl"],
      }),
    );
    expect(r.status).toBe(400);
  });
});

describe("GET pdf", () => {
  it("devuelve un PDF con el nombre de la obra y la semana", async () => {
    await generar();
    const r = await GET_PDF(
      getReq("proyectoId=p1&clave=2026-W42", `${URL_BASE}/pdf`),
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("content-disposition")).toContain(
      "Reporte_semanal_2026-W42_Edificio_Los_Alerces.pdf",
    );
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(
      Buffer.from(await r.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
  }, 60_000);

  it("clave inválida 400; inexistente o de otra organización 404", async () => {
    await generar();
    expect(
      (await GET_PDF(getReq("proyectoId=p1&clave=x", `${URL_BASE}/pdf`)))
        .status,
    ).toBe(400);
    expect(
      (await GET_PDF(getReq("proyectoId=p1&clave=2026-W01", `${URL_BASE}/pdf`)))
        .status,
    ).toBe(404);
    mem.docs.get("p1/2026-W42")!.organizationId = "otra";
    expect(
      (await GET_PDF(getReq("proyectoId=p1&clave=2026-W42", `${URL_BASE}/pdf`)))
        .status,
    ).toBe(404);
  });
});

describe("cron /api/cron/reporte-semanal", () => {
  const OBRAS = [
    { organizationId: "orgA", proyectoId: "p1", plan: "pro" },
    { organizationId: "orgB", proyectoId: "p2", plan: "pro" },
  ];
  const cron = (token?: string) =>
    GET_CRON(
      new NextRequest("http://localhost/api/cron/reporte-semanal", {
        headers:
          token === undefined ? {} : { authorization: `Bearer ${token}` },
      }),
    );

  beforeEach(() => {
    holder.obras = {
      async listar() {
        return OBRAS;
      },
      iaPara: () => ({
        consumir: async () => ({ mes: "2026-10" }),
        devolver: async () => {},
      }),
    } satisfies PuertoObrasCron;
    process.env.CRON_SECRET = "secreto-de-prueba";
  });

  it("sin cabecera, con secreto equivocado o sin CRON_SECRET configurado → 401 y no hace nada", async () => {
    expect((await cron()).status).toBe(401);
    expect((await cron("otro")).status).toBe(401);
    expect((await cron("secreto-de-prueba-")).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await cron("")).status).toBe(401);
    expect((await cron("undefined")).status).toBe(401);
    expect(mem.docs.size).toBe(0);
  });

  it("fuera de la ventana (domingo 17:59 hora de Chile) responde ejecutado:false", async () => {
    vi.setSystemTime(new Date("2026-07-12T21:59:00Z"));
    const r = await res(await cron("secreto-de-prueba"));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      ok: true,
      ejecutado: false,
      motivo: "antes_de_hora",
    });
    expect(mem.docs.size).toBe(0);
  });

  it("dentro de la ventana genera SOLO borradores y no envía correo si no está activado", async () => {
    const r = await res(await cron("secreto-de-prueba"));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      ok: true,
      ejecutado: true,
      generados: 2,
      correosEnviados: 0,
      semana: "2026-W42",
      horaLocal: "19:00",
    });
    expect([...mem.docs.values()].map((d) => d.estado)).toEqual([
      "borrador",
      "borrador",
    ]);
    expect(correo.enviados).toHaveLength(0);
  });

  it("segunda ejecución del mismo domingo: idempotente", async () => {
    await cron("secreto-de-prueba");
    const r = await res(await cron("secreto-de-prueba"));
    expect(r.body).toMatchObject({ generados: 0, yaExistian: 2 });
    expect(mem.docs.size).toBe(2);
  });

  it("si falla la lectura de obras responde 500 genérico, sin detalles internos", async () => {
    holder.obras = {
      async listar() {
        throw new Error("secreto interno: credenciales xyz");
      },
      iaPara: () => ({
        consumir: async () => ({ mes: "x" }),
        devolver: async () => {},
      }),
    };
    const r = await res(await cron("secreto-de-prueba"));
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain("xyz");
  });
});
