import { describe, it, expect, vi, beforeEach } from "vitest";

const snapRemoto = { existe: false, version: 0 };
const txSets: unknown[] = [];
const batchSets: unknown[] = [];
let transaccionFalla: unknown = null;

vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: { uid: "test-user" } },
  db: {},
  isFirebaseReady: true,
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  getDoc: vi.fn(async () => ({
    exists: () => snapRemoto.existe,
    data: () => ({ version: snapRemoto.version }),
  })),
  runTransaction: vi.fn(async (_db: unknown, fn: (tx: unknown) => Promise<unknown>) => {
    if (transaccionFalla) throw transaccionFalla;
    return fn({
      get: async () => ({
        exists: () => snapRemoto.existe,
        data: () => ({ version: snapRemoto.version }),
      }),
      set: (_ref: unknown, v: unknown) => txSets.push(v),
    });
  }),
  writeBatch: vi.fn(() => ({
    set: (_ref: unknown, v: unknown) => batchSets.push(v),
    commit: vi.fn().mockResolvedValue(true),
  })),
  serverTimestamp: vi.fn(),
}));

vi.mock("@/lib/engines/CalculationEngine", () => ({
  CalculationEngine: {
    generateAuditLog: vi.fn().mockResolvedValue({ integrityHash: "fake-hash" }),
  },
}));

import {
  ConflictoVersionError,
  estadoHerramientaService,
  esErrorSinConexion,
} from "@/lib/services/estadoHerramientaService";

describe("estadoHerramientaService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    snapRemoto.existe = false;
    snapRemoto.version = 0;
    txSets.length = 0;
    batchSets.length = 0;
    transaccionFalla = null;
  });

  it("debe lanzar error si el payload excede los 800KB", async () => {
    const payload = { data: "a".repeat(900000) };
    await expect(
      estadoHerramientaService.guardar("proyecto-1", "presupuesto", payload),
    ).rejects.toThrow(/PAYLOAD_TOO_LARGE/);
  });

  it("primera escritura: versión 1, en una transacción (estado + historial + auditoría)", async () => {
    const result = await estadoHerramientaService.guardar("proyecto-1", "presupuesto", { data: "x" });
    expect(result.data).toEqual({ data: "x" });
    expect(result.version).toBe(1);
    expect(result.integrityHash).toBe("fake-hash");
    expect(txSets).toHaveLength(3);
    expect(batchSets).toHaveLength(0);
  });

  it("un campo opcional sin valor (undefined) no rompe el guardado: se omite en lo que se escribe", async () => {
    const result = await estadoHerramientaService.guardar("p", "presupuesto", {
      proyecto: { empalmeAmp: undefined, nombre: "Obra" },
      lista: [1, undefined, 3],
    });
    expect(result.data).toEqual({ proyecto: { nombre: "Obra" }, lista: [1, 3] });
    expect(JSON.stringify(txSets)).not.toContain("empalmeAmp");
  });

  it("la versión sale de lo que hay en el servidor dentro de la transacción", async () => {
    snapRemoto.existe = true;
    snapRemoto.version = 7;
    const r = await estadoHerramientaService.guardar("p", "presupuesto", { a: 1 }, undefined, { versionEsperada: 7 });
    expect(r.version).toBe(8);
  });

  it("conflicto: si el servidor avanzó, no escribe nada y lanza ConflictoVersionError", async () => {
    snapRemoto.existe = true;
    snapRemoto.version = 9;
    await expect(
      estadoHerramientaService.guardar("p", "presupuesto", { a: 1 }, undefined, { versionEsperada: 7 }),
    ).rejects.toBeInstanceOf(ConflictoVersionError);
    expect(txSets).toHaveLength(0);
    expect(batchSets).toHaveLength(0);
  });

  it("sin conexión: cae al lote encolado por el SDK y lo marca sinConexion", async () => {
    transaccionFalla = Object.assign(new Error("Failed to get document because the client is offline."), { code: "unavailable" });
    const r = await estadoHerramientaService.guardar("p", "presupuesto", { a: 1 }, undefined, { versionEsperada: 4 });
    expect(r.version).toBe(5);
    expect(r.sinConexion).toBe(true);
    expect(batchSets).toHaveLength(3);
  });

  it("otros errores no se esconden como «sin conexión»", async () => {
    transaccionFalla = Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(estadoHerramientaService.guardar("p", "presupuesto", { a: 1 })).rejects.toThrow(/permissions/);
    expect(batchSets).toHaveLength(0);
    expect(esErrorSinConexion({ code: "permission-denied" })).toBe(false);
    expect(esErrorSinConexion({ code: "unavailable" })).toBe(true);
  });
});
