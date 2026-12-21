import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  crear: vi.fn(),
  orgConstruida: vi.fn(),
  modulo: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/finance/financeRepository", () => ({
  FinanceRepository: class {
    constructor(org: string) {
      m.orgConstruida(org);
    }
    createInvoice = m.crear;
  },
}));

import { POST } from "../route";

const llamar = (cuerpo: unknown) =>
  POST(
    new NextRequest("http://localhost/api/finance/invoices", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
  );

const valido = { montoNeto: 100000, tasaIva: 0.19, retencion: 0.1 };

beforeEach(() => {
  vi.clearAllMocks();
  m.modulo.mockResolvedValue({ ok: true });
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "CONTADOR" },
  });
  m.crear.mockResolvedValue({ id: "f1", montoNeto: 100000, estado: "PENDING" });
});

describe("POST /api/finance/invoices", () => {
  it("solo SUPER_ADMIN, ADMIN y CONTADOR pueden facturar", async () => {
    await llamar(valido);
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "CONTADOR"]);
  });

  it("sin sesión o sin rol: no escribe nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await llamar(valido);
    expect(res.status).toBe(401);
    expect(m.crear).not.toHaveBeenCalled();
    expect(m.orgConstruida).not.toHaveBeenCalled();
  });

  it("el tenant sale del token, no del cuerpo", async () => {
    await llamar({ ...valido, organizationId: "orgAjena" });
    expect(m.orgConstruida).toHaveBeenCalledWith("org1");
  });

  it("crea la factura en estado PENDING y responde 201", async () => {
    const res = await llamar(valido);
    expect(res.status).toBe(201);
    expect(m.crear).toHaveBeenCalledWith({ ...valido, estado: "PENDING" });
    expect((await res.json()).success).toBe(true);
  });

  it.each([
    ["monto cero", { ...valido, montoNeto: 0 }],
    ["monto negativo", { ...valido, montoNeto: -5 }],
    ["IVA mayor a 1", { ...valido, tasaIva: 1.5 }],
    ["retención negativa", { ...valido, retencion: -0.1 }],
    ["monto como texto", { ...valido, montoNeto: "100" }],
    ["cuerpo vacío", {}],
  ])("rechaza datos inválidos (%s) con 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("falla del repositorio: 500 sin filtrar el detalle", async () => {
    m.crear.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar(valido);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("plan sin módulo Finanzas: 402 y no crea la factura", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Finanzas y Tesorería no está incluido en el plan." });
    const res = await llamar(valido);
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "finanzas");
    expect(m.crear).not.toHaveBeenCalled();
  });
});

describe("POST /api/finance/invoices — cuerpo que no es JSON", () => {
  it("responde 400 (no 500) y no escribe nada", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/finance/invoices", {
        method: "POST",
        headers: { Authorization: "Bearer t" },
        body: "no-es-json",
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("se esperaba JSON");
    expect(m.crear).not.toHaveBeenCalled();
  });
});
