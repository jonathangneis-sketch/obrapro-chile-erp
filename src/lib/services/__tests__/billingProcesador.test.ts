import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Procesador de pagos de Flow: COB-05 (no perder días), COB-06 (reconsultar),
 * COB-16 (idempotencia en transacción) y SEC-05 (orden y monto siempre
 * verificados). Flow y Firestore son falsos: nunca se llama a Flow de verdad.
 */
const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = { billing_orders: {}, subscriptions: {} };
  let cola: Promise<unknown> = Promise.resolve();

  const ref = (coll: string, id: string) => ({
    id,
    get: async () => ({ id, exists: store[coll]?.[id] !== undefined, data: () => store[coll]?.[id] }),
    set: async (v: Doc, o?: { merge?: boolean }) => {
      store[coll] ??= {};
      store[coll][id] = o?.merge ? { ...(store[coll][id] ?? {}), ...v } : v;
    },
    update: async (v: Doc) => {
      store[coll][id] = { ...(store[coll][id] ?? {}), ...v };
    },
  });
  const collection = (coll: string) => ({
    doc: (id: string) => ref(coll, id),
    where: (f: string, _op: string, v: unknown) => ({
      limit: () => ({
        get: async () => {
          const e = Object.entries(store[coll] ?? {}).filter(([, d]) => d[f] === v);
          return { empty: e.length === 0, docs: e.map(([id]) => ({ id, data: () => store[coll][id], ref: ref(coll, id) })) };
        },
      }),
    }),
  });
  // Las transacciones de Firestore se serializan ante conflicto: aquí, una cola.
  const runTransaction = (fn: (tx: unknown) => Promise<unknown>) => {
    const r = cola.then(() =>
      fn({
        get: (r: { get: () => Promise<unknown> }) => r.get(),
        set: (r: { set: (v: Doc, o?: { merge?: boolean }) => Promise<void> }, v: Doc, o?: { merge?: boolean }) => r.set(v, o),
        update: (r: { update: (v: Doc) => Promise<void> }, v: Doc) => r.update(v),
      }),
    );
    cola = r.catch(() => undefined);
    return r;
  };
  return { store, db: { collection, runTransaction }, estado: vi.fn(), avisar: vi.fn(async () => ({})) };
});

const { FlowApiErrorFalso } = vi.hoisted(() => ({
  FlowApiErrorFalso: class FlowApiErrorFalso extends Error {
    constructor(public status: number | null) {
      super("flow");
    }
    get esClienteError() {
      return this.status !== null && this.status >= 400 && this.status < 500;
    }
  },
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db }));
vi.mock("@/lib/services/flowService", () => ({
  getFlowPaymentStatus: h.estado,
  FlowApiError: FlowApiErrorFalso,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisar }));

import { procesarPagoFlow } from "../billingProcesador";

const AHORA = new Date("2026-12-10T15:00:00.000Z");
const enDias = (n: number) => new Date(AHORA.getTime() + n * 86_400_000).toISOString();
const pagado = (over: Record<string, unknown> = {}) => ({
  status: 2,
  amount: 119990,
  commerceOrder: "OP-1",
  currency: "CLP",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.store.billing_orders = {
    "OP-1": { commerceOrder: "OP-1", orgId: "org_A", plan: "pro", amount: 119990, flowToken: "tok1", estado: "pending" },
  };
  h.store.subscriptions = {};
  h.estado.mockResolvedValue(pagado());
});

describe("procesarPagoFlow — activación", () => {
  it("primer pago: activa el plan por un mes desde hoy y marca la orden paid", async () => {
    const r = await procesarPagoFlow("tok1", AHORA);
    expect(r.resultado).toBe("activada");
    expect(h.store.subscriptions.org_A).toMatchObject({
      plan: "pro",
      estado: "active",
      venceEn: "2027-01-10T15:00:00.000Z",
      ultimoPagoOrden: "OP-1",
      cancelaAlVencer: false,
    });
    expect(h.store.billing_orders["OP-1"].estado).toBe("paid");
  });

  it("COB-05: pagar por adelantado suma desde el vencimiento actual (no pierde días)", async () => {
    h.store.subscriptions.org_A = {
      plan: "pro", estado: "active", venceEn: enDias(10), creadoEn: "2026-01-01T00:00:00.000Z", activadoEn: "2026-11-10T15:00:00.000Z",
    };
    await procesarPagoFlow("tok1", AHORA);
    // 10-dic + 10 días = 20-dic; + 1 mes = 20-ene.
    expect(h.store.subscriptions.org_A.venceEn).toBe("2027-01-20T15:00:00.000Z");
    expect(h.store.subscriptions.org_A.activadoEn).toBe("2026-11-10T15:00:00.000Z");
    expect(h.store.subscriptions.org_A.creadoEn).toBe("2026-01-01T00:00:00.000Z"); // COB-20
  });

  it("COB-05: dos pagos seguidos suman dos meses", async () => {
    h.store.billing_orders["OP-2"] = { commerceOrder: "OP-2", orgId: "org_A", plan: "pro", amount: 119990, flowToken: "tok2", estado: "pending" };
    await procesarPagoFlow("tok1", AHORA);
    h.estado.mockResolvedValue(pagado({ commerceOrder: "OP-2" }));
    await procesarPagoFlow("tok2", AHORA);
    expect(h.store.subscriptions.org_A.venceEn).toBe("2027-02-10T15:00:00.000Z");
  });

  it("vencida (aunque en gracia): el nuevo mes parte desde hoy, no desde la fecha vieja", async () => {
    h.store.subscriptions.org_A = { plan: "pro", estado: "past_due", venceEn: enDias(-2) };
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.venceEn).toBe("2027-01-10T15:00:00.000Z");
  });

  it("entrar a Constructora (pro) marca la oferta vigente: rige el tope de 5 obras", async () => {
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.ofertaPlanes).toBe("una-metrica-2026-12");
  });

  it("subir de Profesional OGUC a Constructora también marca la oferta vigente", async () => {
    h.store.subscriptions.org_A = { plan: "estudio", estado: "active", venceEn: enDias(3) };
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.ofertaPlanes).toBe("una-metrica-2026-12");
  });

  it("renovar un Pro anterior NO lo marca: conserva proyectos ilimitados", async () => {
    h.store.subscriptions.org_A = { plan: "pro", estado: "active", venceEn: enDias(3) };
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.ofertaPlanes).toBeUndefined();
  });

  it("pagar Profesional OGUC no marca oferta", async () => {
    h.store.billing_orders["OP-1"].plan = "estudio";
    h.store.billing_orders["OP-1"].amount = 39990;
    h.estado.mockResolvedValue(pagado({ amount: 39990 }));
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.ofertaPlanes).toBeUndefined();
  });

  it("volver a pagar anula una cancelación pendiente", async () => {
    h.store.subscriptions.org_A = { plan: "pro", estado: "active", venceEn: enDias(5), cancelaAlVencer: true };
    await procesarPagoFlow("tok1", AHORA);
    expect(h.store.subscriptions.org_A.cancelaAlVencer).toBe(false);
  });

  it("orden ya pagada: no se extiende otra vez (idempotente)", async () => {
    await procesarPagoFlow("tok1", AHORA);
    const venceEn = h.store.subscriptions.org_A.venceEn;
    const r = await procesarPagoFlow("tok1", AHORA);
    expect(r.resultado).toBe("ya_pagada");
    expect(h.store.subscriptions.org_A.venceEn).toBe(venceEn);
  });

  it("COB-16: dos avisos simultáneos del mismo pago extienden UNA sola vez", async () => {
    h.store.subscriptions.org_A = { plan: "pro", estado: "active", venceEn: enDias(10) };
    const [a, b] = await Promise.all([procesarPagoFlow("tok1", AHORA), procesarPagoFlow("tok1", AHORA)]);
    expect([a.resultado, b.resultado].sort()).toEqual(["activada", "ya_pagada"]);
    expect(h.store.subscriptions.org_A.venceEn).toBe("2027-01-20T15:00:00.000Z");
  });
});

describe("procesarPagoFlow — verificación de orden y monto (SEC-05)", () => {
  it.each([
    ["monto menor", { amount: 1000 }],
    ["otra orden", { commerceOrder: "OP-OTRA" }],
    ["sin orden en la respuesta de Flow", { commerceOrder: undefined }],
    ["otra moneda", { currency: "USD" }],
  ])("%s: no activa, deja la orden en revision_manual y avisa (crítica)", async (_n, over) => {
    h.estado.mockResolvedValue(pagado(over));
    const r = await procesarPagoFlow("tok1", AHORA);
    expect(r.resultado).toBe("revision_manual");
    expect(h.store.subscriptions.org_A).toBeUndefined();
    expect(h.store.billing_orders["OP-1"].estado).toBe("revision_manual");
    expect(h.avisar).toHaveBeenCalledTimes(1);
    expect((h.avisar.mock.calls[0] as unknown as [{ gravedad: string }])[0].gravedad).toBe("critica");
  });

  it("C-2: Flow devuelve el monto como texto numérico: se acepta si cubre la orden", async () => {
    h.estado.mockResolvedValue(pagado({ amount: "119990" }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("activada");
  });

  it.each([
    ["texto numérico menor", "1000"],
    ["texto no numérico", "mucho"],
    ["texto vacío", ""],
    ["no finito", Infinity],
    ["NaN", NaN],
    ["nulo", null],
  ])("C-2: monto inválido o insuficiente (%s) no activa: revision_manual", async (_n, amount) => {
    h.estado.mockResolvedValue(pagado({ amount }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("revision_manual");
    expect(h.store.subscriptions.org_A).toBeUndefined();
  });

  it("un monto mayor al de la orden sí se acepta (solo el pago de menos es el riesgo)", async () => {
    h.estado.mockResolvedValue(pagado({ amount: 120000 }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("activada");
  });
});

describe("procesarPagoFlow — otros estados y reconsulta (COB-06)", () => {
  it("rechazado y luego pagado con el mismo token: activa", async () => {
    h.estado.mockResolvedValueOnce(pagado({ status: 3 }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("rechazada");
    expect(h.store.billing_orders["OP-1"].estado).toBe("rejected");
    expect(h.store.subscriptions.org_A).toBeUndefined();

    h.estado.mockResolvedValueOnce(pagado());
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("activada");
    expect(h.store.billing_orders["OP-1"].estado).toBe("paid");
  });

  it("anulado: la orden queda cancelled y también se puede reconsultar", async () => {
    h.estado.mockResolvedValueOnce(pagado({ status: 4 }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("anulada");
    expect(h.store.billing_orders["OP-1"].estado).toBe("cancelled");
    h.estado.mockResolvedValueOnce(pagado());
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("activada");
  });

  it("pendiente: no toca la orden", async () => {
    h.estado.mockResolvedValueOnce(pagado({ status: 1 }));
    expect((await procesarPagoFlow("tok1", AHORA)).resultado).toBe("pendiente");
    expect(h.store.billing_orders["OP-1"].estado).toBe("pending");
  });

  it("sin orden para ese token: sin_orden", async () => {
    expect((await procesarPagoFlow("otro", AHORA)).resultado).toBe("sin_orden");
  });

  it("Flow no reconoce el token (4xx) y no es de ninguna orden: token_desconocido, sin activar", async () => {
    h.estado.mockRejectedValueOnce(new FlowApiErrorFalso(400));
    expect((await procesarPagoFlow("inventado", AHORA)).resultado).toBe("token_desconocido");
    expect(h.store.subscriptions.org_A).toBeUndefined();
  });

  it("Flow responde 4xx pero el token SÍ es de una orden nuestra: error (se reintenta), no se descarta", async () => {
    h.estado.mockRejectedValueOnce(new FlowApiErrorFalso(400));
    await expect(procesarPagoFlow("tok1", AHORA)).rejects.toThrow();
  });

  it("Flow caído (5xx / sin respuesta): error para que el webhook responda 500", async () => {
    h.estado.mockRejectedValueOnce(new FlowApiErrorFalso(null));
    await expect(procesarPagoFlow("tok1", AHORA)).rejects.toThrow();
  });
});
