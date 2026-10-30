/**
 * Cola offline: un solo vaciado a la vez e idempotencia por id de acción.
 * Si «online» y el mensaje del service worker llegan juntos, la misma acción
 * no se envía dos veces; si un intento escribió pero no alcanzó a sacar la
 * acción de la cola, el reintento no duplica el registro.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import localforage from "localforage";

const memoria = new Map<string, unknown>();
const escritos = new Map<string, unknown>();
let refId = 0;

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
vi.mock("@/lib/firebase", () => ({ auth: { currentUser: { uid: "u1" } }, db: {} }));
vi.mock("@/lib/services/storageService", () => ({ uploadParteDiarioFoto: vi.fn() }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn((_db: unknown, ...seg: string[]) => ({ ruta: seg.join("/") })),
  doc: vi.fn((base: { ruta?: string }, ...seg: string[]) => ({
    ruta: [base?.ruta, ...seg].filter(Boolean).join("/") || `auto-${++refId}`,
  })),
  getDoc: vi.fn(async () => ({ data: () => ({ organizationId: "org-1" }) })),
  serverTimestamp: vi.fn(() => "ts"),
  runTransaction: vi.fn(async (_db: unknown, fn: (tx: unknown) => Promise<void>) => {
    await new Promise((r) => setTimeout(r, 5)); // red lenta
    await fn({
      get: async (ref: { ruta: string }) => ({ exists: () => escritos.has(ref.ruta), data: () => escritos.get(ref.ruta) }),
      set: (ref: { ruta: string }, v: unknown) => escritos.set(ref.ruta, v),
      update: (ref: { ruta: string }, v: unknown) => escritos.set(ref.ruta, v),
    });
  }),
}));

import { addToOfflineQueue, processOfflineQueue } from "@/lib/services/offlineQueueService";

const material = {
  type: "material_consumido" as const,
  projectId: "p1",
  payload: { materialId: "m1", materialDescripcion: "Cemento", cantidadConsumida: 5, unidad: "sacos", registradoPor: "u1", fecha: "2026-10-30" },
};

describe("cola offline — concurrencia e idempotencia", () => {
  beforeEach(() => {
    memoria.clear();
    escritos.clear();
    vi.mocked(localforage.setItem).mockImplementation(async (k: string, v: unknown) => (memoria.set(k, v), v));
    vi.mocked(localforage.getItem).mockImplementation(async (k: string) => (memoria.get(k) ?? null) as never);
    vi.mocked(localforage.removeItem).mockImplementation(async (k: string) => void memoria.delete(k));
    vi.mocked(localforage.keys).mockImplementation(async () => [...memoria.keys()]);
  });

  it("dos vaciados simultáneos comparten el mismo proceso: cada acción se escribe una vez", async () => {
    await addToOfflineQueue(material);
    await addToOfflineQueue(material);
    const [a, b] = await Promise.all([processOfflineQueue(), processOfflineQueue()]);
    expect(a).toBe(b);
    expect(a.synced).toBe(2);
    expect([...escritos.keys()].filter((k) => k.includes("movimientos_bodega"))).toHaveLength(2);
    expect(memoria.size).toBe(0);
  });

  it("reintento de una acción ya escrita (se cortó antes de sacarla de la cola): no duplica", async () => {
    const id = await addToOfflineQueue(material);
    escritos.set(`proyectos/p1/movimientos_bodega/${id}`, { ya: true });
    const r = await processOfflineQueue();
    expect(r.synced).toBe(1);
    expect(escritos.get(`proyectos/p1/movimientos_bodega/${id}`)).toEqual({ ya: true });
    expect([...escritos.keys()].filter((k) => k.includes("movimientos_bodega"))).toHaveLength(1);
  });

  it("avance de partida: historial y avance en una transacción; el reintento no vuelve a aplicarlo", async () => {
    escritos.set("proyectos/p1/partidas/part1", { avanceReal: 10, _version: 1 });
    const id = await addToOfflineQueue({
      type: "avance_partida",
      projectId: "p1",
      payload: { partidaId: "part1", avanceReal: 40, avanceDia: 5, registradoPor: "u1", fecha: "2026-10-30", _version: 1 },
    });
    await processOfflineQueue();
    expect(escritos.get("proyectos/p1/partidas/part1")).toMatchObject({ avanceReal: 40, _version: 2 });
    expect(escritos.has(`proyectos/p1/avances_partida/${id}`)).toBe(true);

    // Simula que la acción volvió a la cola (respuesta perdida) y se reintenta.
    memoria.set(id, { id, type: "avance_partida", projectId: "p1", timestamp: 0, retries: 0,
      payload: { partidaId: "part1", avanceReal: 40, avanceDia: 5, registradoPor: "u1", fecha: "2026-10-30", _version: 1 } });
    await processOfflineQueue();
    expect(escritos.get("proyectos/p1/partidas/part1")).toMatchObject({ _version: 2 });
  });
});
