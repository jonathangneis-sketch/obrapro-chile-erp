import { describe, it, expect, vi, beforeEach } from "vitest";

const fs = vi.hoisted(() => {
  const respuestas: Record<string, { docs: { id: string; data: () => Record<string, unknown> }[]; empty: boolean }> = {};
  const tx = {
    get: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
  };
  return {
    respuestas,
    tx,
    batchSet: vi.fn(),
    batchCommit: vi.fn(),
    getVigente: vi.fn(),
  };
});

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/") }),
  doc: (ref: unknown, ...segs: string[]) => ({
    _path: segs.length ? segs.join("/") : `${(ref as { _path?: string })._path ?? "db"}/auto-id`,
    id: segs.length ? segs[segs.length - 1] : "auto-id",
  }),
  query: (ref: { _path: string }) => ({ _path: ref._path }),
  orderBy: vi.fn(),
  limit: vi.fn(),
  where: vi.fn(),
  getDocs: async (q: { _path: string }) => fs.respuestas[q._path] ?? { docs: [], empty: true },
  writeBatch: () => ({ set: fs.batchSet, commit: fs.batchCommit }),
  serverTimestamp: () => "TS",
  increment: (n: number) => ({ incrementa: n }),
  runTransaction: async (_db: unknown, fn: (t: typeof fs.tx) => Promise<void>) => fn(fs.tx),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/lib/services/configuracionEconomicaService", () => ({
  configuracionEconomicaService: { getVigente: fs.getVigente },
}));

import { generarBorradorEDP, guardarBorradorEDP, aprobarEDP } from "../edpService";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia";

const filas = (items: Record<string, unknown>[]) => ({
  empty: items.length === 0,
  docs: items.map((d, i) => ({ id: String(d.id ?? `d${i}`), data: () => d })),
});

const partida = (over: Record<string, unknown> = {}) => ({
  id: "pa1",
  codigo: "1.1",
  descripcion: "Excavación",
  unidad: "m3",
  cantidad: 100,
  precioUnitario: 1000,
  cantidadEjecutada: 40,
  cantidadFacturada: 0,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(fs.respuestas)) delete fs.respuestas[k];
  fs.getVigente.mockResolvedValue(null);
  fs.batchCommit.mockResolvedValue(undefined);
});

const P = "proyectos/p1";

describe("generarBorradorEDP", () => {
  it("cobra el avance del período a costo directo cuando no hay configuración económica", async () => {
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([partida()]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 5, "u1", null);
    expect(b.numeroEdp).toBe(1);
    expect(b.lineas!).toHaveLength(1);
    expect(b.lineas![0]).toMatchObject({ cantidadEjecutadaPeriodo: 40, montoCobrarPeriodo: 40_000 });
    expect(b.montoNetoCobrado).toBe(40_000);
    expect(b.montoIvaCobrado).toBe(7_600);
    expect(b.montoTotalCobrado).toBe(47_600);
    expect(b.montoRetencionGarantia).toBe(2_000);
    expect(b.montoLiquidoAPagar).toBe(45_600);
    expect(b.valorizacion).toBeUndefined();
    expect(b.flujoEstado).toBe("borrador");
    expect(b.porcentajeAvanceAcumulado).toBe(40);
  });

  it("solo cobra lo ejecutado y no facturado (el delta del período)", async () => {
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([
      partida({ cantidadEjecutada: 70, cantidadFacturada: 40 }),
      partida({ id: "pa2", cantidadEjecutada: 10, cantidadFacturada: 10 }), // ya cobrada: sin línea
    ]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1", null);
    expect(b.lineas!.map((l) => l.partidaId)).toEqual(["pa1"]);
    expect(b.lineas![0]).toMatchObject({
      cantidadEjecutadaAnterior: 40,
      cantidadEjecutadaPeriodo: 30,
      cantidadAcumulada: 70,
    });
    expect(b.montoTotalBruto).toBe(30_000);
  });

  it("redondea cada línea para que la suma cuadre con la factura", async () => {
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([
      partida({ cantidad: 3, precioUnitario: 333.333, cantidadEjecutada: 1 }),
      partida({ id: "pa2", cantidad: 3, precioUnitario: 333.333, cantidadEjecutada: 1 }),
    ]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1", null);
    const suma = b.lineas!.reduce((s, l) => s + l.montoCobrarPeriodo, 0);
    expect(b.montoTotalBruto).toBe(suma);
    expect(Number.isInteger(b.montoTotalBruto)).toBe(true);
  });

  it("numera el siguiente EDP y respalda con los partes cerrados desde el corte anterior", async () => {
    fs.respuestas[`${P}/estados_de_pago`] = filas([
      { numeroEdp: 3, flujoEstado: "aprobado_mandante", fechaCorte: "2026-09-30", lineas: [] },
    ]);
    fs.respuestas[`${P}/partes_diarios`] = filas([
      { id: "2026-09-29", fecha: "2026-09-29", numero: 1, estado: "cerrado" }, // antes del corte previo
      { id: "2026-10-02", fecha: "2026-10-02", numero: 2, estado: "cerrado" },
      { id: "2026-10-05", fecha: "2026-10-05", numero: 3, estado: "cerrado" },
      { id: "2026-11-02", fecha: "2026-11-02", numero: 4, estado: "cerrado" }, // después del corte
      { id: "2026-10-07", fecha: "2026-10-07", numero: 5, estado: "borrador" },
    ]);
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([partida()]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1", null);
    expect(b.numeroEdp).toBe(4);
    expect(b.nombreCorto).toBe("EDP N° 4");
    expect(b.respaldoPartesDiarios).toMatchObject({
      desde: "2026-10-01",
      hasta: "2026-10-31",
      cantidad: 2,
      referencias: [
        { fecha: "2026-10-02", numero: 2 },
        { fecha: "2026-10-05", numero: 3 },
      ],
    });
  });

  it("no genera otro borrador si el último EDP sigue sin aprobarse (evita cobrar dos veces)", async () => {
    for (const flujoEstado of ["borrador", "enviado"]) {
      fs.respuestas[`${P}/estados_de_pago`] = filas([
        { numeroEdp: 2, flujoEstado, lineas: [{ partidaId: "pa1" }] },
      ]);
      await expect(generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1", null)).rejects.toThrow(
        /todavía no está aprobado/,
      );
    }
  });

  it("un último EDP manual pendiente sin líneas no bloquea", async () => {
    fs.respuestas[`${P}/estados_de_pago`] = filas([{ numeroEdp: 2, flujoEstado: "borrador", lineas: [] }]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1", null);
    expect(b.numeroEdp).toBe(3);
  });

  it("con configuración económica cobra a PRECIO (más que el costo directo) y deja la trazabilidad", async () => {
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([partida({ cantidadEjecutada: 100 })]);
    const b = await generarBorradorEDP(
      "org",
      "p1",
      "2026-10-31",
      0,
      "u1",
      CONFIGURACION_ECONOMICA_DEFAULT,
    );
    expect(b.valorizacion).toBeDefined();
    expect(b.montoTotalBruto).toBe(100_000);
    expect(b.montoNetoCobrado).toBe(b.valorizacion!.neto);
    expect(b.montoNetoCobrado).toBeGreaterThan(100_000);
    expect(b.montoTotalCobrado).toBe(b.montoNetoCobrado + b.montoIvaCobrado);
  });

  it("si no se le entrega configuración, busca la vigente de la obra", async () => {
    fs.getVigente.mockResolvedValue(CONFIGURACION_ECONOMICA_DEFAULT);
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([partida()]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1");
    expect(fs.getVigente).toHaveBeenCalledWith("p1");
    expect(b.valorizacion).toBeDefined();
  });

  it("si no se puede leer la configuración, el borrador queda a costo directo", async () => {
    fs.getVigente.mockRejectedValue(new Error("sin permiso"));
    fs.respuestas[`${P}/presupuesto_partidas`] = filas([partida()]);
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 0, "u1");
    expect(b.valorizacion).toBeUndefined();
    expect(b.montoNetoCobrado).toBe(40_000);
  });

  it("sin presupuesto no divide por cero", async () => {
    const b = await generarBorradorEDP("org", "p1", "2026-10-31", 5, "u1", null);
    expect(b.porcentajeAvanceAcumulado).toBe(0);
    expect(b.montoLiquidoAPagar).toBe(0);
  });
});

describe("guardarBorradorEDP", () => {
  it("persiste el borrador en la subcolección del proyecto y devuelve el id", async () => {
    const id = await guardarBorradorEDP({ projectId: "p1", numeroEdp: 1 } as never);
    expect(id).toBe("auto-id");
    expect(fs.batchSet).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/estados_de_pago/auto-id" }),
      expect.objectContaining({ numeroEdp: 1, _ts: "TS" }),
    );
    expect(fs.batchCommit).toHaveBeenCalled();
  });
});

describe("aprobarEDP", () => {
  const edp = (over: Record<string, unknown> = {}) => ({
    exists: () => true,
    data: () => ({
      flujoEstado: "enviado",
      lineas: [
        { partidaId: "pa1", cantidadEjecutadaPeriodo: 40 },
        { partidaId: "pa2", cantidadEjecutadaPeriodo: 5 },
      ],
      ...over,
    }),
  });

  it("falla si el EDP no existe", async () => {
    fs.tx.get.mockResolvedValue({ exists: () => false });
    await expect(aprobarEDP("p1", "e1", "u1")).rejects.toThrow(/EDP no encontrado/);
  });

  it("solo aprueba EDPs en borrador o enviados", async () => {
    fs.tx.get.mockResolvedValue(edp({ flujoEstado: "aprobado_mandante" }));
    await expect(aprobarEDP("p1", "e1", "u1")).rejects.toThrow(/Solo se pueden aprobar/);
    expect(fs.tx.update).not.toHaveBeenCalled();
  });

  it("aprueba y sella las cantidades facturadas de cada partida cobrada", async () => {
    fs.tx.get.mockResolvedValue(edp());
    await aprobarEDP("p1", "e1", "u1");
    expect(fs.tx.update).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/estados_de_pago/e1" }),
      expect.objectContaining({ flujoEstado: "aprobado_mandante", aprobadoPor: "u1" }),
    );
    expect(fs.tx.update).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/presupuesto_partidas/pa1" }),
      expect.objectContaining({ cantidadFacturada: { incrementa: 40 } }),
    );
    expect(fs.tx.update).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/presupuesto_partidas/pa2" }),
      expect.objectContaining({ cantidadFacturada: { incrementa: 5 } }),
    );
  });

  it("crea la cuenta por cobrar en la misma transacción, con id determinista", async () => {
    fs.tx.get.mockResolvedValue(edp());
    await aprobarEDP("p1", "e1", "u1", { monto: 1000 });
    expect(fs.tx.set).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "cuentas_por_cobrar/edp_p1_e1" }),
      expect.objectContaining({ monto: 1000 }),
    );
  });

  it("sin cuenta por cobrar no escribe ninguna", async () => {
    fs.tx.get.mockResolvedValue(edp());
    await aprobarEDP("p1", "e1", "u1");
    expect(fs.tx.set).not.toHaveBeenCalled();
  });

  it("bloquea la aprobación si el subcontratista no tiene el F30-1 al día", async () => {
    fs.tx.get
      .mockResolvedValueOnce(edp({ subcontratoId: "s1" }))
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ tieneF30_1AlDia: false }) });
    await expect(aprobarEDP("p1", "e1", "u1")).rejects.toThrow(/F30-1/);
    expect(fs.tx.update).not.toHaveBeenCalled();
  });

  it("con el F30-1 al día aprueba normalmente", async () => {
    fs.tx.get
      .mockResolvedValueOnce(edp({ subcontratoId: "s1" }))
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ tieneF30_1AlDia: true }) });
    await aprobarEDP("p1", "e1", "u1");
    expect(fs.tx.update).toHaveBeenCalled();
  });

  it("un EDP manual sin líneas se aprueba sin tocar partidas", async () => {
    fs.tx.get.mockResolvedValue(edp({ lineas: undefined }));
    await aprobarEDP("p1", "e1", "u1");
    expect(fs.tx.update).toHaveBeenCalledTimes(1);
  });
});
