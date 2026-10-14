import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, getActivePlan, checkRateLimit } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  getActivePlan: vi.fn(),
  checkRateLimit: vi.fn(),
}));

// `withAuth` llama a su `verifyRequestAuth` interno (no al exportado), así que
// se reemplaza por una versión que usa el doble.
vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth,
  withAuth:
    (handler: (req: Request, auth: unknown) => Response | Promise<Response>) =>
    async (r: Request) => {
      const a = await verifyRequestAuth(r);
      if (a.error !== null) return a.error;
      return handler(r, a);
    },
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { increment: (n: number) => n } }));

import { setRepositorioUsoParaTests, claveMes } from "@/lib/ai/asistentes/cuota";
import { GET } from "./route";

const req = () => new Request("http://x/api/asistentes/cuota", { headers: { Authorization: "Bearer t" } });

beforeEach(() => {
  verifyRequestAuth.mockResolvedValue({
    uid: "u1", organizationId: "org1", role: "owner", rolAplicacion: "admin", payload: {}, error: null,
  });
  checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 0 });
  setRepositorioUsoParaTests({
    consumir: vi.fn(),
    devolver: vi.fn(),
    leer: vi.fn(async (_o: string, mes: string) => ({ mes, consultas: 7, porAsistente: { lookahead: 7 } })),
  });
});
afterEach(() => {
  vi.clearAllMocks();
  setRepositorioUsoParaTests(null);
});

describe("GET /api/asistentes/cuota", () => {
  it("sin sesión responde 401", async () => {
    verifyRequestAuth.mockResolvedValue({
      uid: null, payload: null, error: NextResponse.json({ error: "no" }, { status: 401 }),
    });
    expect((await GET(req())).status).toBe(401);
  });

  it("plan sin IA: incluyeIA false y no lee el contador", async () => {
    getActivePlan.mockResolvedValue("free");
    const res = await GET(req());
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.incluyeIA).toBe(false);
    expect(json.usado).toBe(0);
  });

  it("plan con IA: devuelve uso y límite del mes", async () => {
    getActivePlan.mockResolvedValue("pro");
    const json = await (await GET(req())).json();
    expect(json.incluyeIA).toBe(true);
    expect(json.usado).toBe(7);
    expect(json.mes).toBe(claveMes());
    expect(getActivePlan).toHaveBeenCalledWith("org1");
  });

  it("sin claim de organización usa la organización personal", async () => {
    verifyRequestAuth.mockResolvedValue({
      uid: "u9", organizationId: undefined, role: undefined, rolAplicacion: undefined, payload: {}, error: null,
    });
    getActivePlan.mockResolvedValue("pro");
    await GET(req());
    expect(getActivePlan).toHaveBeenCalledWith("org_u9");
  });

  it("rate limit responde 429", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 5000 });
    expect((await GET(req())).status).toBe(429);
  });

  it("si falla la lectura responde 500 sin detalles", async () => {
    getActivePlan.mockResolvedValue("pro");
    setRepositorioUsoParaTests({
      consumir: vi.fn(), devolver: vi.fn(),
      leer: vi.fn(async () => { throw new Error("boom interno"); }),
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await GET(req());
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toMatch(/boom/);
    spy.mockRestore();
  });
});
