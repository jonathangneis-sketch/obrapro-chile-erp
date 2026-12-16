import { describe, it, expect, beforeEach, beforeAll, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHmac } from "crypto";

/**
 * ObraPro Chile — Test de integración del flujo de billing (Flow).
 *
 * Cubre la lógica server-side donde vive el dinero y la seguridad:
 *   - POST /api/billing/checkout  (crear orden de pago)
 *   - POST /api/billing/webhook   (activar suscripción tras confirmar con Flow)
 *
 * Flow y el Admin SDK se mockean. El webhook NUNCA confía en el body: re-consulta
 * el estado a Flow (mockeado), verifica la firma HMAC y el monto. Estos tests
 * blindan precisamente esas ramas (firma inválida, monto insuficiente, idempotencia).
 */

const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = {
    organizaciones: {},
    billing_orders: {},
    subscriptions: {},
  };
  let auto = 0;

  const docSnap = (coll: string, id: string) => ({
    id,
    exists: store[coll]?.[id] !== undefined,
    data: () => store[coll]?.[id],
    ref: docRef(coll, id),
  });
  function docRef(coll: string, id: string) {
    return {
      id,
      get: async () => docSnap(coll, id),
      set: async (v: Doc, opts?: { merge?: boolean }) => {
        store[coll] ??= {};
        store[coll][id] = opts?.merge
          ? { ...(store[coll][id] ?? {}), ...v }
          : v;
      },
      update: async (v: Doc) => {
        store[coll] ??= {};
        store[coll][id] = { ...(store[coll][id] ?? {}), ...v };
      },
    };
  }
  type Filter = { f: string; v: unknown };
  function makeQuery(coll: string, filters: Filter[], lim?: number) {
    return {
      where: (f: string, _op: string, v: unknown) =>
        makeQuery(coll, [...filters, { f, v }], lim),
      limit: (n: number) => makeQuery(coll, filters, n),
      get: async () => {
        let entries = Object.entries(store[coll] ?? {}).filter(([, d]) =>
          filters.every((fl) => (d as Doc)[fl.f] === fl.v),
        );
        if (lim) entries = entries.slice(0, lim);
        return {
          empty: entries.length === 0,
          docs: entries.map(([id]) => docSnap(coll, id)),
        };
      },
    };
  }
  const collection = (coll: string) => ({
    doc: (id?: string) => docRef(coll, id ?? `auto_${++auto}`),
    where: (f: string, _op: string, v: unknown) => makeQuery(coll, [{ f, v }]),
  });
  const batch = () => {
    const ops: Array<() => Promise<void>> = [];
    return {
      update: (ref: { update: (v: Doc) => Promise<void> }, v: Doc) => {
        ops.push(() => ref.update(v));
      },
      set: (
        ref: { set: (v: Doc, o?: { merge?: boolean }) => Promise<void> },
        v: Doc,
        o?: { merge?: boolean },
      ) => {
        ops.push(() => ref.set(v, o));
      },
      commit: async () => {
        for (const op of ops) await op();
      },
    };
  };

  const runTransaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      get: (r: { get: () => Promise<unknown> }) => r.get(),
      set: (r: { set: (v: Doc, o?: { merge?: boolean }) => Promise<void> }, v: Doc, o?: { merge?: boolean }) => r.set(v, o),
      update: (r: { update: (v: Doc) => Promise<void> }, v: Doc) => r.update(v),
    });
  const adminDb = () => ({ collection, batch, runTransaction });
  const adminAuth = () => ({
    verifyIdToken: async (t: string) => {
      if (!t || t === "bad") throw new Error("invalid token");
      const [uid, org, email] = t.split("|");
      // Token de un dueño verificado: checkout y cancelación ahora exigen sesión
      // de staff con rol de dueño/administrador y correo verificado.
      return {
        uid,
        organizationId: org || undefined,
        email: email || undefined,
        email_verified: true,
        role: "owner",
        rolAplicacion: "SUPER_ADMIN",
      };
    },
  });

  const flow = {
    createFlowPayment: vi.fn(async () => ({
      token: "flowtok-1",
      url: "https://sandbox.flow.cl/pay",
      redirectUrl: "https://sandbox.flow.cl/pay?token=flowtok-1",
    })),
    getFlowPaymentStatus: vi.fn(),
    flowConfigured: vi.fn(() => true),
  };

  const reset = () => {
    for (const k of Object.keys(store)) store[k] = {};
    auto = 0;
    flow.createFlowPayment.mockClear();
    flow.getFlowPaymentStatus.mockReset();
    flow.flowConfigured.mockReturnValue(true);
  };

  return { store, adminDb, adminAuth, flow, reset };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: h.adminAuth,
  adminDb: h.adminDb,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: vi.fn(async () => ({})) }));
vi.mock("@/lib/services/flowService", () => ({
  FlowApiError: class FlowApiError extends Error {},
  FlowConfigError: class FlowConfigError extends Error {},
  createFlowPayment: h.flow.createFlowPayment,
  getFlowPaymentStatus: h.flow.getFlowPaymentStatus,
  flowConfigured: h.flow.flowConfigured,
}));

import { POST as checkout } from "@/app/api/billing/checkout/route";
import { POST as webhook } from "@/app/api/billing/webhook/route";

const SECRET = "testsecret";

// Construye un body urlencoded firmado como lo haría Flow.
function signedBody(params: Record<string, string>): string {
  const sorted = Object.keys(params).sort();
  const toSign = sorted.map((k) => `${k}${params[k]}`).join("");
  const s = createHmac("sha256", SECRET).update(toSign).digest("hex");
  return new URLSearchParams({ ...params, s }).toString();
}
const webhookReq = (body: string) =>
  new NextRequest("http://localhost/api/billing/webhook", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
const checkoutReq = (body: unknown) =>
  new NextRequest("http://localhost/api/billing/checkout", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://app.obrapro.cl",
    },
    body: JSON.stringify(body),
  });

beforeAll(() => {
  process.env.FLOW_SECRET_KEY = SECRET;
});

beforeEach(() => {
  h.reset();
  h.store.organizaciones["org_A"] = {
    id: "org_A",
    nombre: "Constructora A",
    members: { uid_owner: "owner" },
  };
});

// ── Checkout ─────────────────────────────────────────────────────────────────
describe("POST /api/billing/checkout", () => {
  it("503 si Flow no está configurado", async () => {
    h.flow.flowConfigured.mockReturnValueOnce(false);
    const res = await checkout(
      checkoutReq({ idToken: "uid_owner|org_A|o@y.cl", plan: "pro" }),
    );
    expect(res.status).toBe(503);
  });

  it("400 si el plan no es pagable (free)", async () => {
    const res = await checkout(
      checkoutReq({ idToken: "uid_owner|org_A|o@y.cl", plan: "free" }),
    );
    expect(res.status).toBe(400);
  });

  it("crea la orden pendiente y devuelve la URL de redirección de Flow", async () => {
    const res = await checkout(
      checkoutReq({ idToken: "uid_owner|org_A|o@y.cl", plan: "pro" }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.redirectUrl).toContain("flow.cl");
    const orders = Object.values(h.store.billing_orders);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      orgId: "org_A",
      plan: "pro",
      estado: "pending",
    });
  });
});

// ── Webhook ──────────────────────────────────────────────────────────────────
describe("POST /api/billing/webhook", () => {
  beforeEach(() => {
    h.store.billing_orders["OP-1"] = {
      commerceOrder: "OP-1",
      orgId: "org_A",
      uid: "uid_owner",
      plan: "pro",
      amount: 29990,
      flowToken: "flowtok-1",
      estado: "pending",
    };
  });

  it("activa la suscripción cuando Flow confirma pago por el monto correcto", async () => {
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 2,
      amount: 29990,
      commerceOrder: "OP-1",
    });
    const res = await webhook(webhookReq(signedBody({ token: "flowtok-1" })));
    expect(res.status).toBe(200);
    expect(h.store.subscriptions["org_A"]).toMatchObject({
      plan: "pro",
      estado: "active",
    });
    expect(h.store.billing_orders["OP-1"].estado).toBe("paid");
  });

  it("NO activa si el monto pagado es menor al del plan (anti-fraude); queda para revisión manual", async () => {
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 2,
      amount: 1000,
      commerceOrder: "OP-1",
    });
    const res = await webhook(webhookReq(signedBody({ token: "flowtok-1" })));
    expect(res.status).toBe(200);
    expect(h.store.subscriptions["org_A"]).toBeUndefined();
    expect(h.store.billing_orders["OP-1"].estado).toBe("revision_manual");
  });

  it("COB-01: con solo `token` (sin `s`) el pago se confirma contra Flow y activa el plan", async () => {
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 2,
      amount: 29990,
      commerceOrder: "OP-1",
      currency: "CLP",
    });
    const res = await webhook(webhookReq("token=flowtok-1"));
    expect(res.status).toBe(200);
    expect(h.flow.getFlowPaymentStatus).toHaveBeenCalledWith("flowtok-1");
    expect(h.store.subscriptions["org_A"]).toMatchObject({ plan: "pro", estado: "active" });
  });

  it("rechaza firma HMAC inválida sin activar nada", async () => {
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 2,
      amount: 29990,
      commerceOrder: "OP-1",
    });
    const body = "token=flowtok-1&s=firma-falsa";
    const res = await webhook(webhookReq(body));
    expect(res.status).toBe(200);
    expect(h.store.subscriptions["org_A"]).toBeUndefined();
    expect(h.store.billing_orders["OP-1"].estado).toBe("pending");
    expect(h.flow.getFlowPaymentStatus).not.toHaveBeenCalled();
  });

  it("idempotencia: una orden ya pagada no se reprocesa", async () => {
    h.store.billing_orders["OP-1"].estado = "paid";
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 2,
      amount: 29990,
      commerceOrder: "OP-1",
    });
    const res = await webhook(webhookReq(signedBody({ token: "flowtok-1" })));
    expect(res.status).toBe(200);
    expect(h.store.subscriptions["org_A"]).toBeUndefined(); // no se vuelve a crear
  });

  it("pago rechazado (status 3) marca la orden rejected sin suscripción", async () => {
    h.flow.getFlowPaymentStatus.mockResolvedValueOnce({
      status: 3,
      amount: 29990,
      commerceOrder: "OP-1",
    });
    const res = await webhook(webhookReq(signedBody({ token: "flowtok-1" })));
    expect(res.status).toBe(200);
    expect(h.store.subscriptions["org_A"]).toBeUndefined();
    expect(h.store.billing_orders["OP-1"].estado).toBe("rejected");
  });
});
