/**
 * Extracción de texto de /api/licitaciones/analizar-bases: debe leer el PDF con
 * `extraerPaginasPdf` (Uint8Array), no con un Buffer directo a pdf-parse, y
 * conservar su contrato de respuesta (422 si ilegible o escaneado).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyRequestAuth, analizarBasesConIA, set } = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  analizarBasesConIA: vi.fn(),
  set: vi.fn(),
}));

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
  verifyRequestAuth.mockResolvedValue({ uid: "u1", role: "editor", error: null });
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
