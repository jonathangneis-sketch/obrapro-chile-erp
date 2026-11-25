import { createHmac } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  estado: vi.fn(async () => ({ status: 2, amount: 100, commerceOrder: "c1" })),
  get: vi.fn(async () => ({ empty: true, docs: [] })),
  avisar: vi.fn<(falla: { origen: string; gravedad?: string; detalle: string[] }) => Promise<{ alertaNueva: boolean; correoEnviado: boolean }>>(),
  batchSet: vi.fn(),
  batchUpdate: vi.fn(),
  commit: vi.fn(),
}));

vi.mock("@/lib/services/flowService", () => ({
  flowConfigured: () => true,
  getFlowPaymentStatus: m.estado,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: () => ({ limit: () => ({ get: m.get }) }),
      doc: (id: string) => ({ id }),
    }),
    batch: () => ({ set: m.batchSet, update: m.batchUpdate, commit: m.commit }),
  }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true }),
  rateLimitHeaders: () => ({}),
}));
vi.mock("@/lib/security/apiAuth", () => ({ getClientIP: () => "1.1.1.1" }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.avisar }));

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
  m.avisar.mockResolvedValue({ alertaNueva: true, correoEnviado: false });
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

describe("POST /api/billing/webhook — fallos al procesar un pago legítimo", () => {
  it("si Flow no responde, devuelve 500 (Flow reintenta) y avisa", async () => {
    m.estado.mockRejectedValueOnce(new Error("timeout de Flow"));
    const res = await POST(form(firmado({ token: "tok12345678" })));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
    const falla = m.avisar.mock.calls[0][0];
    expect(falla.origen).toBe("billing-webhook");
    expect(falla.gravedad).toBe("critica");
    // El aviso no lleva el token completo.
    expect(falla.detalle.join(" ")).not.toContain("tok12345678");
  });

  it("si falla la base al buscar la orden, devuelve 500 y avisa", async () => {
    m.get.mockRejectedValueOnce(new Error("firestore caído"));
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
  });

  it("firma válida sin orden asociada: 500 para que Flow reintente, y avisa", async () => {
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
  });

  it("firma inválida sigue respondiendo 200 y no avisa", async () => {
    const res = await POST(form("token=tok&s=deadbeef"));
    expect(res.status).toBe(200);
    expect(m.avisar).not.toHaveBeenCalled();
  });

  it("pago confirmado y orden encontrada: 200, activa la suscripción y no avisa", async () => {
    m.get.mockResolvedValueOnce({
      empty: false,
      docs: [{ ref: { id: "o" }, data: () => ({ estado: "pending", amount: 100, commerceOrder: "c1", orgId: "org1", plan: "pro" }) }],
    } as never);
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(200);
    expect(m.avisar).not.toHaveBeenCalled();
    expect(m.commit).toHaveBeenCalledTimes(1);
    const datos = m.batchSet.mock.calls[0][1] as { estado: string; venceEn: string; activadoEn: string };
    expect(datos.estado).toBe("active");
    // Vence en un mes calendario: nunca antes de 28 días ni después de 31.
    const dias = (Date.parse(datos.venceEn) - Date.parse(datos.activadoEn)) / 86_400_000;
    expect(dias).toBeGreaterThanOrEqual(28);
    expect(dias).toBeLessThanOrEqual(31);
  });

  it("orden ya pagada: 200 sin volver a activar (idempotente ante reintentos de Flow)", async () => {
    m.get.mockResolvedValueOnce({
      empty: false,
      docs: [{ ref: { id: "o" }, data: () => ({ estado: "paid", amount: 100, commerceOrder: "c1", orgId: "org1", plan: "pro" }) }],
    } as never);
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(200);
    expect(m.commit).not.toHaveBeenCalled();
  });

  it("si falla el commit del lote: 500 y avisa (el cliente pagó, el plan no quedó activo)", async () => {
    m.get.mockResolvedValueOnce({
      empty: false,
      docs: [{ ref: { id: "o" }, data: () => ({ estado: "pending", amount: 100, commerceOrder: "c1", orgId: "org1", plan: "pro" }) }],
    } as never);
    m.commit.mockRejectedValueOnce(new Error("sin cuota"));
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
  });
});
