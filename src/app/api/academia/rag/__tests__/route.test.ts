import { describe, expect, it } from "vitest";
import { POST } from "../route";

describe("POST /api/academia/rag (feature en construcción)", () => {
  it("responde 503 con FEATURE_UNAVAILABLE y sin citas normativas simuladas", async () => {
    const res = await POST();
    expect(res.status).toBe(503);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.code).toBe("FEATURE_UNAVAILABLE");
    expect(typeof json.error).toBe("string");
    expect(json.sources).toBeUndefined();
    expect(json.answer).toBeUndefined();
  });
});
