import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  fetchMock: vi.fn(),
  /** Firestore simulado: ruta completa del documento -> datos. */
  docs: new Map<string, Record<string, unknown>>(),
  /** Documentos agregados con `.add()` (integration_logs). */
  agregados: [] as Array<{ coleccion: string; datos: Record<string, unknown> }>,
  /** Rutas de documento leídas con `.get()`. */
  lecturas: [] as string[],
}));

/**
 * Firestore mínimo por ruta: `doc().get()`, `collection().doc()`,
 * `where().limit().get()` y `add()`. Basta para la ruta bajo prueba y deja
 * registrado qué documentos se leyeron.
 */
function instantanea(path: string) {
  return {
    exists: m.docs.has(path),
    id: path.split("/").pop(),
    data: () => m.docs.get(path),
  };
}
function coleccion(ruta: string): unknown {
  return {
    doc: (id: string) => documento(`${ruta}/${id}`),
    add: async (datos: Record<string, unknown>) => {
      m.agregados.push({ coleccion: ruta, datos });
    },
    where: (campo: string, _op: string, valor: unknown) => ({
      limit: (n: number) => ({
        get: async () => {
          const prefijo = `${ruta}/`;
          const hijos = [...m.docs.keys()]
            .filter(
              (k) =>
                k.startsWith(prefijo) &&
                !k.slice(prefijo.length).includes("/") &&
                m.docs.get(k)?.[campo] === valor,
            )
            .slice(0, n);
          return {
            empty: hijos.length === 0,
            size: hijos.length,
            docs: hijos.map(instantanea),
          };
        },
      }),
    }),
  };
}
function documento(ruta: string): unknown {
  return {
    get: async () => {
      m.lecturas.push(ruta);
      return instantanea(ruta);
    },
    collection: (nombre: string) => coleccion(`${ruta}/${nombre}`),
  };
}

// El tope por persona se prueba en `limitesPorUsuario.test.ts`; aquí el mismo uid hace muchas llamadas.
vi.mock("@/lib/security/limiteUsuario", () => ({ limitar: async () => null }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => ({ collection: (nombre: string) => coleccion(nombre) }),
}));
vi.mock("@/lib/security/urlSaliente", () => ({
  validarUrlSaliente: async (u: string) => ({ ok: true, url: new URL(u), ips: ["93.184.216.34"] }),
}));

import { POST } from "../route";

const peticion = (body: unknown = { edp: { proyectoId: "p1", numeroEdp: 1 } }) =>
  ({
    headers: { get: (k: string) => (k.toLowerCase() === "authorization" ? "Bearer tok" : null) },
    cookies: { get: () => undefined },
    json: async () => body,
  }) as never;

/** EDP tal como lo guarda `generarBorradorEDP` (nombres de `EstadoDePago`). */
const EDP_GUARDADO = {
  organizationId: "o1",
  projectId: "p1",
  numeroEdp: 1,
  nombreCorto: "EDP N° 1",
  fechaCorte: "2026-10-31",
  fechaEmision: "2026-11-02T12:00:00.000Z",
  porcentajeAvanceAcumulado: 42.5,
  montoNetoCobrado: 1_000_000,
  montoIvaCobrado: 190_000,
  montoTotalCobrado: 1_190_000,
  porcentajeRetencionGarantia: 5,
  montoRetencionGarantia: 50_000,
  montoLiquidoAPagar: 1_140_000,
  facturado: true,
  flujoEstado: "facturado",
  // Campos internos que NO forman parte del contrato con el ERP.
  creadoPor: "uid-interno",
  lineas: [{ partidaId: "x" }],
};

/** Lo que el ERP externo debe recibir en `edp`: el contrato de siempre. */
const EDP_ESPERADO = {
  proyectoId: "p1",
  proyectoNombre: "Obra Uno",
  numeroEdp: 1,
  nombreCorto: "EDP N° 1",
  fechaCorte: "2026-10-31",
  fechaEmision: "2026-11-02T12:00:00.000Z",
  porcentajeAvanceAcumulado: 42.5,
  montoNetoCobrado: 1_000_000,
  iva: 190_000,
  montoTotal: 1_190_000,
  porcentajeRetencionGarantia: 5,
  retencion: 50_000,
  liquidoAPagar: 1_140_000,
  estadoFlujo: "facturado",
};

beforeEach(() => {
  vi.clearAllMocks();
  m.docs.clear();
  m.agregados.length = 0;
  m.lecturas.length = 0;
  m.docs.set("organizaciones/o1/config/erp_webhook", {
    activo: true,
    webhookUrl: "https://erp.example.com/hook",
    nombre: "ERP",
  });
  m.docs.set("proyectos/p1", { organizationId: "o1", nombre: "Obra Uno" });
  m.docs.set("proyectos/p1/estados_de_pago/e1", { ...EDP_GUARDADO });
  // Proyecto de OTRA organización, con un EDP propio.
  m.docs.set("proyectos/p2", { organizationId: "o2", nombre: "Obra Ajena" });
  m.docs.set("proyectos/p2/estados_de_pago/e9", {
    ...EDP_GUARDADO,
    organizationId: "o2",
    projectId: "p2",
  });
  vi.stubGlobal("fetch", m.fetchMock);
  m.fetchMock.mockResolvedValue(new Response("ok", { status: 200 }));
  m.verifyIdToken.mockResolvedValue({ uid: "u", organizationId: "o1", role: "editor", rolAplicacion: "CONTADOR" });
});

/** Cuerpo JSON que recibió el ERP en la primera llamada a `fetch`. */
const enviadoAlErp = () => JSON.parse(String(m.fetchMock.mock.calls[0][1].body));

describe("POST /api/integraciones/erp-webhook", () => {
  it("rechaza al rol de solo lectura sin llamar al ERP", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u", organizationId: "o1", role: "lector" });
    const res = await POST(peticion());
    expect(res.status).toBe(403);
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("no sigue redirecciones hacia otros destinos (anti-SSRF)", async () => {
    const res = await POST(peticion());
    expect(res.status).toBe(200);
    expect(m.fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("una respuesta 30x se trata como fallo, no se sigue", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    m.fetchMock.mockResolvedValue(new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
    const p = POST(peticion());
    await vi.runAllTimersAsync();
    const res = await p;
    vi.useRealTimers();
    expect((await res.json()).ok).toBe(false);
    expect(m.fetchMock).toHaveBeenCalledTimes(3);
    for (const c of m.fetchMock.mock.calls) expect(c[0]).toBe("https://erp.example.com/hook");
  });
});

describe("POST /api/integraciones/erp-webhook — el EDP sale del servidor", () => {
  it("envía al ERP los datos guardados (contrato intacto) y descarta lo que mande el cliente", async () => {
    const res = await POST(
      peticion({
        edp: {
          proyectoId: "p1",
          id: "e1",
          // Todo esto lo calcula/inventa el cliente y NO debe llegar al ERP:
          montoTotal: 999_999_999,
          iva: -1,
          proyectoNombre: "Otro nombre",
          estadoFlujo: "pagado",
          campoArbitrario: "x".repeat(50_000),
          organizationId: "o2",
        },
      }),
    );
    expect(res.status).toBe(200);

    const cuerpo = enviadoAlErp();
    expect(cuerpo.organizationId).toBe("o1");
    expect(cuerpo.edp).toEqual({ ...EDP_ESPERADO, monedaIso: "CLP" });
    expect(JSON.stringify(cuerpo)).not.toContain("campoArbitrario");
    // Tampoco se filtran campos internos del documento que no son del contrato.
    expect(cuerpo.edp).not.toHaveProperty("creadoPor");
    expect(cuerpo.edp).not.toHaveProperty("lineas");
  });

  it("el log de auditoría guarda el payload del servidor, no el del cliente", async () => {
    await POST(
      peticion({ edp: { proyectoId: "p1", id: "e1", campoArbitrario: "x".repeat(50_000) } }),
    );
    const log = m.agregados.find((a) => a.coleccion === "integration_logs");
    expect(log).toBeDefined();
    expect(log!.datos.payload).toEqual(EDP_ESPERADO);
    expect(JSON.stringify(log!.datos)).not.toContain("campoArbitrario");
  });

  it("mantiene el contrato anterior: el EDP también se puede pedir por proyectoId + numeroEdp", async () => {
    const res = await POST(peticion({ edp: { proyectoId: "p1", numeroEdp: "1" } }));
    expect(res.status).toBe(200);
    expect(enviadoAlErp().edp).toEqual({ ...EDP_ESPERADO, monedaIso: "CLP" });
  });

  it("EDP antiguos: fechas como Timestamp/Date salen en ISO y el estado se deduce de 'facturado'", async () => {
    m.docs.set("proyectos/p1/estados_de_pago/e4", {
      ...EDP_GUARDADO,
      numeroEdp: 4,
      fechaCorte: { toDate: () => new Date("2026-09-30T00:00:00.000Z") },
      fechaEmision: new Date("2026-10-02T12:00:00.000Z"),
      flujoEstado: undefined,
    });
    const res = await POST(peticion({ edp: { proyectoId: "p1", id: "e4" } }));
    expect(res.status).toBe(200);
    expect(enviadoAlErp().edp).toMatchObject({
      numeroEdp: 4,
      fechaCorte: "2026-09-30T00:00:00.000Z",
      fechaEmision: "2026-10-02T12:00:00.000Z",
      estadoFlujo: "facturado",
    });
  });

  it("un EDP de un proyecto de OTRA organización responde 404 y no llama al ERP", async () => {
    const res = await POST(peticion({ edp: { proyectoId: "p2", id: "e9" } }));
    expect(res.status).toBe(404);
    expect(m.fetchMock).not.toHaveBeenCalled();
    expect(m.agregados).toHaveLength(0);
  });

  it("proyecto ajeno, proyecto inexistente y EDP inexistente dan la misma respuesta (sin oráculo)", async () => {
    const ajeno = await POST(peticion({ edp: { proyectoId: "p2", id: "e9" } }));
    const sinProyecto = await POST(peticion({ edp: { proyectoId: "no-existe", id: "e9" } }));
    const sinEdp = await POST(peticion({ edp: { proyectoId: "p1", id: "no-existe" } }));
    expect([ajeno.status, sinProyecto.status, sinEdp.status]).toEqual([404, 404, 404]);
    const cuerpoAjeno = await ajeno.json();
    expect(await sinProyecto.json()).toEqual(cuerpoAjeno);
    expect(await sinEdp.json()).toEqual(cuerpoAjeno);
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("un EDP que declara otra organización se rechaza aunque el proyecto sea propio", async () => {
    m.docs.set("proyectos/p1/estados_de_pago/e2", { ...EDP_GUARDADO, organizationId: "o2" });
    const res = await POST(peticion({ edp: { proyectoId: "p1", id: "e2" } }));
    expect(res.status).toBe(404);
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("no se puede salir del proyecto con un id que contenga '/'", async () => {
    const res = await POST(
      peticion({ edp: { proyectoId: "p1", id: "../../p2/estados_de_pago/e9" } }),
    );
    expect(res.status).toBe(400);
    expect(m.fetchMock).not.toHaveBeenCalled();
    expect(m.lecturas.some((r) => r.startsWith("proyectos/p2"))).toBe(false);
  });

  it("ids que Firestore prohíbe ('..', '__x__') dan 400, no 500", async () => {
    for (const edp of [
      { proyectoId: "..", id: "e1" },
      { proyectoId: "p1", id: ".." },
      { proyectoId: "__reservado__", id: "e1" },
    ]) {
      const res = await POST(peticion({ edp }));
      expect(res.status).toBe(400);
    }
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("falta el proyectoId o el identificador del EDP -> 400", async () => {
    for (const body of [
      { edp: { numeroEdp: 1 } },
      { edp: { proyectoId: "p1" } },
      { edp: { proyectoId: "p1", numeroEdp: 0 } },
      { edp: "texto" },
      {},
      null,
    ]) {
      const res = await POST(peticion(body));
      expect(res.status).toBe(400);
    }
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("si el correlativo está repetido en el proyecto pide el id (409) en vez de adivinar", async () => {
    m.docs.set("proyectos/p1/estados_de_pago/e3", { ...EDP_GUARDADO });
    const res = await POST(peticion({ edp: { proyectoId: "p1", numeroEdp: 1 } }));
    expect(res.status).toBe(409);
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("sin webhook activo responde como antes (200 ok:false) sin leer el EDP", async () => {
    m.docs.set("organizaciones/o1/config/erp_webhook", {
      activo: false,
      webhookUrl: "https://erp.example.com/hook",
      nombre: "ERP",
    });
    const res = await POST(peticion({ edp: { proyectoId: "p2", id: "e9" } }));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(false);
    expect(m.fetchMock).not.toHaveBeenCalled();
    expect(m.lecturas.some((r) => r.startsWith("proyectos/"))).toBe(false);
  });
});
