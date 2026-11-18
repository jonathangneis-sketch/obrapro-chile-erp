import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({ uid: "u", error: null }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: {},
}));

import { POST } from "../route";

const peticion = (body: unknown) =>
  new Request("http://x/api/integraciones/test-connection", {
    method: "POST",
    body: JSON.stringify(body),
  }) as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", m.fetchMock);
  m.fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "OK", main: {}, weather: [] }), { status: 200 }));
});

describe("POST /api/integraciones/test-connection — inyección en URL", () => {
  it("codifica la API key para que no inyecte parámetros en la consulta", async () => {
    await POST(peticion({ id: "openweather", values: { apiKey: "abc&units=x#frag" } }));
    const url = String(m.fetchMock.mock.calls[0][0]);
    expect(url).toContain("appid=abc%26units%3Dx%23frag");
    expect(new URL(url).hostname).toBe("api.openweathermap.org");
  });

  it("codifica phoneNumberId y accessToken de WhatsApp (sin path traversal)", async () => {
    m.fetchMock.mockResolvedValue(new Response(JSON.stringify({ display_phone_number: "1" }), { status: 200 }));
    await POST(peticion({ id: "whatsapp", values: { phoneNumberId: "../me/accounts?x=", accessToken: "t&y=1" } }));
    const url = new URL(String(m.fetchMock.mock.calls[0][0]));
    expect(url.hostname).toBe("graph.facebook.com");
    expect(url.pathname).toBe("/v19.0/..%2Fme%2Faccounts%3Fx%3D");
    expect(url.searchParams.get("access_token")).toBe("t&y=1");
  });
});
