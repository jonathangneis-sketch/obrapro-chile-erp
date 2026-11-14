import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  firebase: { isFirebaseReady: true },
  docs: {} as Record<string, unknown>,
  getDocError: false,
  historial: [] as unknown[],
  cache: new Map<string, unknown>(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({
  db: {},
  get isFirebaseReady() {
    return h.firebase.isFirebaseReady;
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (...args: unknown[]) => {
    // doc(db, a, b, c...) o doc(collectionRef) para ids nuevos
    const first = args[0] as { _path?: string };
    if (first && typeof first === "object" && "_path" in first) {
      return { _path: `${first._path}/nuevo` };
    }
    return { _path: (args.slice(1) as string[]).join("/") };
  },
  collection: (base: { _path: string } | unknown, ...segs: string[]) => {
    const b = base as { _path?: string };
    return { _path: [b._path, ...segs].filter(Boolean).join("/") };
  },
  getDoc: async (ref: { _path: string }) => {
    if (h.getDocError) throw new Error("offline");
    const d = h.docs[ref._path];
    return { exists: () => d !== undefined, data: () => d };
  },
  getDocs: async () => ({ docs: h.historial.map((d) => ({ data: () => d })) }),
  query: (c: unknown) => c,
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: () => "TS",
  writeBatch: () => ({ set: h.batchSet, commit: h.batchCommit }),
}));
vi.mock("@/lib/utils/storage", () => ({
  safeGetItem: (k: string, def: unknown) => (h.cache.has(k) ? h.cache.get(k) : def),
  safeSetItem: (k: string, v: unknown) => void h.cache.set(k, v),
}));
vi.mock("@/lib/engines/CalculationEngine", () => ({
  CalculationEngine: { generateAuditLog: h.audit },
}));

import { configuracionEconomicaService, convertirLineaAnterior } from "../configuracionEconomicaService";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia";

const nueva = (over: Record<string, unknown> = {}) => {
  const { version: _v, vigenciaDesde: _vd, ...base } = CONFIGURACION_ECONOMICA_DEFAULT;
  void _v;
  void _vd;
  return { ...base, ...over } as never;
};

const cfgProyecto = { ...CONFIGURACION_ECONOMICA_DEFAULT, ambito: "proyecto", proyectoId: "p1", version: 3 };
const cfgGlobal = { ...CONFIGURACION_ECONOMICA_DEFAULT, version: 5, gastosGenerales: { pct: 15, base: "CD" } };

beforeEach(() => {
  vi.clearAllMocks();
  h.firebase.isFirebaseReady = true;
  h.getDocError = false;
  h.historial = [];
  h.cache.clear();
  for (const k of Object.keys(h.docs)) delete h.docs[k];
  h.batchCommit.mockResolvedValue(undefined);
  h.audit.mockResolvedValue({ integrityHash: "hash123" });
});

describe("lectura (vigente = proyecto → global → semilla)", () => {
  it("prefiere el override del proyecto", async () => {
    h.docs["proyectos/p1/configuracion/economica"] = cfgProyecto;
    h.docs["configuracion_economica/global"] = cfgGlobal;
    expect((await configuracionEconomicaService.getVigente("p1")).version).toBe(3);
  });

  it("sin override del proyecto usa el global de la organización", async () => {
    h.docs["configuracion_economica/global"] = cfgGlobal;
    expect((await configuracionEconomicaService.getVigente("p1")).version).toBe(5);
    expect((await configuracionEconomicaService.getVigente()).version).toBe(5);
  });

  it("sin nada guardado devuelve la semilla del código", async () => {
    const c = await configuracionEconomicaService.getVigente("p1");
    expect(c).toBe(CONFIGURACION_ECONOMICA_DEFAULT);
    expect(c.actualizadoPor).toBe("sistema");
  });

  it("sin red sirve la última copia en caché, o la semilla si no hay", async () => {
    h.docs["configuracion_economica/global"] = cfgGlobal;
    await configuracionEconomicaService.getGlobal(); // llena la caché
    h.getDocError = true;
    expect((await configuracionEconomicaService.getGlobal()).version).toBe(5);

    h.cache.clear();
    expect(await configuracionEconomicaService.getGlobal()).toBe(CONFIGURACION_ECONOMICA_DEFAULT);
    expect(await configuracionEconomicaService.getDeProyecto("p1")).toBeNull();
  });

  it("modo demo (sin Firebase) lee solo de la caché local", async () => {
    h.firebase.isFirebaseReady = false;
    h.docs["configuracion_economica/global"] = cfgGlobal;
    expect(await configuracionEconomicaService.getGlobal()).toBe(CONFIGURACION_ECONOMICA_DEFAULT);
    h.cache.set("proyecto_p1_config_economica", cfgProyecto);
    expect((await configuracionEconomicaService.getDeProyecto("p1"))?.version).toBe(3);
  });
});

describe("guardar", () => {
  it("la semilla del código cuenta como versión 1: el primer guardado es la 2 y luego suben de a una", async () => {
    const v2 = await configuracionEconomicaService.guardar(nueva(), "u1", "inicial");
    expect(v2.version).toBe(2);

    h.docs["configuracion_economica/global"] = { ...cfgGlobal, version: 7 };
    const v8 = await configuracionEconomicaService.guardar(nueva(), "u1", "ajuste");
    expect(v8.version).toBe(8);
  });

  it("deja constancia de quién, por qué y desde cuándo (ya no es la semilla)", async () => {
    const v = await configuracionEconomicaService.guardar(nueva(), "u1", "contrato 123");
    expect(v).toMatchObject({ actualizadoPor: "u1", razon: "contrato 123" });
    expect(v.vigenciaDesde).not.toBe(CONFIGURACION_ECONOMICA_DEFAULT.vigenciaDesde);
  });

  it("escribe el vigente y su copia en el historial con el hash de integridad, en un solo lote", async () => {
    await configuracionEconomicaService.guardar(nueva(), "u1", "x");
    expect(h.batchSet).toHaveBeenCalledTimes(2); // global: vigente + historial (sin audit_logs de proyecto)
    expect(h.batchSet.mock.calls[0][0]._path).toBe("configuracion_economica/global");
    expect(h.batchSet.mock.calls[1][0]._path).toBe("configuracion_economica/global/historial/nuevo");
    expect(h.batchSet.mock.calls[1][1]).toMatchObject({ integrityHash: "hash123", version: 2 });
    expect(h.batchCommit).toHaveBeenCalledTimes(1);
  });

  it("una configuración de proyecto versiona sobre la del proyecto y agrega el registro de auditoría", async () => {
    h.docs["proyectos/p1/configuracion/economica"] = cfgProyecto;
    const v = await configuracionEconomicaService.guardar(
      nueva({ ambito: "proyecto", proyectoId: "p1" }),
      "u1",
      "ajuste obra",
    );
    expect(v.version).toBe(4);
    expect(h.batchSet).toHaveBeenCalledTimes(3);
    expect(h.batchSet.mock.calls[0][0]._path).toBe("proyectos/p1/configuracion/economica");
    expect(h.batchSet.mock.calls[2][0]._path).toBe("proyectos/p1/audit_logs/nuevo");
  });

  it("rechaza valores fuera de rango antes de escribir nada", async () => {
    await expect(
      configuracionEconomicaService.guardar(nueva({ gastosGenerales: { pct: 99, base: "CD" } }), "u1", "x"),
    ).rejects.toMatchObject({ code: "PCT_FUERA_DE_RANGO" });
    await expect(configuracionEconomicaService.guardar(nueva({ ivaPct: 7 }), "u1", "x")).rejects.toMatchObject({
      code: "IVA_INVALIDO",
    });
    expect(h.batchCommit).not.toHaveBeenCalled();
  });

  it("quita los campos undefined (Firestore los rechaza)", async () => {
    await configuracionEconomicaService.guardar(
      nueva({ desgloseIndirectosYGG: [{ id: "a", grupo: "indirectos_obra", descripcion: "Bodega", modo: "pct_cd", pct: 1, meses: undefined }] }),
      "u1",
      "x",
    );
    const guardado = h.batchSet.mock.calls[0][1];
    expect(Object.keys(guardado.desgloseIndirectosYGG[0])).not.toContain("meses");
  });

  it("refresca la caché local tras guardar", async () => {
    await configuracionEconomicaService.guardar(nueva(), "u1", "x");
    expect((h.cache.get("obrapro_config_economica_global") as { version: number }).version).toBe(2);
  });

  it("en modo demo versiona solo en local, con copia por versión, sin tocar Firestore", async () => {
    h.firebase.isFirebaseReady = false;
    const v = await configuracionEconomicaService.guardar(nueva(), "u1", "x");
    expect(v.version).toBe(2);
    expect(h.cache.has("obrapro_config_economica_global_v2")).toBe(true);
    expect(h.batchCommit).not.toHaveBeenCalled();
  });
});

describe("historial y desglose anterior", () => {
  it("getHistorial devuelve las versiones o vacío si falla/no hay Firebase", async () => {
    h.historial = [{ version: 2 }, { version: 1 }];
    expect(await configuracionEconomicaService.getHistorial("p1")).toEqual([{ version: 2 }, { version: 1 }]);
    h.firebase.isFirebaseReady = false;
    expect(await configuracionEconomicaService.getHistorial()).toEqual([]);
  });

  it("leerDesgloseAnterior convierte las líneas de la pantalla anterior", async () => {
    h.docs["proyectos/p1/config/pie_presupuesto"] = {
      detalleGG: [
        { id: "a", categoria: "seguros", descripcion: "Póliza", montoFijo: 500_000 },
        { categoria: "administracion", pctSobreCD: 2 },
      ],
    };
    const l = await configuracionEconomicaService.leerDesgloseAnterior("p1");
    expect(l).toHaveLength(2);
    expect(l![0]).toMatchObject({ grupo: "gg_garantias_seguros", modo: "global", monto: 500_000, cantidad: 1 });
    expect(l![1]).toMatchObject({ grupo: "gg_oficina_central", modo: "pct_cd", pct: 2, id: "gg-anterior-1" });
  });

  it("sin documento, sin líneas, sin Firebase o con error devuelve null", async () => {
    expect(await configuracionEconomicaService.leerDesgloseAnterior("p1")).toBeNull();
    h.docs["proyectos/p1/config/pie_presupuesto"] = { detalleGG: [] };
    expect(await configuracionEconomicaService.leerDesgloseAnterior("p1")).toBeNull();
    h.getDocError = true;
    expect(await configuracionEconomicaService.leerDesgloseAnterior("p1")).toBeNull();
    h.firebase.isFirebaseReady = false;
    expect(await configuracionEconomicaService.leerDesgloseAnterior("p1")).toBeNull();
  });
});

describe("convertirLineaAnterior", () => {
  it("categoría desconocida → indirectos de obra; sin descripción usa un texto genérico", () => {
    expect(convertirLineaAnterior({ categoria: "rara" }, 0)).toMatchObject({
      grupo: "indirectos_obra",
      descripcion: "Línea importada",
      modo: "pct_cd",
    });
  });

  it("monto fijo positivo es global; cero o negativo cae a porcentaje", () => {
    expect(convertirLineaAnterior({ montoFijo: 100, descripcion: "x" }, 0)).toMatchObject({ modo: "global", monto: 100 });
    expect(convertirLineaAnterior({ montoFijo: 0, pctSobreCD: 1.5 }, 0)).toMatchObject({ modo: "pct_cd", pct: 1.5 });
  });

  it("conserva las notas cuando las hay", () => {
    expect(convertirLineaAnterior({ notas: "ojo" }, 0)).toMatchObject({ notas: "ojo" });
    expect(convertirLineaAnterior({}, 0)).not.toHaveProperty("notas");
  });
});
