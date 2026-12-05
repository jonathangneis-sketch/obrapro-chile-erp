import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  updates: [] as Array<[string, Record<string, unknown>]>,
  commit: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => ({ _path: p.join("/") }),
  doc: (_db: unknown, ...p: string[]) => ({ _path: p.join("/") }),
  query: (c: unknown) => c,
  where: () => ({}),
  getDocs: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  serverTimestamp: () => "TS",
  writeBatch: () => ({
    update: (ref: { _path: string }, data: Record<string, unknown>) =>
      h.updates.push([ref._path, data]),
    commit: h.commit,
  }),
}));

import { MantencionRepository } from "../MantencionRepository";

beforeEach(() => {
  h.updates = [];
  h.commit.mockReset().mockResolvedValue(undefined);
});

describe("MantencionRepository.completar", () => {
  it("cierra la mantención y actualiza ultimaMantencion de la máquina en un solo lote", async () => {
    await new MantencionRepository().completar("m1", "maq9", {
      fechaEjecucion: "2026-12-05",
      costoReal: 150000,
    });
    expect(h.commit).toHaveBeenCalledTimes(1);
    const mant = h.updates.find(([p]) => p === "mantenciones/m1");
    const maq = h.updates.find(([p]) => p === "activos_maquinaria/maq9");
    expect(mant?.[1]).toMatchObject({
      estado: "Completada",
      fechaEjecucion: "2026-12-05",
      costoReal: 150000,
    });
    expect(maq?.[1]).toEqual({ ultimaMantencion: "2026-12-05" });
  });

  it("no inventa proximaMantencion (sin periodicidad definida)", async () => {
    await new MantencionRepository().completar("m1", "maq9", {
      fechaEjecucion: "2026-12-05",
      costoReal: 0,
    });
    for (const [, data] of h.updates) expect(data).not.toHaveProperty("proximaMantencion");
  });

  it("sin máquina asociada solo cierra la mantención", async () => {
    await new MantencionRepository().completar("m1", "", {
      fechaEjecucion: "2026-12-05",
      costoReal: 0,
    });
    expect(h.updates).toHaveLength(1);
    expect(h.updates[0][0]).toBe("mantenciones/m1");
  });
});
