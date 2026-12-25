import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  docs: {} as Record<string, Record<string, unknown>>,
  txSet: vi.fn(),
  txUpdate: vi.fn(),
  auth: { currentUser: null as null | { uid: string; getIdToken: () => Promise<string> } },
  subirFoto: vi.fn(),
  orgDeUsuario: "org1" as string | undefined,
}));

vi.mock("localforage", () => ({
  default: {
    INDEXEDDB: "idb",
    config: vi.fn(),
    setItem: async (k: string, v: unknown) => void h.store.set(k, structuredClone(v)),
    getItem: async (k: string) => (h.store.has(k) ? structuredClone(h.store.get(k)) : null),
    removeItem: async (k: string) => void h.store.delete(k),
    keys: async () => Array.from(h.store.keys()),
    clear: async () => void h.store.clear(),
  },
}));
vi.mock("@/lib/firebase", () => ({
  db: {},
  get auth() {
    return h.auth;
  },
}));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/") }),
  doc: (a: { _path?: string } | unknown, ...rest: string[]) => {
    const base = a as { _path?: string };
    if (base && typeof base === "object" && "_path" in base) return { _path: `${base._path}/${rest[0]}` };
    return { _path: rest.join("/") };
  },
  getDoc: async (ref: { _path: string }) => ({
    data: () => (ref._path === "usuarios/u1" && h.orgDeUsuario ? { organizationId: h.orgDeUsuario } : undefined),
  }),
  runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) =>
    fn({
      get: async (ref: { _path: string }) => ({
        exists: () => h.docs[ref._path] !== undefined,
        data: () => h.docs[ref._path],
      }),
      set: (ref: { _path: string }, data: unknown) => {
        h.txSet(ref._path, data);
        h.docs[ref._path] = data as Record<string, unknown>;
      },
      update: (ref: { _path: string }, data: Record<string, unknown>) => {
        h.txUpdate(ref._path, data);
        h.docs[ref._path] = { ...h.docs[ref._path], ...data };
      },
    }),
  serverTimestamp: () => "TS",
}));
vi.mock("@/lib/services/storageService", () => ({ uploadParteDiarioFoto: h.subirFoto }));

import {
  addToOfflineQueue,
  processOfflineQueue,
  smartSave,
  getQueueLength,
  clearOfflineQueue,
  getAbandonedActions,
  type QueuedAction,
} from "../offlineQueueService";

const usuario = () => ({ uid: "u1", getIdToken: async () => "TOKEN" });

function setNavigator(onLine: boolean, extra: Record<string, unknown> = {}) {
  vi.stubGlobal("navigator", { onLine, ...extra });
}

const accion = (over: Partial<QueuedAction> = {}) =>
  ({ type: "material_consumido", projectId: "p1", payload: { materialId: "m1", cantidadConsumida: 5 }, ...over }) as Omit<
    QueuedAction,
    "id" | "timestamp"
  >;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  h.store.clear();
  for (const k of Object.keys(h.docs)) delete h.docs[k];
  h.auth.currentUser = usuario();
  h.orgDeUsuario = "org1";
  setNavigator(true);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("addToOfflineQueue / getQueueLength", () => {
  it("guarda la acción con id, marca de tiempo y 0 reintentos", async () => {
    const id = await addToOfflineQueue(accion());
    expect(await getQueueLength()).toBe(1);
    const q = h.store.get(id) as QueuedAction;
    expect(q).toMatchObject({ id, type: "material_consumido", projectId: "p1", retries: 0 });
    expect(typeof q.timestamp).toBe("number");
  });
});

describe("processOfflineQueue", () => {
  it("cola vacía, sin usuario o sin organización: no hace nada y no pierde lo encolado", async () => {
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 0, abandoned: 0 });
    await addToOfflineQueue(accion());
    h.auth.currentUser = null;
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 0, abandoned: 0 });
    h.auth.currentUser = usuario();
    h.orgDeUsuario = undefined;
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 0, abandoned: 0 });
    expect(await getQueueLength()).toBe(1);
  });

  it("acciones append-only (consumo, NC): se escriben con el id de la acción, la organización y wasOffline, y salen de la cola", async () => {
    const id = await addToOfflineQueue(accion());
    expect(await processOfflineQueue()).toEqual({ synced: 1, failed: 0, abandoned: 0 });
    expect(h.txSet).toHaveBeenCalledWith(
      `proyectos/p1/movimientos_bodega/${id}`,
      expect.objectContaining({ materialId: "m1", organizationId: "org1", projectId: "p1", wasOffline: true, syncedAt: "TS" }),
    );
    expect(await getQueueLength()).toBe(0);
  });

  it("idempotente: si el documento ya existe (sincronización cortada a medias) no lo duplica", async () => {
    const id = await addToOfflineQueue(accion({ type: "nc_obra", payload: { titulo: "x" } }));
    h.docs[`proyectos/p1/no_conformidades/${id}`] = { titulo: "ya estaba" };
    await processOfflineQueue();
    expect(h.txSet).not.toHaveBeenCalled();
    expect(h.docs[`proyectos/p1/no_conformidades/${id}`]).toEqual({ titulo: "ya estaba" });
    expect(await getQueueLength()).toBe(0);
  });

  it("un fallo suma un reintento y deja la acción en la cola", async () => {
    const id = await addToOfflineQueue(accion());
    // la transacción falla
    h.txSet.mockImplementationOnce(() => {
      throw new Error("red");
    });
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 1, abandoned: 0 });
    expect((h.store.get(id) as QueuedAction).retries).toBe(1);
  });

  it("tras 3 reintentos fallidos la acción no se intenta más ni se borra (queda para revisión manual)", async () => {
    const id = await addToOfflineQueue(accion());
    h.store.set(id, { ...(h.store.get(id) as QueuedAction), retries: 3 });
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 0, abandoned: 1 });
    expect(h.txSet).not.toHaveBeenCalled();
    expect(await getQueueLength()).toBe(1);
    expect((await getAbandonedActions()).map((a) => a.id)).toEqual([id]);
  });

  it("una acción mala no frena a las demás", async () => {
    const malo = await addToOfflineQueue(accion({ payload: { x: 1 } }));
    const bueno = await addToOfflineQueue(accion({ type: "nc_obra", payload: { titulo: "ok" } }));
    h.txSet.mockImplementationOnce(() => {
      throw new Error("falla solo la primera");
    });
    const r = await processOfflineQueue();
    expect(r).toEqual({ synced: 1, failed: 1, abandoned: 0 });
    expect(h.store.has(malo)).toBe(true);
    expect(h.store.has(bueno)).toBe(false);
  });

  it("un solo proceso a la vez: dos llamadas simultáneas comparten el mismo resultado y no envían dos veces", async () => {
    await addToOfflineQueue(accion());
    const [a, b] = await Promise.all([processOfflineQueue(), processOfflineQueue()]);
    expect(a).toEqual(b); // misma promesa resuelta
    expect(a.synced).toBe(1);
    expect(h.txSet).toHaveBeenCalledTimes(1);
  });

  it("con Web Locks, si otra pestaña tiene el candado no procesa", async () => {
    await addToOfflineQueue(accion());
    setNavigator(true, { locks: { request: async (_n: string, _o: unknown, cb: (l: unknown) => unknown) => cb(null) } });
    expect(await processOfflineQueue()).toEqual({ synced: 0, failed: 0, abandoned: 0 });
    expect(await getQueueLength()).toBe(1);
    setNavigator(true, { locks: { request: async (_n: string, _o: unknown, cb: (l: unknown) => unknown) => cb({}) } });
    expect((await processOfflineQueue()).synced).toBe(1);
  });
});

describe("avance de partida (con control de concurrencia)", () => {
  const avance = (v?: number, avanceReal = 40) =>
    accion({
      type: "avance_partida",
      payload: { partidaId: "pa1", avanceReal, avanceDia: 5, registradoPor: "u1", fecha: "2026-11-02", ...(v !== undefined ? { _version: v } : {}) },
    });

  it("sin conflicto: actualiza el avance y sube la versión; el historial lleva el id de la acción", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 30, _version: 2 };
    const id = await addToOfflineQueue(avance(2));
    await processOfflineQueue();
    expect(h.txUpdate).toHaveBeenCalledWith("proyectos/p1/partidas/pa1", expect.objectContaining({ avanceReal: 40, _version: 3 }));
    expect(h.docs[`proyectos/p1/avances_partida/${id}`]).toMatchObject({ partidaId: "pa1", organizationId: "org1", wasOffline: true });
    expect(h.txUpdate.mock.calls[0][1]).not.toHaveProperty("_conflictResolved");
  });

  it("conflicto (otro dispositivo guardó una versión más nueva): gana el mayor avance, nunca retrocede, y queda marcado", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 70, _version: 5 };
    await addToOfflineQueue(avance(2, 40));
    await processOfflineQueue();
    expect(h.txUpdate).toHaveBeenCalledWith(
      "proyectos/p1/partidas/pa1",
      expect.objectContaining({ avanceReal: 70, _version: 6, _conflictResolved: true, _conflictResolutionStrategy: "max_progress" }),
    );
  });

  it("conflicto con avance local mayor: se queda con el local", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 20, _version: 5 };
    await addToOfflineQueue(avance(2, 60));
    await processOfflineQueue();
    expect(h.txUpdate.mock.calls[0][1].avanceReal).toBe(60);
  });

  it("acción antigua sin versión se trata como versión 0", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 10 };
    await addToOfflineQueue(avance(undefined, 25));
    await processOfflineQueue();
    expect(h.txUpdate.mock.calls[0][1]).toMatchObject({ avanceReal: 25, _version: 1 });
  });

  it("reintento de una acción ya sincronizada no vuelve a sumar ni duplica el historial", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 30, _version: 2 };
    const id = await addToOfflineQueue(avance(2));
    h.docs[`proyectos/p1/avances_partida/${id}`] = { ya: true };
    await processOfflineQueue();
    expect(h.txSet).not.toHaveBeenCalled();
    expect(h.txUpdate).not.toHaveBeenCalled();
    expect(await getQueueLength()).toBe(0);
  });

  it("partida eliminada mientras tanto: queda solo el historial", async () => {
    await addToOfflineQueue(avance(1));
    await processOfflineQueue();
    expect(h.txSet).toHaveBeenCalledTimes(1);
    expect(h.txUpdate).not.toHaveBeenCalled();
  });
});

describe("parte diario (por API del servidor)", () => {
  const parte = (extra: Record<string, unknown> = {}) =>
    accion({
      type: "parte_diario",
      payload: { fecha: "2026-11-02", data: { clima: { fotos: ["vieja"] }, obs: "x" }, ...extra },
    });

  it("sube las fotos pendientes y envía el parte con el token del usuario", async () => {
    h.subirFoto.mockResolvedValue({ id: "f1", url: "u" });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await addToOfflineQueue(parte({ fotosPendientes: [{ id: "f1", nombre: "a.jpg", file: {} }] }));
    expect((await processOfflineQueue()).synced).toBe(1);
    expect(h.subirFoto).toHaveBeenCalledWith("org1", "p1", "2026-11-02", "f1", {});
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/proyectos/p1/partes-diarios/2026-11-02");
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bearer TOKEN");
    expect(JSON.parse(init.body).clima.fotos).toEqual(["vieja", { id: "f1", url: "u" }]);
  });

  it("reintento tras un rechazo de la API: no vuelve a subir las fotos ya subidas y envía la misma ruta", async () => {
    h.subirFoto.mockResolvedValue({ ruta: "obras/org1/p1/parte-diario/2026-11-02/f1-abc.jpg" });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "caída" }) })
      .mockResolvedValueOnce({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await addToOfflineQueue(parte({ fotosPendientes: [{ id: "f1", nombre: "a.jpg", file: {} }] }));
    expect((await processOfflineQueue()).failed).toBe(1);
    expect((await processOfflineQueue()).synced).toBe(1);
    expect(h.subirFoto).toHaveBeenCalledTimes(1);
    const cuerpo = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(cuerpo.clima.fotos).toEqual(["vieja", { ruta: "obras/org1/p1/parte-diario/2026-11-02/f1-abc.jpg" }]);
  });

  it("si la API lo rechaza, queda en cola con un reintento más", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "fecha cerrada" }) }));
    const id = await addToOfflineQueue(parte());
    expect(await processOfflineQueue()).toMatchObject({ synced: 0, failed: 1 });
    expect((h.store.get(id) as QueuedAction).retries).toBe(1);
  });
});

describe("smartSave", () => {
  it("sin señal encola sin intentar escribir", async () => {
    setNavigator(false);
    expect(await smartSave(accion())).toEqual({ status: "queued", success: true });
    expect(await getQueueLength()).toBe(1);
    expect(h.txSet).not.toHaveBeenCalled();
  });

  it("con señal escribe directo (wasOffline=false) y no deja nada en la cola", async () => {
    expect(await smartSave(accion())).toEqual({ status: "online", success: true });
    expect(h.txSet.mock.calls[0][1]).toMatchObject({ wasOffline: false, organizationId: "org1" });
    expect(await getQueueLength()).toBe(0);
  });

  it("con señal pero sin sesión o con fallo, cae a la cola en vez de perder el dato", async () => {
    h.auth.currentUser = null;
    expect((await smartSave(accion())).status).toBe("queued");
    expect(await getQueueLength()).toBe(1);
  });

  it("avance de partida directo usa wasOffline=false", async () => {
    h.docs["proyectos/p1/partidas/pa1"] = { avanceReal: 0, _version: 0 };
    await smartSave(
      accion({ type: "avance_partida", payload: { partidaId: "pa1", avanceReal: 10, avanceDia: 10, registradoPor: "u1", fecha: "2026-11-02" } }),
    );
    const historial = Object.entries(h.docs).find(([k]) => k.startsWith("proyectos/p1/avances_partida/"));
    expect(historial?.[1]).toMatchObject({ wasOffline: false });
  });

  it("parte diario rechazado por la API: el error se muestra al usuario y NO se encola (reintentar no lo arregla)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Parte cerrado" }) }));
    await expect(smartSave(accion({ type: "parte_diario", payload: { fecha: "2026-11-02", data: {} } }))).rejects.toThrow("Parte cerrado");
    expect(await getQueueLength()).toBe(0);
  });

  it("parte diario con la red caída (fetch lanza) sí se encola", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect((await smartSave(accion({ type: "parte_diario", payload: { fecha: "2026-11-02", data: {} } }))).status).toBe("queued");
    expect(await getQueueLength()).toBe(1);
  });
});

describe("clearOfflineQueue (cierre de sesión)", () => {
  it("cola vacía: nada que hacer", async () => {
    expect(await clearOfflineQueue()).toEqual({ flushed: 0, discarded: 0 });
  });

  it("con señal sincroniza primero y después purga; no pierde trabajo de terreno", async () => {
    await addToOfflineQueue(accion());
    expect(await clearOfflineQueue()).toEqual({ flushed: 1, discarded: 0 });
    expect(h.txSet).toHaveBeenCalledTimes(1);
    expect(await getQueueLength()).toBe(0);
  });

  it("lo que no se pudo sincronizar se descarta del dispositivo (no se filtra a la siguiente sesión) y queda aviso", async () => {
    const id = await addToOfflineQueue(accion());
    h.store.set(id, { ...(h.store.get(id) as QueuedAction), retries: 3 });
    expect(await clearOfflineQueue()).toEqual({ flushed: 0, discarded: 1 });
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("1 acción(es) sin sincronizar"));
    expect(await getQueueLength()).toBe(0);
  });

  it("sin señal no intenta sincronizar y purga igual", async () => {
    await addToOfflineQueue(accion());
    setNavigator(false);
    expect(await clearOfflineQueue()).toEqual({ flushed: 0, discarded: 1 });
    expect(h.txSet).not.toHaveBeenCalled();
    expect(await getQueueLength()).toBe(0);
  });
});
