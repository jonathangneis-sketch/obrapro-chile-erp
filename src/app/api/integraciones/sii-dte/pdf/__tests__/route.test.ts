import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DteNoDisponibleError, ProveedorDTEError } from "@/lib/services/sii/proveedores/errores";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  obtenerPdf: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.limite,
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));
vi.mock("@/lib/services/sii/dteProvider", () => ({ obtenerPdfDTEReal: m.obtenerPdf }));

import { GET } from "../route";

const PDF_BASE64 = Buffer.from("%PDF-1.4 contenido").toString("base64");

const llamar = (query: string) =>
  GET(
    new NextRequest(`http://localhost/api/integraciones/sii-dte/pdf${query}`, {
      headers: { Authorization: "Bearer t" },
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "CONTADOR" },
  });
  m.limite.mockResolvedValue({ allowed: true, remaining: 99, resetIn: 1000, limit: 100 });
  m.obtenerPdf.mockResolvedValue({ base64: PDF_BASE64 });
});

describe("GET /api/integraciones/sii-dte/pdf", () => {
  it("exige rol de finanzas", async () => {
    await llamar("?documento=factura&id=f1");
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"]);
  });

  it("sin permiso: responde con el estado de la sesión y no pide el PDF", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(403);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429 con clave por organización", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 5000, limit: 100 });
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("dte-pdf:org1");
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it.each([
    ["sin parámetros", ""],
    ["documento desconocido", "?documento=boleta&id=x"],
    ["sin id", "?documento=factura"],
    ["id vacío", "?documento=factura&id="],
    ["id demasiado largo", `?documento=nota&id=${"x".repeat(129)}`],
  ])("parámetros inválidos (%s): 400", async (_n, query) => {
    const res = await llamar(query);
    expect(res.status).toBe(400);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("entrega el PDF con cabeceras privadas y sin caché", async () => {
    const res = await llamar("?documento=nota&id=n1");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Content-Disposition")).toBe('inline; filename="dte-nota-n1.pdf"');
    expect(Buffer.from(await res.arrayBuffer()).toString("latin1")).toBe("%PDF-1.4 contenido");
  });

  it("la organización sale de la sesión, nunca de la URL", async () => {
    await llamar("?documento=factura&id=f1&organizationId=orgAjena");
    expect(m.obtenerPdf).toHaveBeenCalledWith({ organizationId: "org1", documento: "factura", id: "f1" });
  });

  it("el nombre del archivo recorta el id a 20 caracteres", async () => {
    const res = await llamar(`?documento=factura&id=${"a".repeat(40)}`);
    expect(res.headers.get("Content-Disposition")).toBe(`inline; filename="dte-factura-${"a".repeat(20)}.pdf"`);
  });

  it("si el proveedor no entrega un PDF real: 502 y no sirve los bytes", async () => {
    m.obtenerPdf.mockResolvedValue({ base64: Buffer.from("<html>no soy pdf</html>").toString("base64") });
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(502);
    expect(res.headers.get("Content-Type")).not.toBe("application/pdf");
    expect(JSON.stringify(await res.json())).not.toContain("no soy pdf");
  });

  it("sin proveedor configurado: 409", async () => {
    m.obtenerPdf.mockRejectedValue(new DteNoDisponibleError());
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(409);
  });

  it("error del proveedor: mapea el estado y entrega el mensaje saneado", async () => {
    m.obtenerPdf.mockRejectedValue(new ProveedorDTEError("TIEMPO_AGOTADO", "El proveedor no respondió."));
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(504);
    expect((await res.json()).error).toBe("El proveedor no respondió.");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.obtenerPdf.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar("?documento=factura&id=f1");
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
