import { createHmac } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Webhook de Flow. La lógica de activación vive en `billingProcesador` (con sus
 * propias pruebas); aquí se prueba lo que decide la RUTA: qué llamadas se
 * procesan, qué se descarta y qué código HTTP recibe Flow.
 */
const m = vi.hoisted(() => ({
  procesar: vi.fn<(token: string) => Promise<{ resultado: string }>>(),
  avisar: vi.fn<(falla: { origen: string; gravedad?: string; detalle: string[]; titulo: string; claveExtra?: string }) => Promise<{ alertaNueva: boolean; correoEnviado: boolean }>>(),
  rl: vi.fn(async () => ({ allowed: true })),
}));

vi.mock("@/lib/services/flowService", () => ({ flowConfigured: () => true }));
vi.mock("@/lib/services/billingProcesador", () => ({ procesarPagoFlow: m.procesar }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.rl,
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
  m.procesar.mockResolvedValue({ resultado: "activada" });
  m.rl.mockResolvedValue({ allowed: true });
  process.env.FLOW_SECRET_KEY = SECRETO;
});

describe("POST /api/billing/webhook — COB-01: el token es suficiente", () => {
  it("solo `token` (sin `s`), como documenta Flow: se procesa y responde 200 sin avisar", async () => {
    const res = await POST(form("token=tok"));
    expect(res.status).toBe(200);
    expect(m.procesar).toHaveBeenCalledWith("tok");
    expect(m.avisar).not.toHaveBeenCalled();
  });

  it("`token` + `s` válida: se procesa", async () => {
    const res = await POST(form(firmado({ token: "tok" })));
    expect(res.status).toBe(200);
    expect(m.procesar).toHaveBeenCalledWith("tok");
  });

  it("`s` inválida: se rechaza (200 sin detalle), NO se consulta a Flow y se avisa sin filtrar el token entero", async () => {
    const res = await POST(form("token=tok12345678&commerceOrder=c1&s=deadbeef"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("ok");
    expect(m.procesar).not.toHaveBeenCalled();
    expect(m.avisar).toHaveBeenCalledTimes(1);
    const falla = m.avisar.mock.calls[0][0];
    expect(falla.origen).toBe("billing-webhook");
    expect(falla.gravedad).toBe("aviso");
    expect(falla.claveExtra).toContain("c1");
    expect(falla.detalle.join(" ")).not.toContain("tok12345678");
  });

  it("body JSON con token (sin firma posible): se procesa igual, la autoridad es Flow", async () => {
    const res = await POST(
      new Request("http://x/api/billing/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "tok" }),
      }) as never,
    );
    expect(res.status).toBe(200);
    expect(m.procesar).toHaveBeenCalledWith("tok");
  });

  it("sin token: 200 y no se consulta nada", async () => {
    const res = await POST(form("commerceOrder=c1"));
    expect(res.status).toBe(200);
    expect(m.procesar).not.toHaveBeenCalled();
  });

  it("body ilegible: 200 sin consultar", async () => {
    const res = await POST(
      new Request("http://x/api/billing/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{no es json",
      }) as never,
    );
    expect(res.status).toBe(200);
    expect(m.procesar).not.toHaveBeenCalled();
  });

  it("límite por token excedido: 200 sin consultar a Flow", async () => {
    m.rl.mockResolvedValueOnce({ allowed: true }); // por IP
    m.rl.mockResolvedValueOnce({ allowed: false }); // por token
    const res = await POST(form("token=tok"));
    expect(res.status).toBe(200);
    expect(m.procesar).not.toHaveBeenCalled();
  });
});

describe("POST /api/billing/webhook — resultados del procesador", () => {
  it("token que Flow no reconoce: 200 (sin filtrar detalles), aviso de gravedad 'aviso'", async () => {
    m.procesar.mockResolvedValue({ resultado: "token_desconocido" });
    const res = await POST(form("token=inventado123"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("ok");
    expect(m.avisar).toHaveBeenCalledTimes(1);
    expect(m.avisar.mock.calls[0][0].gravedad).toBe("aviso");
    expect(m.avisar.mock.calls[0][0].detalle.join(" ")).not.toContain("inventado123");
  });

  it("pago sin orden asociada: 500 para que Flow reintente, y avisa", async () => {
    m.procesar.mockResolvedValue({ resultado: "sin_orden" });
    const res = await POST(form("token=tok"));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
  });

  it.each(["activada", "ya_pagada", "pendiente", "rechazada", "anulada", "revision_manual"])(
    "%s: 200 y sin aviso extra de la ruta",
    async (resultado) => {
      m.procesar.mockResolvedValue({ resultado });
      const res = await POST(form("token=tok"));
      expect(res.status).toBe(200);
      expect(m.avisar).not.toHaveBeenCalled();
    },
  );

  it("si Flow o la base fallan: 500 (Flow reintenta) y aviso crítico sin el token completo", async () => {
    m.procesar.mockRejectedValue(new Error("timeout de Flow"));
    const res = await POST(form("token=tok12345678"));
    expect(res.status).toBe(500);
    expect(m.avisar).toHaveBeenCalledTimes(1);
    const falla = m.avisar.mock.calls[0][0];
    expect(falla.gravedad).toBe("critica");
    expect(falla.detalle.join(" ")).not.toContain("tok12345678");
  });
});
