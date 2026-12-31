import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/version", () => {
  it("devuelve el commit publicado y no se guarda en caché", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc1234def");
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(await res.json()).toEqual({ version: "abc1234def" });
  });

  it("fuera de Vercel responde version null, sin inventar una", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
    const res = GET();
    expect(await res.json()).toEqual({ version: null });
  });
});
