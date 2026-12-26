import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  emitirLote: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({}), adminDb: () => ({}) }));
vi.mock("@/lib/services/liquidacionLoteService", () => ({
  liquidacionLoteService: { emitirLote: m.emitirLote },
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite, getClientIp: () => "10.0.0.1" }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.ejemplo.test" }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/liquidaciones/emitir-lote", {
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
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.emitirLote.mockResolvedValue({ periodo: "2026-10", pendientesAlEmpezar: 2, resultados: [], siguiente: null });
});

describe("POST /api/rrhh/liquidaciones/emitir-lote (seguridad y validación)", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar({ periodo: "2026-10" });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: 403 y no emite nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ periodo: "2026-10" });
    expect(res.status).toBe(403);
    expect(m.emitirLote).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400 y no emite nada", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.emitirLote).not.toHaveBeenCalled();
  });

  it.each([
    ["sin periodo", {}],
    ["periodo no textual", { periodo: 202610 }],
    ["mes 00", { periodo: "2026-00" }],
    ["mes 13", { periodo: "2026-13" }],
    ["sin guion", { periodo: "202610" }],
    ["con día", { periodo: "2026-10-01" }],
    ["con relleno", { periodo: " 2026-10" }],
  ])("periodo inválido (%s): 400 y no emite nada", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.emitirLote).not.toHaveBeenCalled();
  });

  it("camino feliz: usa la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar({
      periodo: "2026-10",
      organizationId: "orgAjena",
      actorUid: "otro",
      actorRol: "SUPER_ADMIN",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, periodo: "2026-10", pendientesAlEmpezar: 2 });
    const arg = m.emitirLote.mock.calls[0][0];
    expect(arg).toEqual({
      organizationId: "org1",
      periodo: "2026-10",
      actorUid: "u1",
      actorRol: "RRHH",
      appOrigin: "https://app.ejemplo.test",
      ipCliente: "10.0.0.1",
      reintentar: false,
      desde: undefined,
    });
  });

  it("solo reintentar === true activa el reintento; desde no textual se ignora", async () => {
    await llamar({ periodo: "2026-10", reintentar: "true", desde: 5 });
    expect(m.emitirLote.mock.calls[0][0]).toMatchObject({ reintentar: false, desde: undefined });
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.emitirLote.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ periodo: "2026-10" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
