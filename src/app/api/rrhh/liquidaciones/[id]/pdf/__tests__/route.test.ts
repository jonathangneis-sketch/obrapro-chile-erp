import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  obtenerPdf: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: { obtenerPdf: m.obtenerPdf },
}));

import { GET } from "../route";

const llamar = (id = "liq1") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/liquidaciones/${id}/pdf`, {
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.obtenerPdf.mockResolvedValue({
    buffer: Buffer.from("%PDF-1.4 demo"),
    periodo: "2026-10",
    rut: "11111111-1",
  });
});

describe("GET /api/rrhh/liquidaciones/[id]/pdf", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no busca el PDF", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Tu rol no tiene permiso.");
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("sin sesión: 401", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "No autenticado." });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.obtenerPdf).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión y el origen se resuelve en el servidor", async () => {
    await llamar("liqX");
    expect(m.obtenerPdf).toHaveBeenCalledWith("liqX", "org1", "https://app.test");
  });

  it("una empresa que bajó de plan sigue descargando sus liquidaciones", async () => {
    const { verificarModuloDelPlan } = await import("@/lib/auth/moduloGuard");
    vi.mocked(verificarModuloDelPlan).mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(200);
  });

  it("camino feliz: devuelve el PDF con los headers correctos", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe(
      'inline; filename="Liquidacion_2026-10_11111111-1.pdf"',
    );
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("Cache-Control")).toContain("private");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const bytes = Buffer.from(await res.arrayBuffer()).toString();
    expect(bytes).toBe("%PDF-1.4 demo");
  });

  it("liquidación inexistente, de otra organización o sin archivo: 404", async () => {
    m.obtenerPdf.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/json");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.obtenerPdf.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
