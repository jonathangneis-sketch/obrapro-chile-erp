import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import localforage from "localforage";
import { getDoc, addDoc } from "firebase/firestore";

// ── Mock de localforage: store en memoria que emula la API usada por el
//    servicio (config/setItem/getItem/removeItem/keys/clear). Las
//    implementaciones se re-asignan en beforeEach para que ningún override
//    hecho en un test (p.ej. forzar un fallo en keys()) contamine el
//    siguiente. ────────────────────────────────────────────────────────────
const memoryStore = new Map<string, unknown>();

vi.mock("localforage", () => ({
  default: {
    config: vi.fn(),
    setItem: vi.fn(),
    getItem: vi.fn(),
    removeItem: vi.fn(),
    keys: vi.fn(),
    clear: vi.fn(),
    INDEXEDDB: "indexeddb",
  },
}));

vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: { uid: "test-user" } },
  db: {},
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => ({ __kind: "collection" })),
  addDoc: vi.fn(() => Promise.resolve({ id: "generated-id" })),
  updateDoc: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => "server-timestamp"),
  doc: vi.fn(() => ({ __kind: "doc" })),
  getDoc: vi.fn(() =>
    Promise.resolve({ data: () => ({ organizationId: "org-1" }) }),
  ),
}));

import {
  clearOfflineQueue,
  addToOfflineQueue,
  getQueueLength,
} from "@/lib/services/offlineQueueService";

describe("offlineQueueService.clearOfflineQueue", () => {
  beforeEach(() => {
    memoryStore.clear();
    vi.clearAllMocks();

    vi.mocked(localforage.setItem).mockImplementation(
      (key: string, value: unknown) => {
        memoryStore.set(key, value);
        return Promise.resolve(value);
      },
    );
    vi.mocked(localforage.getItem).mockImplementation((key: string) =>
      Promise.resolve(memoryStore.get(key) ?? null),
    );
    vi.mocked(localforage.removeItem).mockImplementation((key: string) => {
      memoryStore.delete(key);
      return Promise.resolve();
    });
    vi.mocked(localforage.keys).mockImplementation(() =>
      Promise.resolve(Array.from(memoryStore.keys())),
    );
    vi.mocked(localforage.clear).mockImplementation(() => {
      memoryStore.clear();
      return Promise.resolve();
    });

    vi.mocked(getDoc).mockResolvedValue({
      data: () => ({ organizationId: "org-1" }),
    } as never);
    vi.mocked(addDoc).mockResolvedValue({ id: "generated-id" } as never);

    vi.stubGlobal("navigator", { onLine: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retorna {flushed:0, discarded:0} y no intenta sincronizar si la cola está vacía", async () => {
    const result = await clearOfflineQueue();

    expect(result).toEqual({ flushed: 0, discarded: 0 });
    // resolveOrgId (via getDoc) sólo se invoca dentro de processOfflineQueue —
    // si nunca se llamó, confirma que no se intentó sincronizar nada.
    expect(getDoc).not.toHaveBeenCalled();
    expect(localforage.keys).toHaveBeenCalledTimes(1);
  });

  it("online con items pendientes: sincroniza lo que puede y deja la cola vacía", async () => {
    await addToOfflineQueue({
      type: "material_consumido",
      payload: {
        materialId: "m1",
        materialDescripcion: "Cemento",
        cantidadConsumida: 5,
        unidad: "sacos",
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });
    await addToOfflineQueue({
      type: "nc_obra",
      payload: {
        titulo: "Grieta",
        descripcion: "Grieta en muro",
        especialidad: "estructural",
        nivel: "menor",
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });

    expect(await getQueueLength()).toBe(2);

    const result = await clearOfflineQueue();

    expect(result.flushed).toBe(2);
    expect(result.discarded).toBe(0);
    expect(await getQueueLength()).toBe(0);
    expect(localforage.clear).toHaveBeenCalledTimes(1);
  });

  it("offline: no intenta sincronizar, descarta lo pendiente y loguea warning con la cantidad exacta", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await addToOfflineQueue({
      type: "material_consumido",
      payload: {
        materialId: "m1",
        materialDescripcion: "Fierro",
        cantidadConsumida: 10,
        unidad: "kg",
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });
    await addToOfflineQueue({
      type: "nc_obra",
      payload: {
        titulo: "NC1",
        descripcion: "desc",
        especialidad: "sanitario",
        nivel: "critica",
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });
    await addToOfflineQueue({
      type: "avance_partida",
      payload: {
        partidaId: "part1",
        avanceReal: 40,
        avanceDia: 5,
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });

    const result = await clearOfflineQueue();

    expect(getDoc).not.toHaveBeenCalled();
    expect(result.flushed).toBe(0);
    expect(result.discarded).toBe(3);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain("3");
    expect(await getQueueLength()).toBe(0);

    warnSpy.mockRestore();
  });

  it("online pero processOfflineQueue falla internamente: no propaga el error y purga igual", async () => {
    await addToOfflineQueue({
      type: "material_consumido",
      payload: {
        materialId: "m1",
        materialDescripcion: "Arena",
        cantidadConsumida: 3,
        unidad: "m3",
        registradoPor: "u1",
        fecha: "2026-08-06",
      },
      projectId: "p1",
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Fuerza que la llamada a keys() DENTRO de processOfflineQueue (la 2ª
    // llamada global: 1ª = getQueueLength inicial de clearOfflineQueue)
    // reviente, simulando una falla interna de sincronización.
    let callCount = 0;
    vi.mocked(localforage.keys).mockImplementation(() => {
      callCount++;
      if (callCount === 2) {
        return Promise.reject(new Error("IndexedDB no disponible"));
      }
      return Promise.resolve(Array.from(memoryStore.keys()));
    });

    await expect(clearOfflineQueue()).resolves.toEqual({
      flushed: 0,
      discarded: 1,
    });

    expect(await getQueueLength()).toBe(0);
    warnSpy.mockRestore();
  });
});
