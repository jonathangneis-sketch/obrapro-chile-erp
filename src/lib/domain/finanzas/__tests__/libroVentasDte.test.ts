import { describe, it, expect } from "vitest";
import { buildLibroVentas } from "../libroComprasVentas";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";

const factura = (over: Partial<FacturaFinanzas> = {}): FacturaFinanzas => ({
  id: "f1",
  organizationId: "org",
  numeroFactura: "4521",
  entidad: "HOSTY SPA",
  tipo: "Emitida (Venta)",
  monto: 119000,
  fechaEmision: "2026-10-05",
  fechaVencimiento: "2026-11-05",
  estado: "Pendiente",
  ...over,
});

describe("Libro de Ventas con facturas emitidas por el proveedor DTE", () => {
  it("factura afecta (33): neto e IVA derivados del total", () => {
    const l = buildLibroVentas("2026-10", [], [factura({ tipoDTE: 33, estadoDTE: "pendiente", folioDTE: 4521 })], []);
    expect(l.totalNeto).toBe(100000);
    expect(l.totalIva).toBe(19000);
    expect(l.totalExento).toBe(0);
  });

  it("factura exenta (34): todo va a exento, sin neto ni IVA estimados", () => {
    const l = buildLibroVentas("2026-10", [], [factura({ tipoDTE: 34, monto: 50000, estadoDTE: "aceptado", folioDTE: 9 })], []);
    expect(l.totalExento).toBe(50000);
    expect(l.totalNeto).toBe(0);
    expect(l.totalIva).toBe(0);
  });

  it("DTE emitiendo, con error o rechazado por el SII no entra al libro", () => {
    for (const estadoDTE of ["emitiendo", "error", "rechazado"] as const) {
      const l = buildLibroVentas("2026-10", [], [factura({ estadoDTE })], []);
      expect(l.cantidadDocumentos).toBe(0);
    }
  });

  it("usa el RUT del receptor del DTE cuando existe", () => {
    const l = buildLibroVentas(
      "2026-10",
      [],
      [factura({ receptorDTE: { rut: "76430498-5", razonSocial: "HOSTY SPA", giro: "x", direccion: "y", comuna: "z" } })],
      [],
    );
    expect(l.lineas[0].rutContraparte).toBe("76430498-5");
  });
});

describe("Libro de Ventas: un EDP facturado y su factura no se cuentan dos veces", () => {
  const edp = (over: Record<string, unknown> = {}) =>
    ({
      id: "edp1",
      numeroEdp: 3,
      fechaEmision: "2026-10-10",
      facturado: true,
      montoNetoCobrado: 100000,
      montoIvaCobrado: 19000,
      montoTotalCobrado: 119000,
      ...over,
    }) as unknown as import("@/types/finanzas").EstadoDePago;

  it("EDP facturado con su factura (origen edp): el IVA es 19.000, no 38.000", () => {
    const l = buildLibroVentas(
      "2026-10",
      [edp()],
      [factura({ id: "dte_edp_p_edp1", origen: "edp", edpId: "edp1", fechaEmision: "2026-10-10" })],
      [],
    );
    expect(l.cantidadDocumentos).toBe(1);
    expect(l.totalIva).toBe(19000);
    expect(l.totalNeto).toBe(100000);
  });

  it("si la factura del EDP cae en otro mes, el EDP no cuenta en el suyo", () => {
    const l = buildLibroVentas(
      "2026-10",
      [edp()],
      [factura({ origen: "edp", edpId: "edp1", fechaEmision: "2026-11-02" })],
      [],
    );
    expect(l.cantidadDocumentos).toBe(0);
  });

  it("si el DTE de esa factura fue rechazado, la venta no cuenta (ni por el EDP)", () => {
    const l = buildLibroVentas(
      "2026-10",
      [edp()],
      [factura({ origen: "edp", edpId: "edp1", fechaEmision: "2026-10-10", estadoDTE: "rechazado" })],
      [],
    );
    expect(l.cantidadDocumentos).toBe(0);
    expect(l.totalIva).toBe(0);
  });

  it("un EDP facturado sin factura vinculada (histórico) sigue contando", () => {
    const l = buildLibroVentas("2026-10", [edp()], [], []);
    expect(l.cantidadDocumentos).toBe(1);
    expect(l.totalIva).toBe(19000);
  });

  it("una factura de otro EDP o manual no descuenta este EDP", () => {
    const l = buildLibroVentas(
      "2026-10",
      [edp()],
      [factura({ id: "f9", origen: "edp", edpId: "otro", fechaEmision: "2026-10-12" }), factura({ id: "f8", origen: "manual" })],
      [],
    );
    expect(l.cantidadDocumentos).toBe(3);
  });
});
