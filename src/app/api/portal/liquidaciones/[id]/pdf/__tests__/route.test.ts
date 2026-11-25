import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  get: vi.fn(),
  obtenerPdf: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal: m.sesion }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getLiquidacion: m.get },
}));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: { obtenerPdf: m.obtenerPdf },
}));

import { GET } from "../route";

const llamar = (id = "liq1") =>
  GET(
    new NextRequest(`http://localhost/api/portal/liquidaciones/${id}/pdf`, {
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "p1", organizationId: "org1", trabajadorId: "11111111-1" },
  });
  m.get.mockResolvedValue({ trabajadorId: "11111111-1", estado: "emitida" });
  m.obtenerPdf.mockResolvedValue({
    buffer: Buffer.from("%PDF-1.4 demo"),
    periodo: "2026-10",
    rut: "11111111-1",
  });
});

describe("GET /api/portal/liquidaciones/[id]/pdf", () => {
  it("sin sesión de portal: responde con el estado de la sesión y no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Sesión inválida.");
    expect(m.get).not.toHaveBeenCalled();
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("consulta la liquidación con la organización de la sesión", async () => {
    await llamar("liqX");
    expect(m.get).toHaveBeenCalledWith("liqX", "org1");
    expect(m.obtenerPdf).toHaveBeenCalledWith("liqX", "org1", "https://app.test");
  });

  it("camino feliz: sirve el PDF con headers correctos", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe(
      'inline; filename="Liquidacion_2026-10_11111111-1.pdf"',
    );
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("Cache-Control")).toContain("private");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("%PDF-1.4 demo");
  });

  it("liquidación inexistente o de otra organización: 404 sin pedir el PDF", async () => {
    m.get.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("la liquidación de otro trabajador responde el mismo 404 (sin oráculo)", async () => {
    const inexistente = await (async () => {
      m.get.mockResolvedValue(null);
      const r = await llamar();
      return { status: r.status, cuerpo: await r.json() };
    })();
    m.get.mockResolvedValue({ trabajadorId: "22222222-2", estado: "emitida" });
    const res = await llamar();
    expect(res.status).toBe(inexistente.status);
    expect(await res.json()).toEqual(inexistente.cuerpo);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("un borrador no se sirve al trabajador: 404", async () => {
    m.get.mockResolvedValue({ trabajadorId: "11111111-1", estado: "borrador" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("emitida sin archivo en Storage: 404", async () => {
    m.obtenerPdf.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla del servicio de PDF: 500 genérico", async () => {
    m.obtenerPdf.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
