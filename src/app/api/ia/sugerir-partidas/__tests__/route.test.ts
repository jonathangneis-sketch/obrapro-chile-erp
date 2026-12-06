import { describe, expect, it } from "vitest";
import { POST } from "../route";

describe("POST /api/ia/sugerir-partidas (endpoint retirado)", () => {
  it("siempre responde 501 y no devuelve partidas simuladas ni datos de muestra", async () => {
    const res = await POST();
    expect(res.status).toBe(501);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({ error: "Endpoint no implementado." });
    expect(json.partidas).toBeUndefined();
    expect(JSON.stringify(json)).not.toContain("demo-org");
  });
});
