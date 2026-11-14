import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  fb: { isFirebaseReady: true, uid: "u1" as string | null },
  docs: {} as Record<string, unknown>,
  getDocError: null as unknown,
  txError: null as unknown,
  txSet: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({
  db: {},
  get isFirebaseReady() {
    return h.fb.isFirebaseReady;
  },
  get auth() {
    return { currentUser: h.fb.uid ? { uid: h.fb.uid } : null };
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (...args: unknown[]) => {
    const first = args[0] as { _path?: string };
    if (first && typeof first === "object" && "_path" in first) return { _path: `${first._path}/auto` };
    return { _path: (args.slice(1) as string[]).join("/") };
  },
  collection: (base: { _path?: string }, ...segs: string[]) => ({ _path: [base._path, ...segs].filter(Boolean).join("/") }),
  getDoc: async (ref: { _path: string }) => {
    if (h.getDocError) throw h.getDocError;
    const d = h.docs[ref._path];
    return { exists: () => d !== undefined, data: () => d };
  },
  runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<unknown>) => {
    if (h.txError) throw h.txError;
    return fn({
      get: async (ref: { _path: string }) => {
        const d = h.docs[ref._path];
        return { exists: () => d !== undefined, data: () => d };
      },
      set: h.txSet,
    });
  },
  writeBatch: () => ({ set: h.batchSet, commit: h.batchCommit }),
  serverTimestamp: () => "TS",
}));
vi.mock("@/lib/engines/CalculationEngine", () => ({ CalculationEngine: { generateAuditLog: h.audit } }));

import {
  estadoHerramientaService,
  ConflictoVersionError,
  esErrorSinConexion,
} from "../estadoHerramientaService";

const RUTA = "proyectos/p1/herramientas/presupuesto";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.fb.isFirebaseReady = true;
  h.fb.uid = "u1";
  h.getDocError = null;
  h.txError = null;
  for (const k of Object.keys(h.docs)) delete h.docs[k];
  h.audit.mockResolvedValue({ integrityHash: "hash1", action: "UPDATE_PRESUPUESTO" });
  h.batchCommit.mockResolvedValue(undefined);
});

describe("esErrorSinConexion", () => {
  it("reconoce unavailable, deadline-exceeded y 'client is offline'", () => {
    expect(esErrorSinConexion({ code: "unavailable" })).toBe(true);
    expect(esErrorSinConexion({ code: "deadline-exceeded" })).toBe(true);
    expect(esErrorSinConexion(new Error("Failed to get document because the client is offline."))).toBe(true);
    expect(esErrorSinConexion({ code: "permission-denied" })).toBe(false);
    expect(esErrorSinConexion(null)).toBe(false);
    expect(esErrorSinConexion(new Error("otra cosa"))).toBe(false);
  });
});

describe("cargar", () => {
  it("sin Firebase (modo demo) no hay estado", async () => {
    h.fb.isFirebaseReady = false;
    expect(await estadoHerramientaService.cargar("p1", "presupuesto")).toEqual({ estado: null, origen: "ninguno" });
  });

  it("devuelve el estado remoto o 'ninguno' si no existe", async () => {
    expect((await estadoHerramientaService.cargar("p1", "presupuesto")).origen).toBe("ninguno");
    h.docs[RUTA] = { data: { a: 1 }, version: 4 };
    const r = await estadoHerramientaService.cargar<{ a: number }>("p1", "presupuesto");
    expect(r.origen).toBe("remoto");
    expect(r.estado?.version).toBe(4);
  });

  it("permission-denied (sesión sin organización) se traga en silencio; otros errores se registran", async () => {
    h.getDocError = { code: "permission-denied" };
    expect(await estadoHerramientaService.cargar("p1", "presupuesto")).toEqual({ estado: null, origen: "ninguno" });
    expect(console.error).not.toHaveBeenCalled();
    h.getDocError = new Error("boom");
    expect((await estadoHerramientaService.cargar("p1", "presupuesto")).estado).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("guardar (con conexión, transaccional)", () => {
  it("primera escritura = versión 1; escribe estado, historial y auditoría", async () => {
    const e = await estadoHerramientaService.guardar("p1", "presupuesto", { x: 1 }, "primer guardado");
    expect(e).toMatchObject({ version: 1, actualizadoPor: "u1", razon: "primer guardado", integrityHash: "hash1" });
    expect(e.sinConexion).toBeUndefined();
    expect(h.txSet).toHaveBeenCalledTimes(3);
    expect(h.txSet.mock.calls[0][0]._path).toBe(RUTA);
    expect(h.txSet.mock.calls[1][0]._path).toBe(`${RUTA}/historial/auto`);
    expect(h.txSet.mock.calls[2][0]._path).toBe("proyectos/p1/audit_logs/auto");
    expect(h.txSet.mock.calls[2][1]).toMatchObject({ herramienta: "presupuesto" });
    expect(h.audit).toHaveBeenCalledWith("UPDATE_PRESUPUESTO", "u1", "primer guardado");
  });

  it("incrementa a partir de la versión que tiene el servidor (no la del cliente)", async () => {
    h.docs[RUTA] = { version: 6 };
    expect((await estadoHerramientaService.guardar("p1", "presupuesto", {})).version).toBe(7);
  });

  it("razón por omisión", async () => {
    expect((await estadoHerramientaService.guardar("p1", "apu", {})).razon).toBe("Actualizacion de apu");
  });

  it("con versionEsperada distinta a la del servidor lanza conflicto y no escribe", async () => {
    h.docs[RUTA] = { version: 6 };
    const err = await estadoHerramientaService.guardar("p1", "presupuesto", {}, "x", { versionEsperada: 5 }).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictoVersionError);
    expect(err).toMatchObject({ herramienta: "presupuesto", versionEsperada: 5, versionRemota: 6 });
    expect(err.message).toMatch(/CONFLICTO_VERSION/);
    expect(h.txSet).not.toHaveBeenCalled();
    expect(h.batchCommit).not.toHaveBeenCalled(); // un conflicto no cae al modo sin conexión
  });

  it("con versionEsperada correcta guarda", async () => {
    h.docs[RUTA] = { version: 6 };
    expect((await estadoHerramientaService.guardar("p1", "presupuesto", {}, "x", { versionEsperada: 6 })).version).toBe(7);
  });

  it("quita los undefined (Firestore los rechaza) y deja la organización personal del usuario", async () => {
    const e = await estadoHerramientaService.guardar("p1", "presupuesto", { a: 1, b: undefined, c: { d: undefined, e: 2 } });
    expect(e.data).toEqual({ a: 1, c: { e: 2 } });
    expect(e.organizationId).toMatch(/u1/);
  });

  it("sesión anónima: queda 'anonimo' y sin organización", async () => {
    h.fb.uid = null;
    const e = await estadoHerramientaService.guardar("p1", "presupuesto", {});
    expect(e.actualizadoPor).toBe("anonimo");
    expect(e).not.toHaveProperty("organizationId");
  });

  it("un payload de más de 800 KB se rechaza antes de tocar la red", async () => {
    await expect(
      estadoHerramientaService.guardar("p1", "presupuesto", { grande: "x".repeat(800_001) }),
    ).rejects.toThrow(/PAYLOAD_TOO_LARGE/);
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("sin Firebase inicializado no guarda", async () => {
    h.fb.isFirebaseReady = false;
    await expect(estadoHerramientaService.guardar("p1", "presupuesto", {})).rejects.toThrow("Firebase no inicializado");
  });

  it("errores que no son de conexión se propagan sin escribir en lote", async () => {
    h.txError = Object.assign(new Error("denegado"), { code: "permission-denied" });
    await expect(estadoHerramientaService.guardar("p1", "presupuesto", {})).rejects.toThrow("denegado");
    expect(h.batchCommit).not.toHaveBeenCalled();
  });
});

describe("guardar (sin conexión)", () => {
  beforeEach(() => {
    h.txError = Object.assign(new Error("offline"), { code: "unavailable" });
  });

  it("encola un lote marcado sinConexion, con la versión que el cliente conocía", async () => {
    const e = await estadoHerramientaService.guardar("p1", "presupuesto", { x: 1 }, "x", { versionEsperada: 9 });
    expect(e).toMatchObject({ version: 10, sinConexion: true });
    expect(h.batchSet).toHaveBeenCalledTimes(3);
    expect(h.batchSet.mock.calls[0][1]).toMatchObject({ sinConexion: true });
    expect(h.batchCommit).toHaveBeenCalledTimes(1);
  });

  it("sin versionEsperada toma la última versión legible; si no hay, parte de 1", async () => {
    h.docs[RUTA] = { version: 3 };
    expect((await estadoHerramientaService.guardar("p1", "presupuesto", {})).version).toBe(4);
    delete h.docs[RUTA];
    expect((await estadoHerramientaService.guardar("p1", "presupuesto", {})).version).toBe(1);
  });
});
