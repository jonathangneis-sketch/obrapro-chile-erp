/** GET /api/portal/liquidaciones: sesión, solo datos propios, fechas ISO y sin rutas de Storage. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { listLiquidacionesPorTrabajador: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/liquidaciones?trabajadorId=otro", { headers: { Authorization: "Bearer t" } }));

const liq = (extra: Record<string, unknown> = {}) => ({
  id: "trab1_2026-09",
  periodo: "2026-09",
  estado: "emitida",
  alcanceLiquido: 800000,
  totalHaberes: 1000000,
  totalDescuentos: 200000,
  totalImponible: 900000,
  totalNoImponible: 100000,
  sueldoBase: 900000,
  descuentoAFP: { porcentaje: 11.44, monto: 100000, institucion: "Habitat" },
  descuentoSalud: { porcentaje: 7, monto: 70000 },
  descuentoSeguroCesantia: 6000,
  pdfStoragePath: "organizaciones/orgA/liquidaciones/trab1_2026-09.pdf",
  contenidoHash: "abc",
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.listLiquidacionesPorTrabajador.mockResolvedValue([liq()]);
});

describe("GET /api/portal/liquidaciones", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(repo.listLiquidacionesPorTrabajador).not.toHaveBeenCalled();
  });

  it("toma empresa y trabajador de la sesión, nunca de la URL, y no guarda en caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.listLiquidacionesPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
  });

  it("excluye los borradores", async () => {
    repo.listLiquidacionesPorTrabajador.mockResolvedValue([liq({ id: "b", estado: "borrador" }), liq()]);
    const { liquidaciones } = await (await get()).json();
    expect(liquidaciones.map((l: { id: string }) => l.id)).toEqual(["trab1_2026-09"]);
  });

  it("entrega las fechas como texto ISO aunque en Firestore sean Timestamp o falten", async () => {
    const instante = "2026-10-01T15:00:00.000Z";
    repo.listLiquidacionesPorTrabajador.mockResolvedValue([
      liq({ emitidaEn: { _seconds: Date.parse(instante) / 1000, _nanoseconds: 0 }, firmadaEn: undefined }),
      liq({ id: "x", emitidaEn: instante, firmadaEn: "2026-10-02T12:00:00.000Z" }),
      liq({ id: "y", emitidaEn: "no es fecha", firmadaEn: { toDate: () => new Date("2026-10-03T12:00:00.000Z") } }),
    ]);
    const { liquidaciones } = await (await get()).json();
    expect(liquidaciones[0]).toMatchObject({ emitidaEn: instante, firmadaEn: null });
    expect(liquidaciones[1]).toMatchObject({ emitidaEn: instante, firmadaEn: "2026-10-02T12:00:00.000Z" });
    expect(liquidaciones[2]).toMatchObject({ emitidaEn: null, firmadaEn: "2026-10-03T12:00:00.000Z" });
  });

  it("informa si hay PDF pero no entrega la ruta de Storage", async () => {
    const cuerpo = await (await get()).json();
    expect(cuerpo.liquidaciones[0].tienePdf).toBe(true);
    expect(JSON.stringify(cuerpo)).not.toContain("organizaciones/orgA");
  });

  it("completa con ceros y sin institución lo que una liquidación antigua no trae", async () => {
    repo.listLiquidacionesPorTrabajador.mockResolvedValue([{ id: "v", periodo: "2024-01", estado: "emitida", alcanceLiquido: 500000 }]);
    const { liquidaciones } = await (await get()).json();
    expect(liquidaciones[0]).toMatchObject({
      sueldoBase: 0,
      descuentoAFP: { monto: 0, institucion: null },
      descuentoSalud: { monto: 0, institucion: null },
      tienePdf: false,
      emitidaEn: null,
    });
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.listLiquidacionesPorTrabajador.mockRejectedValue(new Error("boom"));
    const r = await get();
    expect(r.status).toBe(500);
    expect((await r.json()).error).toMatch(/liquidaciones/);
  });
});

it("entrega los bonos y descuentos guardados, solo con nombre y monto", async () => {
  repo.listLiquidacionesPorTrabajador.mockResolvedValue([
    liq({
      itemsHaberesImponibles: [{ id: "1", concepto: "Bono", tipo: "haber_imponible", monto: 50000 }],
      itemsDescuentosAdicionales: [{ id: "2", concepto: "Anticipo", tipo: "descuento", monto: 20000 }],
    }),
  ]);
  const { liquidaciones } = await (await get()).json();
  expect(liquidaciones[0].itemsHaberesImponibles).toEqual([{ concepto: "Bono", monto: 50000 }]);
  expect(liquidaciones[0].itemsDescuentosAdicionales).toEqual([{ concepto: "Anticipo", monto: 20000 }]);
});
