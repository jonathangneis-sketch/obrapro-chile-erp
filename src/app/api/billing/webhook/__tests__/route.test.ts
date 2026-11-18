import { createHmac } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  estado: vi.fn(async () => ({ status: 2, amount: 100, commerceOrder: "c1" })),
  get: vi.fn(async () => ({ empty: true, docs: [] })),
}));

vi.mock("@/lib/services/flowService", () => ({
  flowConfigured: () => true,
  getFlowPaymentStatus: m.estado,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ where: () => ({ limit: () => ({ get: m.get }) }) }),
    batch: () => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn() }),
  }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true }),
  rateLimitHeaders: () => ({}),
}));
vi.mock("@/lib/security/apiAuth", () => ({ getClientIP: () => "1.1.1.1" }));

import { POST } from "../route";

const SECRETO = "flow-secret";

function firmado(params: Record<string, string>) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}${params[k]}`)
    .join("");
  const s = createHmac("sha256", SECRETO).update(toSign).digest("hex");
  return new URLSearchParams({ ...params, s }).toString();
}

const form = (body: string) =>
  new Request("http://x/api/billing/webhook", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  }) as never;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.FLOW_SECRET_KEY = SECRETO;
});

describe("POST /api/billing/webhook — firma de Flow", () => {
  it("un body JSON sin firma ya no salta la verificación", async () => {
    const res = await POST(
      new Request("http://x/api/billing/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "tok" }),
      }) as never,
    );
    expect(res.status).toBe(200);
    expect(m.estado).not.toHaveBeenCalled();
  });

  it("form con firma inválida no consulta a Flow", async () => {
    await POST(form("token=tok&s=deadbeef"));
    expect(m.estado).not.toHaveBeenCalled();
  });

  it("form con firma válida consulta el estado en Flow", async () => {
    await POST(form(firmado({ token: "tok" })));
    expect(m.estado).toHaveBeenCalledWith("tok");
  });
});
