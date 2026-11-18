import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  fetchMock: vi.fn(),
  config: { activo: true, webhookUrl: "https://erp.example.com/hook", nombre: "ERP" },
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => ({
    collection: () => ({
      doc: () => ({
        collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => m.config }) }) }),
      }),
      add: async () => undefined,
    }),
  }),
}));
vi.mock("@/lib/security/urlSaliente", () => ({
  validarUrlSaliente: async (u: string) => ({ ok: true, url: new URL(u), ips: ["93.184.216.34"] }),
}));

import { POST } from "../route";

const peticion = () =>
  ({
    headers: { get: (k: string) => (k.toLowerCase() === "authorization" ? "Bearer tok" : null) },
    cookies: { get: () => undefined },
    json: async () => ({ edp: { proyectoId: "p1", numeroEdp: 1 } }),
  }) as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", m.fetchMock);
  m.fetchMock.mockResolvedValue(new Response("ok", { status: 200 }));
});

describe("POST /api/integraciones/erp-webhook", () => {
  it("rechaza al rol de solo lectura sin llamar al ERP", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u", organizationId: "o1", role: "lector" });
    const res = await POST(peticion());
    expect(res.status).toBe(403);
    expect(m.fetchMock).not.toHaveBeenCalled();
  });

  it("no sigue redirecciones hacia otros destinos (anti-SSRF)", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u", organizationId: "o1", role: "editor" });
    const res = await POST(peticion());
    expect(res.status).toBe(200);
    expect(m.fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("una respuesta 30x se trata como fallo, no se sigue", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    m.verifyIdToken.mockResolvedValue({ uid: "u", organizationId: "o1", role: "editor" });
    m.fetchMock.mockResolvedValue(new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
    const p = POST(peticion());
    await vi.runAllTimersAsync();
    const res = await p;
    vi.useRealTimers();
    expect((await res.json()).ok).toBe(false);
    expect(m.fetchMock).toHaveBeenCalledTimes(3);
    for (const c of m.fetchMock.mock.calls) expect(c[0]).toBe("https://erp.example.com/hook");
  });
});
