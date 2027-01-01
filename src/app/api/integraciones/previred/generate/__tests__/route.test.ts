import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  modulo: vi.fn(),
  generar: vi.fn(),
  registrar: vi.fn(),
  avisar: vi.fn(),
  indicador: vi.fn(),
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
  indicadoresEconomicosAdminService: { getDelPeriodo: () => m.indicador() },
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
  m.indicador.mockResolvedValue({ uf: 39000, fechaDato: "2026-10-31", desactualizado: false });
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

  it("con filas incompletas lo dice en el nombre y, si se pide JSON, por trabajador", async () => {
    const incompletos = [{ nombre: "Ana", rut: "1-9", motivos: ["falta la RIMA"] }];
    m.generar.mockResolvedValue({ csv: "a;b", totalCotizacionesPrevisionales: 1000, cantidadTrabajadores: 1, advertencias: ["x"], incompletos });
    expect((await llamar()).headers.get("Content-Disposition")).toContain("previred_105_202610_INCOMPLETO.txt");
    const res = await POST(
      new NextRequest("http://x/api/integraciones/previred/generate", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: JSON.stringify({ periodo: "2026-10" }),
      }),
    );
    expect(await res.json()).toEqual({ csv: "a;b", nombreArchivo: "previred_105_202610_INCOMPLETO.txt", total: 1000, advertencias: ["x"], incompletos });
  });

  it("si no se puede registrar la obligación en Finanzas: entrega el archivo Y avisa", async () => {
    m.registrar.mockRejectedValueOnce(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.avisar).toHaveBeenCalledTimes(1);
    expect(m.avisar.mock.calls[0][0]).toMatchObject({ origen: "previred", gravedad: "aviso" });
  });

  it("UF anticipada del día exacto del cierre: cuenta como al día y genera el archivo", async () => {
    // El lector devuelve el documento de esa fecha (anticipado o no): fechaDato = fecha pedida.
    m.indicador.mockResolvedValueOnce({ uf: 39_050, fechaDato: "2026-10-31", desactualizado: false, fuente: "mindicador.cl (anticipado)" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("a;b");
    expect(m.generar).toHaveBeenCalledTimes(1);
    expect(m.generar.mock.calls[0][3]).toBe(39_050);
    expect(m.avisar).not.toHaveBeenCalled();
  });

  it("con una UF desactualizada NO genera el archivo: 409, código estable, mensaje claro y aviso", async () => {
    m.indicador.mockResolvedValueOnce({ uf: 38_800, fechaDato: "2026-10-20", desactualizado: true });
    const res = await llamar();
    expect(res.status).toBe(409);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({
      codigo: "UF_NO_ACTUALIZADA",
      fechaDato: "2026-10-20",
      error: "No se generó el archivo: la UF del cierre no está cargada. Falta actualizar la UF antes de generar Previred; no basta con reintentar.",
    });
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(res.headers.get("X-Uf-Desactualizada-Desde")).toBeNull();
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.registrar).not.toHaveBeenCalled();
    expect(m.avisar).toHaveBeenCalledTimes(1);
    expect(m.avisar.mock.calls[0][0]).toMatchObject({ origen: "previred", gravedad: "critica" });
  });

  it("UF de UN DÍA ANTES del cierre (dentro de la tolerancia de las pantallas de nómina): NO genera, 409", async () => {
    m.indicador.mockResolvedValueOnce({ uf: 39_040, fechaDato: "2026-10-30", desactualizado: false });
    const res = await llamar(); // período 2026-10 → se exige la UF del 2026-10-31
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ codigo: "UF_NO_ACTUALIZADA", fechaDato: "2026-10-30" });
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.avisar.mock.calls[0][0]).toMatchObject({ origen: "previred", gravedad: "critica" });
  });

  it("UF de la fecha exacta (oficial) genera; también un dato de un mes futuro no se acepta por ser 'más nuevo'", async () => {
    const ok = await llamar();
    expect(ok.status).toBe(200);
    m.indicador.mockResolvedValueOnce({ uf: 39_100, fechaDato: "2026-11-01", desactualizado: false });
    expect((await llamar()).status).toBe(409);
  });

  it("sin ningún dato de UF (uf 0, fecha nula) tampoco genera", async () => {
    m.indicador.mockResolvedValueOnce({ uf: 0, fechaDato: null, desactualizado: true });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ codigo: "UF_NO_ACTUALIZADA", fechaDato: null });
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("un rol sin acceso a nómina no genera nada (403)", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("un período futuro (2099-12) da 400 claro, sin revisar la UF y SIN alerta", async () => {
    const res = await llamar({ periodo: "2099-12" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/posterior al mes actual/);
    expect(m.indicador).not.toHaveBeenCalled();
    expect(m.avisar).not.toHaveBeenCalled();
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("período con formato inválido: 400", async () => {
    const res = await llamar({ periodo: "10-2026" });
    expect(res.status).toBe(400);
    expect(m.avisar).not.toHaveBeenCalled();
    expect((await llamar({ periodo: "2026-13" })).status).toBe(400);
  });
});
