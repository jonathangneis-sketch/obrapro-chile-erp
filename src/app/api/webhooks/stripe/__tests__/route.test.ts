import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  set: vi.fn(async () => undefined),
  get: vi.fn(async () => ({ exists: false })),
}));

vi.mock("@/lib/stripe", () => ({ stripe: { webhooks: { constructEvent: m.constructEvent } } }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ doc: () => ({ set: m.set, get: m.get, collection: () => ({ doc: () => ({ set: m.set }) }) }) }),
  }),
}));

const evento = {
  type: "checkout.session.completed",
  data: { object: { metadata: { uid: "u1" }, customer_email: "a@b.cl" } },
};

const peticion = (firma?: string) =>
  new Request("http://x/api/webhooks/stripe", {
    method: "POST",
    headers: firma ? { "stripe-signature": firma } : {},
    body: JSON.stringify(evento),
  }) as never;

async function cargarRuta() {
  vi.resetModules();
  return (await import("../route")).POST;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/webhooks/stripe", () => {
  it("sin firma y con secreto configurado rechaza aunque NODE_ENV sea development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_real");
    const POST = await cargarRuta();
    const res = await POST(peticion());
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("sin firma en producción rechaza", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const POST = await cargarRuta();
    expect((await POST(peticion())).status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("firma inválida rechaza", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_real");
    m.constructEvent.mockImplementation(() => {
      throw new Error("bad sig");
    });
    const POST = await cargarRuta();
    expect((await POST(peticion("t=1,v1=x"))).status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("idempotente: id de org derivado de la sesión y no reprovisiona si ya existe", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_real");
    const ev = { id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_1", metadata: { uid: "u1" }, customer_email: "a@b.cl" } } };
    m.constructEvent.mockReturnValue(ev);
    const POST = await cargarRuta();
    expect((await POST(peticion("t=1,v1=x"))).status).toBe(200);
    expect(m.set).toHaveBeenCalledTimes(2);
    m.set.mockClear();
    m.get.mockResolvedValueOnce({ exists: true });
    expect((await POST(peticion("t=1,v1=x"))).status).toBe(200);
    expect(m.set).not.toHaveBeenCalled();
  });

  // P-07 (dic-2026): antes el catch tragaba el error y respondía 200.
  it("si falla el aprovisionamiento responde 500 para que Stripe reintente", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_real");
    m.constructEvent.mockReturnValue(evento);
    m.set.mockRejectedValueOnce(new Error("firestore caído"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const POST = await cargarRuta();
    expect((await POST(peticion("t=1,v1=x"))).status).toBe(500);
  });
});
