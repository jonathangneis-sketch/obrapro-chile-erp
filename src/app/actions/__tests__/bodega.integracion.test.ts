/**
 * Integración de bodegaActions con un Firestore Admin falso en memoria.
 *
 * Invariantes:
 *  - Cost Ledger (suma con signo) == rollups de presupuesto_partidas.
 *  - Un traslado de costo entre partidas no cambia el total del proyecto.
 *  - Cada REVERSA compensa exactamente el tramo trasladado (neto 0 en origen).
 *  - Recepción + salida a la misma partida: el costo no se cuenta dos veces.
 *  - Una salida que falla (stock insuficiente) no deja escrituras parciales.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, fakeDb, resetStore } = vi.hoisted(() => {
  type DocData = Record<string, unknown>;
  interface FakeSnap {
    exists: boolean;
    id: string | undefined;
    ref: FakeDocRef;
    data: () => DocData | undefined;
  }
  interface FakeDocRef {
    path: string;
    id: string | undefined;
    collection: (c: string) => FakeColRef;
    get: () => Promise<FakeSnap>;
    set: (d: DocData) => Promise<void>;
    update: (d: DocData) => Promise<void>;
  }
  interface FakeQueryResult {
    empty: boolean;
    docs: FakeSnap[];
  }
  interface FakeQuery {
    where: (f: string, _op: string, v: unknown) => FakeQuery;
    limit: (n: number) => FakeQuery;
    __query: true;
    __run: () => FakeQueryResult;
    get: () => Promise<FakeQueryResult>;
  }
  interface FakeColRef extends FakeQuery {
    doc: (id?: string) => FakeDocRef;
    add: (d: DocData) => Promise<FakeDocRef>;
  }
  interface FakeTx {
    get: (x: FakeQuery | FakeDocRef) => Promise<FakeQueryResult | FakeSnap>;
    set: (ref: FakeDocRef, d: DocData) => void;
    update: (ref: FakeDocRef, d: DocData) => void;
  }

  const store = new Map<string, DocData>();
  let seq = 0;
  const INC = "__inc";
  const SERVER_TS = "__ts";
  const DEL = "__del";

  const apply = (prev: DocData | undefined, patch: DocData, merge: boolean): DocData => {
    const base: DocData = merge ? { ...(prev ?? {}) } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === "object" && INC in v) base[k] = Number(base[k] ?? 0) + Number((v as Record<string, unknown>)[INC]);
      else if (v && typeof v === "object" && SERVER_TS in v) base[k] = "TS";
      else if (v && typeof v === "object" && DEL in v) delete base[k];
      else if (v !== undefined) base[k] = structuredClone(v);
    }
    return base;
  };

  const docRef = (path: string): FakeDocRef => ({
    path,
    id: path.split("/").pop(),
    collection: (c: string) => colRef(`${path}/${c}`),
    get: async () => snap(path),
    set: async (d: DocData) => void store.set(path, apply(undefined, d, false)),
    update: async (d: DocData) => {
      if (!store.has(path)) throw new Error("NOT_FOUND " + path);
      store.set(path, apply(store.get(path), d, true));
    },
  });
  const snap = (path: string): FakeSnap => ({
    exists: store.has(path),
    id: path.split("/").pop(),
    ref: docRef(path),
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });
  const colRef = (path: string): FakeColRef => {
    const q = (filtros: Array<[string, unknown]>, lim?: number): FakeQuery => ({
      where: (f: string, _op: string, v: unknown) => q([...filtros, [f, v]], lim),
      limit: (n: number) => q(filtros, n),
      __query: true,
      __run: () => {
        const docs = [...store.keys()]
          .filter((p) => p.startsWith(path + "/") && !p.slice(path.length + 1).includes("/"))
          .filter((p) => filtros.every(([f, v]) => store.get(p)![f] === v))
          .slice(0, lim)
          .map(snap);
        return { empty: docs.length === 0, docs };
      },
      get: async () => q(filtros, lim).__run(),
    });
    return {
      ...q([]),
      doc: (id?: string) => docRef(`${path}/${id ?? `auto${++seq}`}`),
      add: async (d: DocData) => {
        const p = `${path}/auto${++seq}`;
        store.set(p, apply(undefined, d, false));
        return docRef(p);
      },
    };
  };

  const fakeDb = {
    collection: (c: string) => colRef(c),
    runTransaction: async (fn: (tx: FakeTx) => Promise<void>) => {
      const ops: Array<() => void> = [];
      const tx: FakeTx = {
        get: async (x: FakeQuery | FakeDocRef) => ("__query" in x ? x.__run() : snap(x.path)),
        set: (ref: FakeDocRef, d: DocData) => void ops.push(() => store.set(ref.path, apply(undefined, d, false))),
        update: (ref: FakeDocRef, d: DocData) =>
          void ops.push(() => {
            if (!store.has(ref.path)) throw new Error("NOT_FOUND " + ref.path);
            store.set(ref.path, apply(store.get(ref.path), d, true));
          }),
      };
      await fn(tx);
      ops.forEach((o) => o());
    },
  };
  return { store, fakeDb, resetStore: () => { store.clear(); seq = 0; } };
});

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => fakeDb }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    increment: (n: number) => ({ __inc: n }),
    serverTimestamp: () => ({ __ts: true }),
    delete: () => ({ __del: true }),
  },
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({
  ROLES_BODEGA: ["bodeguero"],
  assertAccesoProyecto: vi.fn(async () => ({ uid: "u1", organizationId: "org1" })),
}));

import { registrarSalidaAction, registrarEntradaAction, registrarAjusteAction, procesarRecepcionOCAction } from "../bodegaActions";

const P = "proyectos/p1";
const LEDGER = "organizaciones/org1/cost_ledger";
const partida = (id: string) => store.get(`${P}/presupuesto_partidas/${id}`)!;
const item = () => store.get(`${P}/bodega/it1`)!;

function ledger() {
  return [...store.entries()].filter(([p]) => p.startsWith(LEDGER + "/")).map(([, v]) => v);
}
const neto = (partidaId: string, tipo: string) =>
  ledger()
    .filter((e) => e.partidaId === partidaId && e.tipo === tipo)
    .reduce((s, e) => s + Number(e.signo) * Number(e.monto), 0);
const totalIncurrido = () => ledger().filter((e) => e.tipo === "INCURRIDO").reduce((s, e) => s + Number(e.signo) * Number(e.monto), 0);

/** Invariante central: el ledger y los rollups legacy de cada partida coinciden. */
function assertLedgerIgualRollups(ids: string[]) {
  for (const id of ids) {
    expect(partida(id).costoIncurridoTotal ?? 0, `incurrido ${id}`).toBe(neto(id, "INCURRIDO"));
    expect(partida(id).costoIncurridoMateriales ?? 0, `materiales ${id}`).toBe(neto(id, "INCURRIDO"));
  }
}

function seed(itemData: Record<string, unknown> = {}) {
  store.set(`${P}/bodega/it1`, { nombre: "Cemento", stockActual: 100, costoPromedio: 10, ...itemData });
  store.set(`${P}/presupuesto_partidas/A`, { costoIncurridoTotal: 0, costoIncurridoMateriales: 0, costoComprometido: 0 });
  store.set(`${P}/presupuesto_partidas/B`, { costoIncurridoTotal: 0, costoIncurridoMateriales: 0, costoComprometido: 0 });
}

const salida = (cant: number, pid: string) =>
  registrarSalidaAction("tok", "p1", "it1", cant, "x", "Bod", pid, pid, "obs");

beforeEach(() => resetStore());

describe("salidas de bodega", () => {
  it("imputa a la partida al PPM y doble escribe ledger + rollup", async () => {
    seed();
    await salida(10, "A");
    expect(ledger()).toHaveLength(1);
    expect(ledger()[0]).toMatchObject({ partidaId: "A", monto: 100, signo: 1, origenTipo: "SALIDA_BODEGA" });
    expect(partida("A").costoIncurridoTotal).toBe(100);
    expect(item().stockActual).toBe(90);
    assertLedgerIgualRollups(["A", "B"]);
  });

  it("stock insuficiente: falla sin escrituras parciales", async () => {
    seed({ stockActual: 5 });
    const res = await salida(10, "A");
    expect(res).toEqual({ ok: false, error: expect.stringMatching(/Stock insuficiente/) });
    expect(ledger()).toHaveLength(0);
    expect(item().stockActual).toBe(5);
    expect(partida("A").costoIncurridoTotal).toBe(0);
  });

  it("partida inexistente: rechaza y no toca stock ni ledger", async () => {
    seed();
    const res = await salida(1, "ZZZ");
    expect(res).toEqual({ ok: false, error: expect.stringMatching(/no existe/) });
    expect(item().stockActual).toBe(100);
    expect(ledger()).toHaveLength(0);
  });

  it("ajuste de conteo no genera costo; entrada tampoco", async () => {
    seed();
    await registrarAjusteAction("tok", "p1", "it1", 80, "x", "Bod");
    await registrarEntradaAction("tok", "p1", "it1", 5, "x", "Bod");
    expect(item().stockActual).toBe(85);
    expect(ledger()).toHaveLength(0);
  });
});

describe("traslado de costo entre partidas (REVERSA)", () => {
  // Recibido para A: 40 u imputadas a $1000 c/u => A tiene 40.000 incurrido.
  const seedImputadoA = () => {
    seed({
      stockActual: 40,
      costoPromedio: 1000,
      stockImputado: 40,
      imputadoPorPartida: { A: { cantidad: 40, monto: 40000 } },
    });
    store.set(`${P}/presupuesto_partidas/A`, {
      costoIncurridoTotal: 40000,
      costoIncurridoMateriales: 40000,
      costoComprometido: 0,
    });
    store.set(`${LEDGER}/seedA`, {
      partidaId: "A", tipo: "INCURRIDO", signo: 1, monto: 40000, origenTipo: "RECEPCION",
    });
  };

  it("salida a otra partida traslada el costo: total del proyecto constante y neto de origen en 0", async () => {
    seedImputadoA();
    const antes = totalIncurrido();
    await salida(40, "B");

    const reversas = ledger().filter((e) => e.origenTipo === "REVERSA");
    expect(reversas).toHaveLength(1);
    expect(reversas[0]).toMatchObject({ partidaId: "A", signo: -1, monto: 40000 });
    expect(neto("A", "INCURRIDO")).toBe(0);
    expect(neto("B", "INCURRIDO")).toBe(40000);
    expect(totalIncurrido()).toBe(antes); // el traslado no cambia el total
    expect(partida("A").costoIncurridoTotal).toBe(0);
    expect(partida("B").costoIncurridoTotal).toBe(40000);
    assertLedgerIgualRollups(["A", "B"]);
    expect(item().imputadoPorPartida).toEqual({});
    expect(item().stockImputado).toBe(0);
  });

  it("traslado parcial proporcional; el resto sin costo previo se imputa al PPM", async () => {
    seedImputadoA();
    await salida(10, "B"); // 10 u trasladadas de A a B (10.000)
    expect(neto("A", "INCURRIDO")).toBe(30000);
    expect(neto("B", "INCURRIDO")).toBe(10000);
    expect(totalIncurrido()).toBe(40000);
    expect(item().imputadoPorPartida).toEqual({ A: { cantidad: 30, monto: 30000 } });
    assertLedgerIgualRollups(["A", "B"]);
  });

  it("salida a la MISMA partida donde se imputó: no hay costo doble ni reversa", async () => {
    seedImputadoA();
    await salida(40, "A");
    expect(ledger().filter((e) => e.origenTipo !== "RECEPCION")).toHaveLength(0);
    expect(partida("A").costoIncurridoTotal).toBe(40000);
    expect(item().stockImputado).toBe(0);
  });

  it("origen eliminado: no se traslada ni se escribe reversa huérfana", async () => {
    seedImputadoA();
    store.delete(`${P}/presupuesto_partidas/A`);
    await salida(40, "B");
    expect(ledger().filter((e) => e.origenTipo === "REVERSA")).toHaveLength(0);
    expect(neto("B", "INCURRIDO")).toBe(0);
  });

  it("idempotencyKey de cada asiento es única", async () => {
    seedImputadoA();
    await salida(20, "B");
    await salida(20, "B");
    const keys = ledger().map((e) => e.idempotencyKey).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("recepción de OC + salida (comprometido -> incurrido)", () => {
  const seedOC = () => {
    store.set(`${P}/presupuesto_partidas/A`, { costoIncurridoTotal: 0, costoIncurridoMateriales: 0, costoComprometido: 5000 });
    store.set(`${P}/presupuesto_partidas/B`, { costoIncurridoTotal: 0, costoIncurridoMateriales: 0, costoComprometido: 0 });
    store.set(`${LEDGER}/ocComp`, { partidaId: "A", tipo: "COMPROMETIDO", signo: 1, monto: 5000, origenTipo: "OC" });
    store.set("ordenes_compra/oc1", {
      proyectoId: "p1", estado: "APROBADA", numero: "OC-1", moneda: "CLP", organizationId: "org1",
      items: [{ id: "i1", descripcion: "Fierro", cantidad: 50, precioUnitario: 100, partidaId: "A", unidad: "kg" }],
    });
  };
  const recibir = (cant: number) =>
    procesarRecepcionOCAction("tok", "p1", {
      ocId: "oc1", ocNumero: "OC-1", responsableNombre: "Bod",
      items: [{ itemOCId: "i1", cantidadRecibida: cant }],
    } as unknown as Parameters<typeof procesarRecepcionOCAction>[2]);

  it("libera comprometido e imputa incurrido; ledger == rollups", async () => {
    seedOC();
    const r = await recibir(50);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(r.error);
    expect(r.resultado.montoNeto).toBe(5000);
    expect(neto("A", "COMPROMETIDO")).toBe(0);
    expect(neto("A", "INCURRIDO")).toBe(5000);
    expect(partida("A").costoComprometido).toBe(0);
    assertLedgerIgualRollups(["A", "B"]);
  });

  it("recepción y luego salida a otra partida: traslada, total constante", async () => {
    seedOC();
    const r = await recibir(50);
    expect(r.ok).toBe(true);
    const bodegaId = [...store.keys()].find((k) => k.startsWith(`${P}/bodega/`))!.split("/").pop()!;
    const sal = await registrarSalidaAction("tok", "p1", bodegaId, 50, "x", "Bod", "B", "B");
    expect(sal.ok).toBe(true);
    expect(neto("A", "INCURRIDO")).toBe(0);
    expect(neto("B", "INCURRIDO")).toBe(5000);
    expect(totalIncurrido()).toBe(5000);
    assertLedgerIgualRollups(["A", "B"]);
  });

  it("recibir más de lo pendiente falla con { ok: false, error } y no duplica nada (no doble imputación)", async () => {
    seedOC();
    expect((await recibir(50)).ok).toBe(true);
    const antes = ledger().length;
    const fallo = await recibir(1);
    expect(fallo.ok).toBe(false);
    if (!fallo.ok) expect(fallo.error.length).toBeGreaterThan(5);
    expect(ledger()).toHaveLength(antes);
    expect(partida("A").costoIncurridoTotal).toBe(5000);
  });
});
