import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ get: vi.fn(), orderBy: vi.fn(), limit: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      orderBy: (campo: string, dir: string) => {
        h.orderBy(campo, dir);
        return {
          limit: (n: number) => {
            h.limit(n);
            return { get: h.get };
          },
        };
      },
    }),
  }),
}));

import {
  MAX_LICITACIONES_CATALOGO,
  TTL_CACHE_LICITACIONES_MS,
  invalidarCacheLicitaciones,
  leerCatalogoLicitaciones,
} from "../catalogoLicitaciones";

const doc = (id: string, extra: Record<string, unknown> = {}) => ({ data: () => ({ id, ...extra }) });

beforeEach(() => {
  invalidarCacheLicitaciones();
  h.get.mockReset();
  h.orderBy.mockReset();
  h.limit.mockReset();
  h.get.mockResolvedValue({ docs: [doc("a"), doc("demo", { _isDemoData: true }), doc("b")] });
});
afterEach(() => vi.useRealTimers());

describe("catálogo de licitaciones con caché breve (EST-10)", () => {
  it("excluye las licitaciones de demostración, igual que antes", async () => {
    const r = await leerCatalogoLicitaciones();
    expect(r.map((x) => (x as unknown as { id: string }).id)).toEqual(["a", "b"]);
  });

  it("lee solo las de cierre más reciente, con tope, no la colección entera", async () => {
    await leerCatalogoLicitaciones();
    expect(h.orderBy).toHaveBeenCalledWith("fechaCierre", "desc");
    expect(h.limit).toHaveBeenCalledWith(MAX_LICITACIONES_CATALOGO);
    expect(MAX_LICITACIONES_CATALOGO).toBeLessThanOrEqual(1000);
  });

  it("dos visitas seguidas leen Firestore una sola vez", async () => {
    await leerCatalogoLicitaciones();
    await leerCatalogoLicitaciones();
    expect(h.get).toHaveBeenCalledTimes(1);
  });

  it("visitas simultáneas comparten la misma lectura", async () => {
    await Promise.all([leerCatalogoLicitaciones(), leerCatalogoLicitaciones(), leerCatalogoLicitaciones()]);
    expect(h.get).toHaveBeenCalledTimes(1);
  });

  it("vencido el tiempo, vuelve a leer", async () => {
    vi.useFakeTimers();
    await leerCatalogoLicitaciones();
    vi.advanceTimersByTime(TTL_CACHE_LICITACIONES_MS + 1);
    await leerCatalogoLicitaciones();
    expect(h.get).toHaveBeenCalledTimes(2);
  });

  it("invalidar fuerza una lectura nueva (tras sincronizar)", async () => {
    await leerCatalogoLicitaciones();
    invalidarCacheLicitaciones();
    await leerCatalogoLicitaciones();
    expect(h.get).toHaveBeenCalledTimes(2);
  });

  it("un fallo de lectura no queda en caché", async () => {
    h.get.mockRejectedValueOnce(new Error("firestore caído"));
    await expect(leerCatalogoLicitaciones()).rejects.toThrow("firestore caído");
    await expect(leerCatalogoLicitaciones()).resolves.toHaveLength(2);
  });

  it("quien llama no puede alterar la caché", async () => {
    const r1 = await leerCatalogoLicitaciones();
    r1.pop();
    expect(await leerCatalogoLicitaciones()).toHaveLength(2);
  });
});
