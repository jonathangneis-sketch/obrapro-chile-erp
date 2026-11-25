import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DteNoDisponibleError, ProveedorDTEError } from "@/lib/services/sii/proveedores/errores";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  consultar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.limite,
  rateLimitHeaders: () => ({ "X-RateLimit-Limit": "100" }),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));
vi.mock("@/lib/services/sii/dteProvider", () => ({ consultarEstadoDTE: m.consultar }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/integraciones/sii-dte/estado", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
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
  m.consultar.mockResolvedValue({ estado: "aceptado" });
});

describe("POST /api/integraciones/sii-dte/estado", () => {
  it("exige rol de finanzas, que incluye al gerente de proyecto", async () => {
    await llamar({ documento: "factura", id: "f1" });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"]);
    expect(roles).not.toContain("RRHH");
  });

  it("sin permiso: responde con el estado de la sesión y no consulta", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await llamar({ documento: "factura", id: "f1" });
    expect(res.status).toBe(401);
    expect(m.consultar).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429 con clave por organización", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 12_000, limit: 100 });
    const res = await llamar({ documento: "factura", id: "f1" });
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("dte-estado:org1");
    expect(m.consultar).not.toHaveBeenCalled();
  });

  it.each([
    ["documento desconocido", { documento: "boleta", id: "x" }],
    ["sin id", { documento: "factura" }],
    ["id vacío", { documento: "nota", id: "" }],
    ["id demasiado largo", { documento: "nota", id: "x".repeat(129) }],
    ["cuerpo nulo", null],
  ])("entrada inválida (%s): 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.consultar).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.consultar).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión, nunca del cuerpo", async () => {
    const res = await llamar({ documento: "nota", id: "n1", organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.consultar).toHaveBeenCalledWith({ organizationId: "org1", documento: "nota", id: "n1" });
    expect(res.headers.get("X-RateLimit-Limit")).toBe("100");
    expect(await res.json()).toEqual({ estado: "aceptado" });
  });

  it("sin proveedor configurado: 409", async () => {
    m.consultar.mockRejectedValue(new DteNoDisponibleError());
    const res = await llamar({ documento: "factura", id: "f1" });
    expect(res.status).toBe(409);
    expect((await res.json()).codigo).toBe("SIN_PROVEEDOR");
  });

  it("documento de otra organización o inexistente en el proveedor: 404 con mensaje saneado", async () => {
    m.consultar.mockRejectedValue(new ProveedorDTEError("NO_ENCONTRADO", "Documento no encontrado."));
    const res = await llamar({ documento: "factura", id: "f1" });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Documento no encontrado.");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.consultar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ documento: "factura", id: "f1" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
