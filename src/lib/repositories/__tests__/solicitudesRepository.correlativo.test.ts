import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  contador: undefined as undefined | { ultimo: number; year?: number },
  existentes: [] as string[],
  sets: [] as Array<[string, Record<string, unknown>]>,
  getDocs: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => {
  let auto = 0;
  return {
    collection: (_db: unknown, ...p: string[]) => ({ _path: p.join("/") }),
    doc: (base: unknown, ...p: string[]) =>
      p.length === 0
        ? { _path: `${(base as { _path: string })._path}/auto${++auto}`, id: `auto${auto}` }
        : { _path: p.join("/"), id: p[p.length - 1] },
    query: (c: unknown) => c,
    where: () => ({}),
    getDocs: h.getDocs,
    getDoc: async () => ({ exists: () => h.contador !== undefined, data: () => h.contador }),
    serverTimestamp: () => "TS",
    deleteField: () => "DEL",
    updateDoc: vi.fn(),
    Timestamp: class {},
    runTransaction: async (_db: unknown, fn: (tx: unknown) => unknown) =>
      fn({
        get: async (ref: { _path: string }) =>
          ref._path.includes("counters")
            ? { exists: () => h.contador !== undefined, data: () => h.contador }
            : { exists: () => true, data: () => ({ estado: "EN_COTIZACION" }) },
        set: (ref: { _path: string }, data: Record<string, unknown>) => h.sets.push([ref._path, data]),
        update: vi.fn(),
      }),
  };
});

import { adjudicarAtomico, createSolicitud } from "../solicitudesRepository";

const year = new Date().getFullYear();

beforeEach(() => {
  h.contador = undefined;
  h.existentes = [];
  h.sets = [];
  h.getDocs.mockReset().mockImplementation(async () => ({
    docs: h.existentes.map((numero) => ({ data: () => ({ numero }) })),
  }));
});

const adjudicar = () =>
  adjudicarAtomico({
    orgId: "org1",
    uid: "u1",
    cotizacionId: null,
    solicitudId: "s1",
    ocInput: {},
    totales: {},
    patchCotizacion: {},
    patchSolicitud: {},
    estadosSolicitudPermitidos: ["EN_COTIZACION"],
  } as never);

const numeroOC = () => h.sets.find(([p]) => p.startsWith("ordenes_compra"))?.[1].numero;

describe("adjudicarAtomico: correlativo de OC", () => {
  it("sin contador siembra con el mayor OC existente del año", async () => {
    h.existentes = [`OC-${year}-0007`, `OC-${year}-0003`, `OC-${year - 1}-0099`];
    await adjudicar();
    expect(numeroOC()).toBe(`OC-${year}-0008`);
    expect(h.sets.find(([p]) => p.includes("counters"))?.[1]).toMatchObject({ ultimo: 8, year });
  });

  it("con contador del año vigente lo continúa sin consultar OC", async () => {
    h.contador = { ultimo: 12, year };
    await adjudicar();
    expect(numeroOC()).toBe(`OC-${year}-0013`);
    expect(h.getDocs).not.toHaveBeenCalled();
  });

  it("contador de otro año: reinicia pero respeta las OC existentes del año actual", async () => {
    h.contador = { ultimo: 50, year: year - 1 };
    h.existentes = [`OC-${year}-0002`];
    await adjudicar();
    expect(numeroOC()).toBe(`OC-${year}-0003`);
  });

  it("si falla la lectura de OC existentes parte de 1", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    h.getDocs.mockRejectedValue(new Error("denied"));
    await adjudicar();
    expect(numeroOC()).toBe(`OC-${year}-0001`);
  });
});

describe("crearConCorrelativo (solicitudes)", () => {
  it("sin contador siembra con el mayor SM existente del año", async () => {
    h.existentes = [`SM-${year}-0004`, `SM-${year}-0011`];
    await createSolicitud("org1", "u1", "Juan", { items: [] } as never);
    const [, data] = h.sets.find(([p]) => p.startsWith("solicitudes_materiales"))!;
    expect(data.numero).toBe(`SM-${year}-0012`);
  });
});
