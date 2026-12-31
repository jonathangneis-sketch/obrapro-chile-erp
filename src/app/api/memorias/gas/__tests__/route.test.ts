import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getPlanWithLimits: vi.fn(),
  conEmpresa: vi.fn(),
  generate: vi.fn(),
  toBuffer: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: h.verifyIdToken }),
  adminDb: () => h.db!.db,
}));

vi.mock("@/lib/services/planService", () => ({
  getPlanWithLimits: h.getPlanWithLimits,
}));

vi.mock("@/lib/services/pdf/generators/GasMemoGenerator", () => ({
  GasMemoGenerator: class {
    conEmpresa(empresa: unknown) {
      h.conEmpresa(empresa);
      return this;
    }
    generate(payload: unknown) {
      h.generate(payload);
      return { toBuffer: h.toBuffer };
    }
  },
}));

import { POST } from "../route";

const payloadValido = {
  projectName: "Edificio ../Norte <Test>",
  clientName: "Inmobiliaria Sur",
  date: "2026-12-06",
  bomData: [],
};

const postReq = (body: unknown, auth: string | null = "Bearer tok") => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (auth !== null) headers.Authorization = auth;
  return new NextRequest("http://localhost/api/memorias/gas", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  h.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org_A" });
  h.getPlanWithLimits.mockResolvedValue({
    plan: "pro",
    limits: { pdfExport: true },
  });
  h.toBuffer.mockResolvedValue(Buffer.from("%PDF-1.4 gas"));
  h.db = crearDbMemoria({
    "organizaciones/org_A": {
      razonSocial: "Constructora A SpA",
      rut: "76.111.111-1",
    },
    "organizaciones/org_B": {
      razonSocial: "Constructora Secreta B SpA",
      rut: "76.999.999-9",
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/memorias/gas", () => {
  it("sin cabecera Authorization Bearer o con token inválido responde 401", async () => {
    expect((await POST(postReq({ payload: payloadValido }, null))).status).toBe(401);
    h.verifyIdToken.mockRejectedValueOnce(new Error("token expirado"));
    expect((await POST(postReq({ payload: payloadValido }))).status).toBe(401);
    expect(h.getPlanWithLimits).not.toHaveBeenCalled();
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("plan sin pdfExport responde 403 con upgrade:true", async () => {
    h.getPlanWithLimits.mockResolvedValue({
      plan: "free",
      limits: { pdfExport: false },
    });
    const res = await POST(postReq({ payload: payloadValido }));
    expect(res.status).toBe(403);
    expect((await res.json()).upgrade).toBe(true);
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("cuerpo no JSON, JSON null o payload incompleto responde 400", async () => {
    expect((await POST(postReq("{roto"))).status).toBe(400);
    expect((await POST(postReq("null"))).status).toBe(400);
    expect((await POST(postReq({ payload: { projectName: "Solo nombre" } }))).status).toBe(400);
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("camino feliz y aislamiento multi-tenant: genera PDF con membrete de la org del token y nombre saneado", async () => {
    const res = await POST(
      postReq({ organizationId: "org_B", payload: payloadValido }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="memoria_gas_[A-Za-z0-9._-]+\.pdf"$/,
    );
    expect(res.headers.get("Content-Disposition")).not.toContain("..");

    expect(h.getPlanWithLimits).toHaveBeenCalledWith("org_A");
    expect(h.conEmpresa).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: "Constructora A SpA" }),
    );
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Buffer.from(bytes).toString()).toBe("%PDF-1.4 gas");
  });

  it("error interno en generador responde 500 sin exponer detalles crudos", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.toBuffer.mockRejectedValueOnce(new Error("fallo-interno-secreto"));
    const res = await POST(postReq({ payload: payloadValido }));
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("fallo-interno-secreto");
  });
});

describe("POST /api/memorias/gas — topes", () => {
  it("rechaza una cubicación desmesurada", async () => {
    h.verifyIdToken.mockResolvedValue({ uid: "u-largo", organizationId: "org_A" });
    const res = await POST(postReq({ payload: { ...payloadValido, bomData: Array(1001).fill({}) } }));
    expect(res.status).toBe(400);
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("corta a la misma persona después de 10 en un minuto", async () => {
    h.verifyIdToken.mockResolvedValue({ uid: "u-insistente", organizationId: "org_A" });
    const estados: number[] = [];
    for (let i = 0; i < 11; i++) estados.push((await POST(postReq({ payload: payloadValido }))).status);
    expect(estados.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(estados[10]).toBe(429);
  });
});
