import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionStaff, verificarModuloDelPlan, checkRateLimit, emitirLote } = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  verificarModuloDelPlan: vi.fn(),
  checkRateLimit: vi.fn(),
  emitirLote: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff, ROLES_NOMINA: ["admin"] }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit, getClientIp: () => "1.1.1.1" }));
vi.mock("@/lib/services/liquidacionLoteService", () => ({
  liquidacionLoteService: { emitirLote },
}));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/liquidaciones/emitir-lote", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionStaff.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "o1", rolAplicacion: "admin" } });
  verificarModuloDelPlan.mockResolvedValue({ ok: true });
  checkRateLimit.mockResolvedValue({ allowed: true });
  emitirLote.mockResolvedValue({ periodo: "2026-10", pendientesAlEmpezar: 0, resultados: [], siguiente: null });
});

describe("POST /api/rrhh/liquidaciones/emitir-lote", () => {
  it("rechaza periodos mal formados", async () => {
    expect((await post({ periodo: "2026-13" })).status).toBe(400);
    expect(emitirLote).not.toHaveBeenCalled();
  });

  it("usa la organización de la sesión", async () => {
    const r = await post({ periodo: "2026-10", reintentar: true, desde: "abc" });
    expect(r.status).toBe(200);
    expect(emitirLote).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "o1", periodo: "2026-10", reintentar: true, desde: "abc" }),
    );
  });

  it("respeta sesión y plan", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 401, error: "x" });
    expect((await post({ periodo: "2026-10" })).status).toBe(401);
    verificarSesionStaff.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "o1" } });
    verificarModuloDelPlan.mockResolvedValue({ ok: false, status: 402, error: "plan" });
    expect((await post({ periodo: "2026-10" })).status).toBe(402);
  });

  it("devuelve 429 al superar el límite", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    expect((await post({ periodo: "2026-10" })).status).toBe(429);
  });
});
