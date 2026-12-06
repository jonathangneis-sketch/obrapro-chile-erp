import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const h = vi.hoisted(() => ({
  verifyRequestAuth: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: h.verifyRequestAuth,
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: h.checkRateLimit,
  getClientIp: () => "10.0.0.5",
  RATE_LIMIT_CONFIGS: { UPLOAD: { maxRequests: 10, windowMs: 60_000 } },
}));

import { POST } from "../route";

const crearReqConArchivo = (archivo?: File | string) => {
  const fd = new FormData();
  if (archivo !== undefined) fd.append("file", archivo);
  return new Request("http://localhost/api/academia/upload", {
    method: "POST",
    headers: { authorization: "Bearer tok" },
    body: fd,
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  h.verifyRequestAuth.mockResolvedValue({
    uid: "u1",
    organizationId: "org_A",
    role: "editor",
    rolAplicacion: "JEFE_TERRENO",
    payload: {},
    error: null,
  });
  h.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetInMs: 0 });
});

describe("POST /api/academia/upload", () => {
  it("sin sesión responde 401 y no consume rate limit", async () => {
    h.verifyRequestAuth.mockResolvedValue({
      uid: null,
      payload: null,
      error: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    });
    const res = await POST(
      crearReqConArchivo(new File(["hola"], "doc.pdf", { type: "application/pdf" })),
    );
    expect(res.status).toBe(401);
    expect(h.checkRateLimit).not.toHaveBeenCalled();
  });

  it("rol lector (solo lectura) responde 403 y no consume rate limit", async () => {
    h.verifyRequestAuth.mockResolvedValue({
      uid: "u_lector",
      organizationId: "org_A",
      role: "lector",
      rolAplicacion: "LECTOR",
      payload: {},
      error: null,
    });
    const res = await POST(
      crearReqConArchivo(new File(["hola"], "doc.pdf", { type: "application/pdf" })),
    );
    expect(res.status).toBe(403);
    expect(h.checkRateLimit).not.toHaveBeenCalled();
  });

  it("rate limit excedido responde 429 con Retry-After", async () => {
    h.checkRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 25_000,
    });
    const res = await POST(
      crearReqConArchivo(new File(["hola"], "doc.pdf", { type: "application/pdf" })),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("25");
  });

  it("cuerpo no multipart/form-data (ej. JSON) responde 400 (no 500)", async () => {
    const req = new Request("http://localhost/api/academia/upload", {
      method: "POST",
      headers: {
        authorization: "Bearer tok",
        "content-type": "application/json",
      },
      body: JSON.stringify({ file: "x" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("FormData sin archivo o con campo de texto responde 400", async () => {
    expect((await POST(crearReqConArchivo())).status).toBe(400);
    expect((await POST(crearReqConArchivo("no-es-archivo"))).status).toBe(400);
  });

  it("tipo MIME no permitido responde 415", async () => {
    const html = new File(["<script>alert(1)</script>"], "x.html", {
      type: "text/html",
    });
    const res = await POST(crearReqConArchivo(html));
    expect(res.status).toBe(415);
  });

  it("archivo mayor a 20 MB responde 413", async () => {
    const grande = new File(
      [new Uint8Array(20 * 1024 * 1024 + 1)],
      "grande.pdf",
      { type: "application/pdf" },
    );
    const res = await POST(crearReqConArchivo(grande));
    expect(res.status).toBe(413);
  });

  it("camino feliz: PDF válido devuelve 200 y aplica rate limit ligado al uid del token", async () => {
    const pdf = new File(["%PDF-1.4 contenido"], "plano 01.pdf", {
      type: "application/pdf",
    });
    const res = await POST(crearReqConArchivo(pdf));
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      fileName: string;
      size: number;
      type: string;
      url: string;
    };
    expect(json.success).toBe(true);
    expect(json.fileName).toBe("plano 01.pdf");
    expect(json.type).toBe("application/pdf");
    expect(json.size).toBe(pdf.size);
    expect(json.url).toContain("plano%2001.pdf");
    expect(h.checkRateLimit).toHaveBeenCalledWith(
      "upload:u1:10.0.0.5",
      expect.any(Object),
    );
  });
});
