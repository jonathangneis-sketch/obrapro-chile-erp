import { describe, expect, it, vi } from "vitest";

const rl = vi.hoisted(() => vi.fn());
vi.mock("@/lib/security/rateLimit", () => ({ checkRateLimitAsync: rl, rateLimitHeaders: () => ({}) }));
const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({ collection: () => ({ doc: () => ({ get }) }) }) }));

import { GET } from "../route";

const llamar = () =>
  GET(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4" } }), { params: Promise.resolve({ token: "t" }) });

describe("GET /api/asistencia/qr/[token] — rate limit", () => {
  it("responde 429 sin tocar Firestore cuando se excede", async () => {
    rl.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 1000, limit: 120 });
    expect((await llamar()).status).toBe(429);
    expect(get).not.toHaveBeenCalled();
  });
  it("permite el tráfico normal", async () => {
    rl.mockResolvedValue({ allowed: true, remaining: 5, resetIn: 1000, limit: 120 });
    get.mockResolvedValue({ exists: false });
    expect((await llamar()).status).toBe(404);
  });
});
