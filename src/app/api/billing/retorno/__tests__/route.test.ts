import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** COB-07: la vuelta desde Flow acepta GET y POST, consulta el estado real y no depende de la cookie. */
const m = vi.hoisted(() => ({
  procesar: vi.fn<(token: string) => Promise<{ resultado: string }>>(),
  configurado: vi.fn(() => true),
  rl: vi.fn(async () => ({ allowed: true })),
}));

vi.mock("@/lib/services/flowService", () => ({ flowConfigured: m.configurado }));
vi.mock("@/lib/services/billingProcesador", () => ({ procesarPagoFlow: m.procesar }));
vi.mock("@/lib/security/rateLimit", () => ({ checkRateLimitAsync: m.rl }));
vi.mock("@/lib/security/apiAuth", () => ({ getClientIP: () => "1.1.1.1" }));

import { GET, POST } from "../route";

const post = (body: string, tipo = "application/x-www-form-urlencoded") =>
  POST(new NextRequest("http://localhost/api/billing/retorno", { method: "POST", headers: { "content-type": tipo }, body }));
const get = (qs = "") => GET(new NextRequest(`http://localhost/api/billing/retorno${qs}`));

async function destino(res: Response): Promise<string> {
  expect(res.status).toBe(200); // página que se redirige sola (la cookie SameSite=strict viaja)
  expect(res.headers.get("content-type")).toContain("text/html");
  const html = await res.text();
  expect(html).toContain('http-equiv="refresh"');
  return /url=(\/dashboard\/billing\?status=\w+)"/.exec(html)![1];
}

beforeEach(() => {
  vi.clearAllMocks();
  m.configurado.mockReturnValue(true);
  m.rl.mockResolvedValue({ allowed: true });
  m.procesar.mockResolvedValue({ resultado: "activada" });
});

describe("/api/billing/retorno", () => {
  it("POST form con token pagado → status=ok", async () => {
    expect(await destino(await post("token=abc"))).toBe("/dashboard/billing?status=ok");
    expect(m.procesar).toHaveBeenCalledWith("abc");
  });

  it("GET con token en la URL también funciona", async () => {
    expect(await destino(await get("?token=abc"))).toBe("/dashboard/billing?status=ok");
    expect(m.procesar).toHaveBeenCalledWith("abc");
  });

  it("POST JSON con token", async () => {
    expect(await destino(await post(JSON.stringify({ token: "abc" }), "application/json"))).toBe(
      "/dashboard/billing?status=ok",
    );
  });

  it.each([
    ["ya_pagada", "ok"],
    ["rechazada", "error"],
    ["anulada", "error"],
    ["pendiente", "pendiente"],
    ["revision_manual", "pendiente"],
    ["sin_orden", "pendiente"],
    ["token_desconocido", "pendiente"],
  ])("resultado %s → status=%s", async (resultado, status) => {
    m.procesar.mockResolvedValue({ resultado });
    expect(await destino(await post("token=abc"))).toBe(`/dashboard/billing?status=${status}`);
  });

  it("si Flow o la base fallan: pendiente (el webhook sigue siendo el camino principal), nunca 500", async () => {
    m.procesar.mockRejectedValue(new Error("Flow caído"));
    expect(await destino(await post("token=abc"))).toBe("/dashboard/billing?status=pendiente");
  });

  it("sin token, sin Flow configurado o con límite excedido: pendiente y no consulta a Flow", async () => {
    expect(await destino(await post("nada=1"))).toBe("/dashboard/billing?status=pendiente");
    m.configurado.mockReturnValue(false);
    expect(await destino(await post("token=abc"))).toBe("/dashboard/billing?status=pendiente");
    m.configurado.mockReturnValue(true);
    m.rl.mockResolvedValue({ allowed: false });
    expect(await destino(await post("token=abc"))).toBe("/dashboard/billing?status=pendiente");
    expect(m.procesar).not.toHaveBeenCalled();
  });

  it("la respuesta no se guarda en caché y no filtra el token", async () => {
    const res = await post("token=secreto-muy-largo");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.text()).not.toContain("secreto-muy-largo");
  });
});
