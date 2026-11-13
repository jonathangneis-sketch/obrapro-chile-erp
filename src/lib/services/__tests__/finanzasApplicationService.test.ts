import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { repo, buildLibroCompras, buildLibroVentas } = vi.hoisted(() => ({
  repo: {
    crearFactura: vi.fn(),
    getFacturasRecibidas: vi.fn(),
    getFacturas: vi.fn(),
    actualizarFactura: vi.fn(),
    actualizarCuentaPorCobrar: vi.fn(),
    getNotasPorFactura: vi.fn(),
    getNotasDTE: vi.fn(),
    getNotaDTE: vi.fn(),
    crearNotaDTE: vi.fn(),
    anularNotaDTE: vi.fn(),
  },
  buildLibroCompras: vi.fn(() => ({ libro: "compras" })),
  buildLibroVentas: vi.fn(() => ({ libro: "ventas" })),
}));
vi.mock("@/lib/repositories/FinanzasRepository", () => ({
  // El servicio instancia el repositorio (gastos y EDP) y usa los estáticos para lo demás.
  FinanzasRepository: Object.assign(class {}, repo),
}));
vi.mock("@/lib/domain/finanzas/libroComprasVentas", () => ({ buildLibroCompras, buildLibroVentas }));

import { FinanzasApplicationService } from "../finanzasApplicationService";

const svc = new FinanzasApplicationService();
const factura = (over: Record<string, unknown> = {}) => ({
  numeroFactura: "F-100", monto: 119_000, tipo: "Recibida (Compra)", estado: "Pendiente",
  fechaEmision: "2026-10-01", fechaVencimiento: "2026-10-31", ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-12T15:00:00Z"));
  repo.crearFactura.mockImplementation(async (_o: string, d: Record<string, unknown>) => ({ id: "nueva", ...d }));
  repo.getFacturasRecibidas.mockResolvedValue([]);
  repo.getFacturas.mockResolvedValue([]);
  repo.getNotasPorFactura.mockResolvedValue([]);
  repo.getNotasDTE.mockResolvedValue([]);
  repo.crearNotaDTE.mockImplementation(async (_o: string, d: Record<string, unknown>) => ({ id: "n1", ...d }));
});
afterEach(() => vi.useRealTimers());

describe("crearFacturaValidada", () => {
  it("exige número de factura", async () => {
    await expect(svc.crearFacturaValidada(factura({ numeroFactura: "  " }) as never, "org")).rejects.toThrow(/número de factura/);
    expect(repo.crearFactura).not.toHaveBeenCalled();
  });

  it.each([0, -5, Number.NaN])("rechaza monto %s", async (monto) => {
    await expect(svc.crearFacturaValidada(factura({ monto }) as never, "org")).rejects.toThrow(/mayor a 0/);
  });

  it("rechaza vencimiento anterior a la emisión", async () => {
    await expect(
      svc.crearFacturaValidada(factura({ fechaEmision: "2026-10-31", fechaVencimiento: "2026-10-01" }) as never, "org"),
    ).rejects.toThrow(/no puede ser anterior/);
  });

  it("una factura creada como Pagada sin fecha de pago recibe la de hoy", async () => {
    const r = await svc.crearFacturaValidada(factura({ estado: "Pagada" }) as never, "org");
    expect(r.fechaPago).toBe("2026-11-12");
  });

  it("la factura real anula las CxP provisorias pendientes de la misma OC (no las pagadas ni otras OC)", async () => {
    repo.getFacturasRecibidas.mockResolvedValue([
      { id: "p1", ocId: "OC1", origen: "recepcion_oc", estado: "Pendiente" },
      { id: "p2", ocId: "OC1", origen: "recepcion_oc", estado: "Pagada" },
      { id: "p3", ocId: "OC2", origen: "recepcion_oc", estado: "Pendiente" },
      { id: "p4", ocId: "OC1", origen: "manual", estado: "Pendiente" },
      { id: "nueva", ocId: "OC1", origen: "recepcion_oc", estado: "Pendiente" },
    ]);
    await svc.crearFacturaValidada(factura({ ocId: "OC1" }) as never, "org");
    expect(repo.actualizarFactura.mock.calls).toEqual([["p1", { estado: "Anulada" }]]);
  });

  it("una factura emitida o proveniente de la recepción no dispara el reemplazo", async () => {
    await svc.crearFacturaValidada(factura({ ocId: "OC1", tipo: "Emitida (Venta)" }) as never, "org");
    await svc.crearFacturaValidada(factura({ ocId: "OC1", origen: "recepcion_oc" }) as never, "org");
    expect(repo.getFacturasRecibidas).not.toHaveBeenCalled();
  });
});

describe("estado de las facturas", () => {
  it("una factura Anulada es terminal", async () => {
    await expect(svc.actualizarEstadoFactura({ id: "f", numeroFactura: "F-1", estado: "Anulada" }, "Pagada")).rejects.toThrow(/terminal/);
    expect(repo.actualizarFactura).not.toHaveBeenCalled();
  });

  it("no hace nada si el estado no cambia", async () => {
    await svc.actualizarEstadoFactura({ id: "f", numeroFactura: "F-1", estado: "Pendiente" }, "Pendiente");
    expect(repo.actualizarFactura).not.toHaveBeenCalled();
  });

  it("al pagar estampa la fecha de hoy, o la de la cartola si se informa", async () => {
    await svc.marcarFacturaPagada({ id: "f", numeroFactura: "F-1", estado: "Pendiente" });
    expect(repo.actualizarFactura).toHaveBeenLastCalledWith("f", { estado: "Pagada", fechaPago: "2026-11-12" });
    await svc.marcarFacturaPagada({ id: "f", numeroFactura: "F-1", estado: "Pendiente" }, "2026-11-05");
    expect(repo.actualizarFactura).toHaveBeenLastCalledWith("f", { estado: "Pagada", fechaPago: "2026-11-05" });
  });

  it("el lote informa lo aplicado y lo fallido sin cortar al primer error", async () => {
    const r = await svc.marcarFacturasPagadas([
      { id: "a", numeroFactura: "A", estado: "Pendiente" },
      { id: "b", numeroFactura: "B", estado: "Anulada" },
      { id: "c", numeroFactura: "C", estado: "Pendiente" },
    ]);
    expect(r.exitosas).toEqual(["a", "c"]);
    expect(r.fallidas).toHaveLength(1);
    expect(r.fallidas[0]).toMatchObject({ id: "b" });
    expect(r.fallidas[0].motivo).toMatch(/Anulada/);
  });
});

describe("cuentas por cobrar", () => {
  it("una CxC cobrada es inmutable", async () => {
    await expect(svc.marcarCuentaPorCobrarCobrada({ id: "c1", estadoCobranza: "cobrado" })).rejects.toThrow(/ya está cobrada/);
    await expect(svc.actualizarCuentaPorCobrar({ id: "c1", estadoCobranza: "cobrado" }, { nota: "x" })).rejects.toThrow(/ya está cobrada/);
    expect(repo.actualizarCuentaPorCobrar).not.toHaveBeenCalled();
  });

  it("marca como cobrada una pendiente", async () => {
    await svc.marcarCuentaPorCobrarCobrada({ id: "c1", estadoCobranza: "pendiente" } as never);
    expect(repo.actualizarCuentaPorCobrar).toHaveBeenCalledWith("c1", { estadoCobranza: "cobrado" });
  });
});

describe("notas de crédito y débito", () => {
  const nota = (over: Record<string, unknown> = {}) => ({
    tipo: "nota_credito", folio: "55", glosa: "Devolución parcial", montoTotal: 50_000,
    fechaEmision: "2026-11-05", facturaReferenciaId: "f1", facturaReferenciaFolio: "F-100", facturaReferenciaFecha: "2026-10-01", ...over,
  });
  const original = (over: Record<string, unknown> = {}) => ({ id: "f1", numeroFactura: "F-100", monto: 100_000, tipo: "Emitida (Venta)", estado: "Pendiente", ...over });

  beforeEach(() => repo.getFacturas.mockResolvedValue([original()]));

  it.each([
    ["folio", { folio: " " }, /folio \(obligatorio SII\)/],
    ["glosa", { glosa: "" }, /glosa es obligatoria/],
    ["monto", { montoTotal: 0 }, /mayor a 0/],
    ["referencia", { facturaReferenciaId: "" }, /referenciar una factura/],
    ["folio de la referencia", { facturaReferenciaFolio: "" }, /folio de la factura referenciada/],
    ["fecha de la referencia", { facturaReferenciaFecha: "" }, /fecha de la factura referenciada/],
  ])("exige %s", async (_n, over, mensaje) => {
    await expect(svc.crearNotaDTEValidada(nota(over) as never, "org")).rejects.toThrow(mensaje);
    expect(repo.crearNotaDTE).not.toHaveBeenCalled();
  });

  it("la nota no puede ser anterior a la factura", async () => {
    await expect(svc.crearNotaDTEValidada(nota({ fechaEmision: "2026-09-30" }) as never, "org")).rejects.toThrow(/anterior a la fecha de la factura/);
  });

  it("la factura referenciada debe existir y no estar anulada", async () => {
    repo.getFacturas.mockResolvedValue([]);
    await expect(svc.crearNotaDTEValidada(nota() as never, "org")).rejects.toThrow(/No se encontró la factura/);
    repo.getFacturas.mockResolvedValue([original({ estado: "Anulada" })]);
    await expect(svc.crearNotaDTEValidada(nota() as never, "org")).rejects.toThrow(/anulada/);
  });

  it("la nota de crédito no puede exceder el monto vigente (créditos previos restan, débitos suman, anuladas no cuentan)", async () => {
    repo.getNotasPorFactura.mockResolvedValue([
      { tipo: "nota_credito", montoTotal: 60_000, estado: "emitida" },
      { tipo: "nota_debito", montoTotal: 10_000, estado: "emitida" },
      { tipo: "nota_credito", montoTotal: 99_999, estado: "anulada" },
    ]); // vigente = 100.000 - 60.000 + 10.000 = 50.000
    await expect(svc.crearNotaDTEValidada(nota({ montoTotal: 50_001 }) as never, "org")).rejects.toThrow(/excede el monto vigente/);
    await expect(svc.crearNotaDTEValidada(nota({ montoTotal: 50_000 }) as never, "org")).resolves.toMatchObject({ id: "n1" });
  });

  it("una nota de débito no tiene tope", async () => {
    await expect(svc.crearNotaDTEValidada(nota({ tipo: "nota_debito", montoTotal: 9_999_999 }) as never, "org")).resolves.toBeDefined();
  });

  it("el libro se deduce de la factura referenciada", async () => {
    await svc.crearNotaDTEValidada(nota() as never, "org");
    expect(repo.crearNotaDTE).toHaveBeenLastCalledWith("org", expect.objectContaining({ ambito: "ventas" }));
    repo.getFacturas.mockResolvedValue([original({ tipo: "Recibida (Compra)" })]);
    await svc.crearNotaDTEValidada(nota() as never, "org");
    expect(repo.crearNotaDTE).toHaveBeenLastCalledWith("org", expect.objectContaining({ ambito: "compras" }));
  });

  it("anular es idempotente y falla si no existe", async () => {
    repo.getNotaDTE.mockResolvedValue(null);
    await expect(svc.anularNotaDTE("x")).rejects.toThrow(/no encontrada/);
    repo.getNotaDTE.mockResolvedValue({ estado: "anulada" });
    await svc.anularNotaDTE("x");
    expect(repo.anularNotaDTE).not.toHaveBeenCalled();
    repo.getNotaDTE.mockResolvedValue({ estado: "emitida" });
    await svc.anularNotaDTE("x");
    expect(repo.anularNotaDTE).toHaveBeenCalledWith("x");
  });

  it("monto vigente de una factura con sus notas", async () => {
    repo.getNotasPorFactura.mockResolvedValue([
      { tipo: "nota_credito", montoTotal: 30_000, estado: "emitida" },
      { tipo: "nota_credito", montoTotal: 5_000, estado: "emitida" },
      { tipo: "nota_debito", montoTotal: 8_000, estado: "emitida" },
      { tipo: "nota_credito", montoTotal: 77_000, estado: "anulada" },
    ]);
    expect(await svc.calcularMontoVigenteFactura("org", "f1", 100_000)).toEqual({ montoVigente: 73_000, notasCredito: 35_000, notasDebito: 8_000 });
  });
});

describe("libros de compras y ventas", () => {
  it("el libro de ventas solo recibe facturas emitidas", async () => {
    repo.getFacturas.mockResolvedValue([
      { id: "1", tipo: "Emitida (Venta)" }, { id: "2", tipo: "Recibida (Compra)" }, { id: "3", tipo: "emitida" },
    ]);
    await svc.generarLibroVentas("org", "2026-10", []);
    const emitidas = (buildLibroVentas.mock.calls[0] as unknown[])[2] as { id: string }[];
    expect(emitidas.map((f) => f.id)).toEqual(["1", "3"]);
  });

  it("el libro de compras recibe facturas recibidas y notas", async () => {
    repo.getFacturasRecibidas.mockResolvedValue([{ id: "r1" }]);
    repo.getNotasDTE.mockResolvedValue([{ id: "n1" }]);
    await svc.generarLibroCompras("org", "2026-10", []);
    expect(buildLibroCompras).toHaveBeenCalledWith("2026-10", [], [{ id: "r1" }], [{ id: "n1" }]);
  });
});
