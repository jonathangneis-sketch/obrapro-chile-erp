import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Fakes en memoria ──────────────────────────────────────────────────────────
const store = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  ledger: [] as Array<Record<string, unknown>>,
  failTx: 0,
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));

vi.mock("firebase/firestore", () => {
  const INC = Symbol("inc");
  const apply = (path: string, data: Record<string, unknown>) => {
    const cur = store.docs.get(path);
    if (!cur) throw new Error("not-found " + path);
    const next = { ...cur };
    for (const [k, v] of Object.entries(data)) {
      const vv = v as { [INC]?: number };
      next[k] =
        vv && typeof vv === "object" && INC in vv
          ? ((cur[k] as number) ?? 0) + (vv[INC] as number)
          : v;
    }
    store.docs.set(path, next);
  };
  return {
    doc: (_db: unknown, ...p: string[]) => ({ path: p.join("/") }),
    increment: (n: number) => ({ [INC]: n }),
    getDoc: async (r: { path: string }) => ({
      exists: () => store.docs.has(r.path),
      data: () => store.docs.get(r.path),
    }),
    serverTimestamp: () => "ts",
    collection: () => ({}),
    where: () => ({}),
    query: () => ({}),
    getDocs: async () => ({
      empty: store.ledger.length === 0,
      size: store.ledger.length,
      docs: store.ledger.map((e) => ({ data: () => e })),
    }),
    runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) => {
      const writes: Array<[string, Record<string, unknown>]> = [];
      const tx = {
        get: async (r: { path: string }) => ({
          exists: () => store.docs.has(r.path),
          data: () => store.docs.get(r.path),
        }),
        update: (r: { path: string }, d: Record<string, unknown>) =>
          writes.push([r.path, d]),
      };
      await fn(tx);
      if (store.failTx > 0) {
        store.failTx--;
        throw new Error("fallo de red en batch");
      }
      writes.forEach(([p, d]) => apply(p, d)); // atómico: todo o nada
    },
  };
});

vi.mock(
  "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository",
  () => ({ FirestoreCostLedgerRepository: class {} }),
);

vi.mock("@/lib/finance/application/CostLedgerApplicationService", () => ({
  CostLedgerApplicationService: class {
    async recordCommittedCost(p: {
      ocId: string;
      imputaciones: Array<{ partidaId: string; monto: number }>;
    }) {
      return p.imputaciones.map((imp) => {
        const ex = store.ledger.find(
          (e) => e.origenId === p.ocId && e.partidaId === imp.partidaId,
        );
        if (ex) return { status: "DEDUPLICATED" };
        store.ledger.push({
          id: `e-${p.ocId}-${imp.partidaId}`,
          origenId: p.ocId,
          partidaId: imp.partidaId,
          monto: imp.monto,
        });
        return { status: "CREATED" };
      });
    }
    async reverseEntry(p: { entryId: string }) {
      const e = store.ledger.find((x) => x.id === p.entryId)!;
      if (e.reversada) return { status: "ERROR" };
      e.reversada = true;
      return { status: "CREATED" };
    }
  },
}));

import {
  procesarAprobacionCascade,
  reversarCompromiso,
} from "../abastecimientoService";

const totales = { subtotal: 300 } as never;
const items = [
  { partidaId: "p1", total: 100 },
  { partidaId: "p1", total: 50 },
  { partidaId: "p2", total: 150 },
] as never;
const aprobar = () =>
  procesarAprobacionCascade("oc1", "OC-1", "obra1", "org1", totales, items, "u");
const cc = (id: string) =>
  store.docs.get(`proyectos/obra1/presupuesto_partidas/${id}`)?.costoComprometido;

beforeEach(() => {
  store.ledger = [];
  store.failTx = 0;
  store.docs = new Map<string, Record<string, unknown>>([
    ["ordenes_compra/oc1", {}],
    ["proyectos/obra1/presupuesto_partidas/p1", { costoComprometido: 0 }],
    ["proyectos/obra1/presupuesto_partidas/p2", { costoComprometido: 0 }],
  ]);
});

describe("compromiso: reparación idempotente del rollup", () => {
  it("fallo del batch tras el ledger: el reintento repara sin doble conteo", async () => {
    store.failTx = 1;
    await expect(aprobar()).rejects.toThrow();
    expect(store.ledger).toHaveLength(2);
    expect(cc("p1")).toBe(0);

    const r = await aprobar(); // ledger DEDUPLICATED, rollup se repara
    expect(r.ledgerResults.every((x) => x.status === "DEDUPLICATED")).toBe(true);
    expect(cc("p1")).toBe(150);
    expect(cc("p2")).toBe(150);
    expect(store.docs.get("ordenes_compra/oc1")?.compromisoAplicado).toBe(true);

    await aprobar(); // tercera vez: no suma
    expect(cc("p1")).toBe(150);
    expect(cc("p2")).toBe(150);
  });

  it("camino feliz y doble aprobación aplican una sola vez", async () => {
    const r = await aprobar();
    expect(r.montoComprometido).toBe(300);
    const r2 = await aprobar();
    expect(r2.montoComprometido).toBe(0);
    expect(cc("p1")).toBe(150);
  });
});

describe("compromiso: partida borrada del presupuesto", () => {
  it("omite la partida inexistente (sin asiento fantasma en el Ledger) y aprueba el resto", async () => {
    store.docs.delete("proyectos/obra1/presupuesto_partidas/p2");
    const r = await aprobar();
    expect(r.partidasInexistentes).toEqual(["p2"]);
    expect(r.advertencias).toHaveLength(1);
    expect(r.advertencias[0]).toMatch(/ya no existe/);
    expect(r.montoComprometido).toBe(150);
    expect(cc("p1")).toBe(150);
    // El Ledger solo recibe la partida que existe.
    expect(store.ledger.map((e) => e.partidaId)).toEqual(["p1"]);
    expect(store.docs.get("ordenes_compra/oc1")?.compromisoAplicado).toBe(true);
  });

  it("si la partida se borra entre la verificación y la transacción, no aborta con NOT_FOUND", async () => {
    // Simula el borrado justo después de escribir el Ledger (antes del rollup).
    const original = store.ledger.push.bind(store.ledger);
    store.ledger.push = (...e: Array<Record<string, unknown>>) => {
      const n = original(...e);
      if (e.some((x) => x.partidaId === "p2")) {
        store.docs.delete("proyectos/obra1/presupuesto_partidas/p2");
      }
      return n;
    };
    const r = await aprobar();
    expect(r.montoComprometido).toBe(150);
    expect(cc("p1")).toBe(150);
    expect(store.docs.get("ordenes_compra/oc1")?.compromisoAplicado).toBe(true);
  });

  it("anular una OC cuya partida se borró no aborta: restaura solo las que existen", async () => {
    await aprobar();
    store.docs.delete("proyectos/obra1/presupuesto_partidas/p2");
    const r = await reversarCompromiso("oc1", "obra1", "org1", "u");
    expect(r.montoReversado).toBe(150);
    expect(cc("p1")).toBe(0);
  });
});

describe("reversa: reparación idempotente del rollup", () => {
  it("fallo del batch en la reversa: reintento deja el rollup exacto", async () => {
    await aprobar();
    store.failTx = 1;
    await expect(reversarCompromiso("oc1", "obra1", "org1", "u")).rejects.toThrow();
    expect(cc("p1")).toBe(150); // rollup intacto, ledger ya reversado

    const r = await reversarCompromiso("oc1", "obra1", "org1", "u");
    expect(r.montoReversado).toBe(300);
    expect(cc("p1")).toBe(0);
    expect(cc("p2")).toBe(0);

    const r2 = await reversarCompromiso("oc1", "obra1", "org1", "u");
    expect(r2.montoReversado).toBe(0);
    expect(cc("p1")).toBe(0);
  });

  it("si el compromiso nunca se aplicó al rollup, no resta", async () => {
    store.failTx = 1;
    await expect(aprobar()).rejects.toThrow();
    await reversarCompromiso("oc1", "obra1", "org1", "u");
    expect(cc("p1")).toBe(0);
  });
});
