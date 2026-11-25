import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  generar: vi.fn(),
  registrar: vi.fn(),
  avisar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/services/PreviredService", () => ({ PreviredService: { generarArchivoCSV: m.generar } }));
vi.mock("@/lib/repositories/NominaAdminRepository", () => ({ nominaAdminRepository: {} }));
vi.mock("@/lib/repositories/FinanzasAdminRepository", () => ({
  financeAdminRepository: { registrarObligacionPrevisional: m.registrar },
}));
vi.mock("@/lib/services/indicadoresEconomicosAdminService", () => ({
  indicadoresEconomicosAdminService: { getDelPeriodo: async () => ({ uf: 39000 }) },
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.avisar }));
vi.mock("@/lib/api/respuestaError", () => ({
  respuestaErrorInterno: (_c: string, _e: unknown, msg: string) => Response.json({ error: msg }, { status: 500 }),
}));

import { POST } from "../route";

const llamar = (body: unknown = { periodo: "2026-10" }) =>
  POST(new NextRequest("http://x/api/integraciones/previred/generate", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org1", rolAplicacion: "RRHH" } });
  m.modulo.mockResolvedValue({ ok: true });
  m.generar.mockResolvedValue({ csv: "a;b", totalCotizacionesPrevisionales: 1000, cantidadTrabajadores: 3 });
  m.registrar.mockResolvedValue(undefined);
  m.avisar.mockResolvedValue({ alertaNueva: true, correoEnviado: false });
});

describe("POST /api/integraciones/previred/generate", () => {
  it("entrega el archivo y registra la obligación sin avisar nada", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("a;b");
    expect(m.registrar).toHaveBeenCalledTimes(1);
    expect(m.avisar).not.toHaveBeenCalled();
  });

  it("si no se puede registrar la obligación en Finanzas: entrega el archivo Y avisa", async () => {
    m.registrar.mockRejectedValueOnce(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.avisar).toHaveBeenCalledTimes(1);
    expect(m.avisar.mock.calls[0][0]).toMatchObject({ origen: "previred", gravedad: "aviso" });
  });

  it("un rol sin acceso a nómina no genera nada (403)", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("período con formato inválido: 400", async () => {
    expect((await llamar({ periodo: "10-2026" })).status).toBe(400);
  });
});
