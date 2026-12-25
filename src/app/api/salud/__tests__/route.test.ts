import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: () => ({ limit: () => ({ get: h.get }) }) }),
}));

import { GET } from "../route";

beforeEach(() => {
  h.get.mockReset();
  h.get.mockResolvedValue({ empty: false });
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abcdef1234567890");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("GET /api/salud (público)", () => {
  it("200 con estado ok y la versión corta del commit", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({ estado: "ok", version: "abcdef1", firestore: "ok" });
    expect(typeof cuerpo.hora).toBe("string");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("solo expone los 4 campos previstos (nada sensible)", async () => {
    const cuerpo = await (await GET()).json();
    expect(Object.keys(cuerpo).sort()).toEqual(["estado", "firestore", "hora", "version"]);
  });

  it("503 si Firestore falla, sin filtrar el mensaje del error", async () => {
    h.get.mockRejectedValue(new Error("PERMISSION_DENIED proyecto-secreto"));
    const res = await GET();
    expect(res.status).toBe(503);
    const texto = JSON.stringify(await res.json());
    expect(texto).toContain("degradado");
    expect(texto).not.toContain("proyecto-secreto");
  });

  it("503 si Firestore no responde en 3 s", async () => {
    vi.useFakeTimers();
    h.get.mockReturnValue(new Promise(() => {}));
    const pendiente = GET();
    await vi.advanceTimersByTimeAsync(3_100);
    expect((await pendiente).status).toBe(503);
  });

  it("sin variable de commit, version es null", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
    expect((await (await GET()).json()).version).toBeNull();
  });
});
