import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => {
  const store: Record<string, Record<string, unknown>> = {};
  const deadLetters: Record<string, Record<string, unknown>> = {};
  const batchSets: { id: string; data: Record<string, unknown>; opts: unknown }[] = [];
  return {
    store,
    deadLetters,
    batchSets,
    integracion: { ticket: undefined as unknown },
    integracionError: false,
    commitError: false,
    getError: new Set<string>(),
    deleted: [] as string[],
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    batch: () => {
      const pendientes: { id: string; data: Record<string, unknown>; opts: unknown }[] = [];
      return {
        set: (ref: { id: string }, data: Record<string, unknown>, opts: unknown) => {
          pendientes.push({ id: ref.id, data, opts });
        },
        commit: async () => {
          if (h.commitError) throw new Error("commit falló");
          h.batchSets.push(...pendientes);
        },
      };
    },
    collection: (name: string) => ({
      doc: (id: string) => {
        if (name === "organizaciones") {
          return {
            collection: () => ({
              doc: () => ({
                get: async () => {
                  if (h.integracionError) throw new Error("sin permiso");
                  return { data: () => h.integracion };
                },
              }),
            }),
          };
        }
        return {
          id,
          get: async () => {
            if (h.getError.has(id)) throw new Error("boom " + id);
            const d = h.store[id];
            return { exists: d !== undefined, data: () => d };
          },
          set: async (data: Record<string, unknown>) => {
            if (name === "licitaciones_dead_letter") h.deadLetters[id] = data;
            else h.batchSets.push({ id, data, opts: "directo" });
          },
        };
      },
      limit: () => ({
        get: async () => ({
          docs: Object.entries(h.deadLetters).map(([id, data]) => ({
            id,
            data: () => data,
            ref: { delete: async () => { h.deleted.push(id); delete h.deadLetters[id]; } },
          })),
        }),
      }),
    }),
  }),
}));

import { syncMercadoPublico, getTicketForOrg, reconciliarDeadLetters } from "../mercadoPublicoSyncService";
import { reiniciarInterruptores } from "@/lib/infrastructure/fetchConTimeout";

const TICKET = "ticket-de-prueba-123";

const raw = (over: Record<string, unknown> = {}) => ({
  CodigoExterno: "5432-23-LE23",
  Nombre: "Construcción de sede social",
  FechaCierre: "2099-01-01T00:00:00",
  CodigoEstado: 5,
  MontoEstimado: 100_000_000,
  Comprador: { NombreOrganismo: "Municipalidad X", RegionUnidad: "Región de Valparaíso" },
  ...over,
});

const respuesta = (listado: unknown[], pag?: { Pagina: number; TotalRegistros: number }) =>
  ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => ({ Listado: listado, ...(pag ? { Paginacion: { Registros: 20, ...pag } } : {}) }),
  }) as unknown as Response;

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  for (const k of Object.keys(h.store)) delete h.store[k];
  for (const k of Object.keys(h.deadLetters)) delete h.deadLetters[k];
  h.batchSets.length = 0;
  h.deleted.length = 0;
  h.integracion = { ticket: undefined };
  h.integracionError = false;
  h.commitError = false;
  h.getError.clear();
  vi.stubEnv("MERCADO_PUBLICO_TICKET", TICKET);
  reiniciarInterruptores();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  // sin esperas reales entre lotes ni reintentos
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => {
    fn();
    return 0;
  }) as never);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getTicketForOrg", () => {
  it("prefiere el ticket de la organización sobre el del entorno", async () => {
    h.integracion = { ticket: "ticket-de-la-organizacion" };
    expect(await getTicketForOrg("org1")).toBe("ticket-de-la-organizacion");
  });

  it("cae al del entorno si la organización no tiene uno válido", async () => {
    h.integracion = { ticket: "corto" };
    expect(await getTicketForOrg("org1")).toBe(TICKET);
    expect(await getTicketForOrg()).toBe(TICKET);
  });

  it("cae al del entorno si Firestore falla", async () => {
    h.integracionError = true;
    expect(await getTicketForOrg("org1")).toBe(TICKET);
  });

  it("sin ninguno devuelve null", async () => {
    vi.stubEnv("MERCADO_PUBLICO_TICKET", "");
    expect(await getTicketForOrg("org1")).toBeNull();
  });
});

describe("syncMercadoPublico", () => {
  it("sin ticket no sincroniza ni inventa datos", async () => {
    vi.stubEnv("MERCADO_PUBLICO_TICKET", "");
    const r = await syncMercadoPublico("publicada", 1);
    expect(r.errores[0]).toMatch(/Sin ticket/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(h.batchSets).toHaveLength(0);
  });

  it("guarda las licitaciones nuevas con su mapeo y marca de sincronización", async () => {
    fetchMock.mockResolvedValue(respuesta([raw({ Tipo: 5 })]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r).toMatchObject({ nuevas: 1, actualizadas: 0, sinCambios: 0, errores: [] });
    const guardado = h.batchSets[0];
    expect(guardado.id).toBe("5432-23-LE23");
    expect(guardado.opts).toEqual({ merge: true });
    expect(guardado.data).toMatchObject({
      organismo: "Municipalidad X",
      objeto: "Construcción de sede social",
      tipo: "LP",
      monto: 100_000_000,
      estadoMP: "Publicada",
      etapaLocal: "Prospectos",
      _syncHash: "5432-23-LE23:2099-01-01T00:00:00:5:100000000",
    });
  });

  it("llama a la API con el ticket, el estado y la página", async () => {
    fetchMock.mockResolvedValue(respuesta([]));
    await syncMercadoPublico("cerrada", 1);
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("estado=cerrada");
    expect(url).toContain("pagina=1");
    expect(url).toContain(`ticket=${TICKET}`);
  });

  it("no reescribe lo que no cambió y cuenta actualizadas aparte", async () => {
    h.store["5432-23-LE23"] = {
      _syncHash: "5432-23-LE23:2099-01-01T00:00:00:5:100000000",
      etapaLocal: "Estudio",
    };
    h.store["OTRA-1-LE23"] = { _syncHash: "viejo", etapaLocal: "Estudio" };
    fetchMock.mockResolvedValue(respuesta([raw(), raw({ CodigoExterno: "OTRA-1-LE23" })]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r).toMatchObject({ nuevas: 0, actualizadas: 1, sinCambios: 1 });
    expect(h.batchSets).toHaveLength(1);
  });

  it("al actualizar conserva la etapa que el usuario ya le había asignado", async () => {
    h.store["OTRA-1-LE23"] = { _syncHash: "viejo", etapaLocal: "Estudio" };
    fetchMock.mockResolvedValue(respuesta([raw({ CodigoExterno: "OTRA-1-LE23" })]));
    await syncMercadoPublico("publicada", 1);
    expect(h.batchSets[0].data.etapaLocal).toBe("Estudio");
  });

  it("deduce el tipo del código externo si la API no lo trae, y cae a LE", async () => {
    fetchMock.mockResolvedValue(
      respuesta([
        raw({ CodigoExterno: "1-2-LP23" }),
        raw({ CodigoExterno: "1-3-XX23" }),
        raw({ CodigoExterno: "sin-formato" }),
      ]),
    );
    await syncMercadoPublico("publicada", 1);
    const tipos = Object.fromEntries(h.batchSets.map((b) => [b.id, b.data.tipo]));
    expect(tipos).toEqual({ "1-2-LP23": "LP", "1-3-XX23": "LE", "sin-formato": "LE" });
  });

  it("mapea el estado de Mercado Público y asume 'Publicada' si no lo reconoce", async () => {
    fetchMock.mockResolvedValue(
      respuesta([
        raw({ CodigoExterno: "a", CodigoEstado: 6 }),
        raw({ CodigoExterno: "b", CodigoEstado: 8 }),
        raw({ CodigoExterno: "c", CodigoEstado: 9 }),
        raw({ CodigoExterno: "d", CodigoEstado: 99 }),
      ]),
    );
    await syncMercadoPublico("publicada", 1);
    expect(h.batchSets.map((b) => b.data.estadoMP)).toEqual(["Cerrada", "Adjudicada", "Desierta", "Publicada"]);
  });

  it("puntúa por palabras clave de obra y penaliza rubros no constructivos", async () => {
    fetchMock.mockResolvedValue(
      respuesta([
        raw({ CodigoExterno: "a", Nombre: "Pavimentación y construcción de calle" }), // 60+5+5
        raw({ CodigoExterno: "b", Nombre: "Servicio de aseo y catering" }), // 60-20-20
        raw({ CodigoExterno: "c", Nombre: "Otra cosa" }),
      ]),
    );
    await syncMercadoPublico("publicada", 1);
    expect(h.batchSets.map((b) => b.data.matchScore)).toEqual([70, 20, 60]);
  });

  it("levanta alertas determinísticas: monto alto, restauración y cierre inminente", async () => {
    const manana = new Date(Date.now() + 2 * 86_400_000).toISOString();
    fetchMock.mockResolvedValue(
      respuesta([
        raw({
          CodigoExterno: "a",
          Nombre: "Restauración de monumento",
          MontoEstimado: 600_000_000,
          FechaCierre: manana,
        }),
        raw({ CodigoExterno: "b" }),
      ]),
    );
    await syncMercadoPublico("publicada", 1);
    const [a, b] = h.batchSets.map((x) => x.data.redFlags as string[]);
    expect(a).toHaveLength(3);
    expect(a.join(" ")).toMatch(/\$500M/);
    expect(a.join(" ")).toMatch(/restauración/i);
    expect(a.join(" ")).toMatch(/días para cierre/);
    expect(b).toEqual([]);
  });

  it("usa valores por defecto cuando faltan datos del comprador y del monto", async () => {
    fetchMock.mockResolvedValue(respuesta([raw({ Comprador: undefined, MontoEstimado: undefined })]));
    await syncMercadoPublico("publicada", 1);
    expect(h.batchSets[0].data).toMatchObject({ organismo: "Desconocido", region: "RM", monto: 0 });
  });

  it("reintenta ante un error HTTP y se recupera", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 503, headers: { get: () => null } } as unknown as Response)
      .mockResolvedValueOnce(respuesta([raw()]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(r.nuevas).toBe(1);
  });

  it("respeta el límite de tasa (429) y reintenta", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 429, headers: { get: () => "2" } } as unknown as Response)
      .mockResolvedValueOnce(respuesta([raw()]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r.nuevas).toBe(1);
  });

  it("EST-09: un Retry-After desmedido se acota (no duerme minutos)", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 429, headers: { get: () => "9999" } } as unknown as Response)
      .mockResolvedValueOnce(respuesta([raw()]));
    await syncMercadoPublico("publicada", 1);
    const esperas = (setTimeout as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[1] as number);
    expect(Math.max(...esperas.filter((n) => typeof n === "number"))).toBeLessThanOrEqual(20_000);
  });

  it("EST-09: cada llamada a Mercado Público lleva una señal de tiempo límite", async () => {
    fetchMock.mockResolvedValue(respuesta([]));
    await syncMercadoPublico("publicada", 1);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("tras agotar los reintentos termina sin explotar", async () => {
    fetchMock.mockRejectedValue(new Error("red caída"));
    const r = await syncMercadoPublico("publicada", 2);
    expect(fetchMock).toHaveBeenCalledTimes(3); // un solo intento de página: 3 reintentos y corta
    expect(r.nuevas).toBe(0);
  });

  it("deja en dead-letter la licitación que falla sin frenar a las demás", async () => {
    h.getError.add("mala");
    fetchMock.mockResolvedValue(respuesta([raw({ CodigoExterno: "mala" }), raw({ CodigoExterno: "buena" })]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r.nuevas).toBe(1);
    expect(r.errores[0]).toMatch(/^mala: boom mala/);
    expect(r.deadLetters).toEqual(["mala"]);
    expect(h.deadLetters.mala.error).toMatch(/boom/);
  });

  it("si el commit del lote falla, lo informa", async () => {
    h.commitError = true;
    fetchMock.mockResolvedValue(respuesta([raw()]));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r.errores.some((e) => /Batch commit error/.test(e))).toBe(true);
  });

  it("pagina hasta agotar los registros y no pide páginas de más", async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta([raw({ CodigoExterno: "a" })], { Pagina: 1, TotalRegistros: 25 }))
      .mockResolvedValueOnce(respuesta([raw({ CodigoExterno: "b" })], { Pagina: 2, TotalRegistros: 25 }));
    const r = await syncMercadoPublico("publicada", 5);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(r.nuevas).toBe(2);
  });

  it("respeta el máximo de páginas pedido", async () => {
    fetchMock.mockResolvedValue(respuesta([raw()], { Pagina: 1, TotalRegistros: 1000 }));
    await syncMercadoPublico("publicada", 2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("procesa en lotes de 10", async () => {
    const muchas = Array.from({ length: 25 }, (_, i) => raw({ CodigoExterno: `lic-${i}` }));
    fetchMock.mockResolvedValue(respuesta(muchas));
    const r = await syncMercadoPublico("publicada", 1);
    expect(r.nuevas).toBe(25);
    expect(h.batchSets).toHaveLength(25);
  });
});

describe("reconciliarDeadLetters", () => {
  it("reintenta las licitaciones fallidas, las guarda y las saca de la cola", async () => {
    h.deadLetters["x-1-LE23"] = { raw: JSON.stringify(raw({ CodigoExterno: "x-1-LE23" })), error: "e" };
    const r = await reconciliarDeadLetters();
    expect(r).toEqual({ reintentados: 1, resueltos: 1 });
    expect(h.deleted).toEqual(["x-1-LE23"]);
    expect(h.batchSets[0]).toMatchObject({
      id: "x-1-LE23",
      data: { _recoveredFromDeadLetter: true, etapaLocal: "Prospectos" },
    });
  });

  it("si el registro está corrupto lo cuenta como reintentado pero no resuelto", async () => {
    h.deadLetters["roto"] = { raw: "{no es json", error: "e" };
    const r = await reconciliarDeadLetters();
    expect(r).toEqual({ reintentados: 1, resueltos: 0 });
    expect(h.deleted).toEqual([]);
  });
});
