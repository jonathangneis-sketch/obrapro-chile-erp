import { describe, expect, it } from "vitest";
import { GET, POST } from "../route";

describe("/api/integraciones/previred (retirada)", () => {
  it.each([
    ["POST", POST],
    ["GET", GET],
  ])("%s responde 410 Gone con el destino correcto", async (_metodo, handler) => {
    const res = await handler();
    expect(res.status).toBe(410);
    const body = await res.json();
    expect(body).toMatchObject({
      error: "Endpoint retirado",
      code: "ENDPOINT_GONE",
      reemplazo: "/api/integraciones/previred/generate",
    });
    expect(body.message).toContain("/api/integraciones/previred/generate");
  });

  it("no genera ni entrega ninguna planilla", async () => {
    const res = await POST();
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(res.headers.get("Content-Disposition")).toBeNull();
  });
});
