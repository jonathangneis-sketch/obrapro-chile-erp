/**
 * Extracción de texto de /api/licitaciones/analizar-bases: debe leer el PDF con
 * `extraerPaginasPdf` (Uint8Array), no con un Buffer directo a pdf-parse, y
 * conservar su contrato de respuesta (422 si ilegible o escaneado).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, analizarBasesConIA, set, getActivePlan, consumirCuotaIA, devolverCuotaIA } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  analizarBasesConIA: vi.fn(),
  set: vi.fn(),
  getActivePlan: vi.fn(),
  consumirCuotaIA: vi.fn(),
  devolverCuotaIA: vi.fn(),
}));

// IA-03 (dic-2026): la ruta ahora exige plan con IA y descuenta cuota mensual.
vi.mock("@/lib/services/planService", () => ({ getActivePlan }));
vi.mock("@/lib/ai/asistentes/cuota", () => ({ consumirCuotaIA, devolverCuotaIA }));

vi.mock("@/lib/auth/apiAuth", () => ({ verifyRequestAuth, denyIfReadOnly: () => null }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true, resetInMs: 0 }),
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { BASES_IA: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({}) }), set }) }),
  }),
}));
vi.mock("@/lib/services/licitacionBasesAiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/licitacionBasesAiService")>()),
  analizarBasesConIA,
}));

import { crearPdfReal } from "@/lib/ai/asistentes/__tests__/pdfHelper";
import { POST } from "../route";

const LINEA = "ARTICULO 12. El plazo de ejecucion de las obras sera de 180 dias corridos desde la entrega de terreno.";

function pedido(pdf: Buffer, tipo = "application/pdf"): Request {
  const fd = new FormData();
  fd.set("licitacionId", "lic-1");
  fd.set("file", new File([new Uint8Array(pdf)], "bases.pdf", { type: tipo }));
  return new Request("http://localhost/api/licitaciones/analizar-bases", { method: "POST", body: fd });
}

beforeEach(() => {
  vi.clearAllMocks();
  verifyRequestAuth.mockResolvedValue({ uid: "u1", organizationId: "org1", role: "editor", error: null });
  getActivePlan.mockResolvedValue("pro");
  consumirCuotaIA.mockResolvedValue({ usado: 1, limite: 500, restante: 499 });
  devolverCuotaIA.mockResolvedValue(undefined);
  analizarBasesConIA.mockResolvedValue({ resumenIA: "ok", redFlags: [], habilitantes: [], criteriosEvaluacion: [] });
});

describe("POST /api/licitaciones/analizar-bases", () => {
  it("extrae el texto de un PDF real (todas las páginas) y lo entrega al análisis", async () => {
    const pdf = crearPdfReal([
      [LINEA, "Las multas por atraso seran del cinco por mil diario del monto del contrato adjudicado."],
      ["ARTICULO 13. La garantia de fiel cumplimiento sera de diez por ciento del monto total del contrato."],
    ]);
    const res = await POST(pedido(pdf));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.cached).toBe(false);
    const texto = analizarBasesConIA.mock.calls[0][0] as string;
    expect(texto).toContain("plazo de ejecucion de las obras");
    expect(texto).toContain("garantia de fiel cumplimiento");
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("PDF ilegible → 422 con el mensaje de siempre", async () => {
    const res = await POST(pedido(Buffer.from("%PDF-1.4 esto no es un pdf valido")));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/No se pudo leer el PDF/);
    expect(analizarBasesConIA).not.toHaveBeenCalled();
  });

  it("PDF escaneado (sin texto) → 422 sin llamar al modelo", async () => {
    const res = await POST(pedido(crearPdfReal([null, null])));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/no contiene texto extraíble/);
    expect(analizarBasesConIA).not.toHaveBeenCalled();
  });

  it("rechaza lo que no es PDF con 415", async () => {
    const res = await POST(pedido(Buffer.from("hola"), "text/plain"));
    expect(res.status).toBe(415);
  });
});

describe("POST /api/licitaciones/analizar-bases — plan y cuota de IA (IA-03)", () => {
  const pdfValido = () =>
    crearPdfReal([
      [LINEA, "Las multas por atraso seran del cinco por mil diario del monto del contrato adjudicado."],
      ["ARTICULO 13. La garantia de fiel cumplimiento sera de diez por ciento del monto total del contrato."],
    ]);

  it("descuenta una consulta de la organización antes de llamar al modelo", async () => {
    const res = await POST(pedido(pdfValido()));
    expect(res.status).toBe(200);
    expect(consumirCuotaIA).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org1", plan: "pro", uid: "u1" }),
    );
    expect(devolverCuotaIA).not.toHaveBeenCalled();
  });

  it("cuota agotada → 429 con mensaje en español y no llama al modelo", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    consumirCuotaIA.mockRejectedValueOnce(
      new ErrorAsistente("cuota_agotada", "Tu organización agotó las 500 consultas de IA de este mes."),
    );
    const res = await POST(pedido(pdfValido()));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/agotó/);
    expect(analizarBasesConIA).not.toHaveBeenCalled();
  });

  it("plan sin IA → 402 y no llama al modelo", async () => {
    const { ErrorAsistente } = await import("@/lib/ai/asistentes/tipos");
    consumirCuotaIA.mockRejectedValueOnce(new ErrorAsistente("plan_sin_ia", "Plan sin IA."));
    const res = await POST(pedido(pdfValido()));
    expect(res.status).toBe(402);
    expect(analizarBasesConIA).not.toHaveBeenCalled();
  });

  it("si el modelo falla, la cuota se devuelve", async () => {
    analizarBasesConIA.mockRejectedValueOnce(new Error("Gemini caído"));
    const res = await POST(pedido(pdfValido()));
    expect(res.status).toBe(500);
    expect(devolverCuotaIA).toHaveBeenCalledTimes(1);
  });
});
