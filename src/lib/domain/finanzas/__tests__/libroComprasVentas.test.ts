import { describe, it, expect } from "vitest";
import { buildLibroCompras, buildLibroVentas, documentoDaCreditoIva, dteNoValido } from "../libroComprasVentas";
import { libroToCsv } from "../libroCsv";
import type { Gasto, EstadoDePago, NotaDTE } from "@/types/finanzas";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";

const gasto = (over: Partial<Gasto> = {}): Gasto => ({
  id: "g1",
  organizationId: "org",
  projectId: "p1",
  tipoDocumento: "factura_electronica",
  numeroDocumento: 500,
  rutProveedor: "76.000.000-0",
  razonSocial: "Ferretería SpA",
  fechaEmision: "2026-09-10",
  montoNeto: 10000,
  montoIva: 1900,
  montoTotal: 11900,
  categoria: "materiales",
  descripcion: "Materiales",
  estadoPago: "pendiente",
  creadoPor: "u",
  ...over,
});

const fact = (over: Partial<FacturaFinanzas> = {}): FacturaFinanzas => ({
  id: "f1",
  organizationId: "org",
  numeroFactura: "900",
  entidad: "Servicios Ltda",
  tipo: "Recibida (Compra)",
  monto: 11900,
  fechaEmision: "2026-09-12",
  fechaVencimiento: "2026-10-12",
  estado: "Pendiente",
  ...over,
});

const nota = (over: Partial<NotaDTE> = {}): NotaDTE => ({
  id: "n1",
  organizationId: "org",
  ambito: "compras",
  tipo: "nota_credito",
  motivo: "devolucion",
  folio: 10,
  fechaEmision: "2026-09-20",
  facturaReferenciaId: "f1",
  facturaReferenciaFolio: "900",
  facturaReferenciaFecha: "2026-09-12",
  montoNeto: 1000,
  montoIva: 190,
  montoTotal: 1190,
  rutEntidad: "76.000.000-0",
  razonSocial: "Servicios Ltda",
  glosa: "Devolución",
  estado: "emitida",
  creadoPor: "u",
  ...over,
});

describe("buildLibroCompras", () => {
  it("suma gastos y facturas reales del periodo", () => {
    const l = buildLibroCompras("2026-09", [gasto()], [fact()], []);
    expect(l.cantidadDocumentos).toBe(2);
    expect(l.totalGeneral).toBe(11900 + 11900);
    expect(l.totalNeto + l.totalIva).toBe(l.totalGeneral);
  });

  it("excluye otros periodos", () => {
    const l = buildLibroCompras("2026-08", [gasto()], [fact()], []);
    expect(l.cantidadDocumentos).toBe(0);
  });

  it("excluye CxP provisorias, nómina y facturas anuladas", () => {
    const l = buildLibroCompras(
      "2026-09",
      [],
      [
        fact({ id: "a", origen: "recepcion_oc", numeroFactura: "REC-OC-1-20260912" }),
        fact({ id: "b", origen: "nomina", numeroFactura: "LIQ-2026-09-abc" }),
        fact({ id: "c", numeroFactura: "PREV-2026-09-abc" }), // registro legado sin origen
        fact({ id: "d", estado: "Anulada" }),
        fact({ id: "e" }),
      ],
      [],
    );
    expect(l.lineas.map((x) => x.documentoId)).toEqual(["e"]);
  });

  it("la nota de crédito de compras resta; la de débito suma", () => {
    const base = buildLibroCompras("2026-09", [gasto()], [], []);
    const conNc = buildLibroCompras("2026-09", [gasto()], [], [nota()]);
    expect(conNc.totalIva).toBe(base.totalIva - 190);
    const conNd = buildLibroCompras("2026-09", [gasto()], [], [nota({ tipo: "nota_debito" })]);
    expect(conNd.totalIva).toBe(base.totalIva + 190);
  });

  it("ignora notas anuladas y notas del libro de ventas", () => {
    const l = buildLibroCompras(
      "2026-09",
      [gasto()],
      [],
      [nota({ estado: "anulada" }), nota({ id: "n2", ambito: "ventas" })],
    );
    expect(l.cantidadDocumentos).toBe(1);
  });

  it("ignora notas con DTE no válido (emitiendo, error o rechazado)", () => {
    const l = buildLibroCompras(
      "2026-09",
      [gasto()],
      [],
      [
        nota({ id: "n1", estadoDTE: "emitiendo" }),
        nota({ id: "n2", estadoDTE: "error" }),
        nota({ id: "n3", estadoDTE: "rechazado" }),
        nota({ id: "n4", estadoDTE: "aceptado" }),
      ],
    );
    // gasto + solo la nota aceptada
    expect(l.cantidadDocumentos).toBe(2);
    expect(l.totalIva).toBe(1900 - 190);
  });

  it("solo la factura electrónica aporta IVA crédito (boleta, voucher, exenta, otro no)", () => {
    const l = buildLibroCompras(
      "2026-09",
      [
        gasto({ id: "fe" }),
        gasto({ id: "b", tipoDocumento: "boleta" }),
        gasto({ id: "v", tipoDocumento: "voucher_transbank" }),
        gasto({ id: "o", tipoDocumento: "otro" }),
        gasto({ id: "x", tipoDocumento: "factura_exenta" }),
        gasto({ id: "h", tipoDocumento: "boleta_honorarios" }),
      ],
      [],
      [],
    );
    // Datos ya guardados con IVA en una boleta no generan crédito fiscal.
    expect(l.totalIva).toBe(1900);
    expect(l.lineas.find((x) => x.documentoId === "b")?.montoIva).toBe(0);
  });
});

describe("buildLibroVentas", () => {
  const edp = (over: Partial<EstadoDePago> = {}): EstadoDePago =>
    ({
      id: "e1",
      organizationId: "org",
      projectId: "p1",
      numeroEdp: 3,
      nombreCorto: "EDP 3",
      fechaCorte: "2026-09-30",
      fechaEmision: "2026-09-30",
      montoNetoCobrado: 100000,
      montoIvaCobrado: 19000,
      montoTotalCobrado: 119000,
      facturado: true,
      folioFacturaVenta: 77,
      ...over,
    }) as EstadoDePago;

  it("solo incluye EDP facturados", () => {
    const l = buildLibroVentas("2026-09", [edp(), edp({ id: "e2", facturado: false })], [], []);
    expect(l.cantidadDocumentos).toBe(1);
    expect(l.totalIva).toBe(19000);
    expect(l.lineas[0].folio).toBe(77);
  });

  it("la NC de ventas reduce el IVA débito y no mezcla notas de compras", () => {
    const l = buildLibroVentas(
      "2026-09",
      [edp()],
      [],
      [nota({ ambito: "ventas", montoIva: 1900, montoNeto: 10000, montoTotal: 11900 }), nota({ id: "n9", ambito: "compras" })],
    );
    expect(l.totalIva).toBe(19000 - 1900);
    expect(l.cantidadDocumentos).toBe(2);
  });

  it("una NC de ventas rechazada por el SII no rebaja el IVA débito", () => {
    const l = buildLibroVentas(
      "2026-09",
      [edp()],
      [],
      [nota({ ambito: "ventas", montoIva: 1900, montoNeto: 10000, montoTotal: 11900, estadoDTE: "rechazado" })],
    );
    expect(l.totalIva).toBe(19000);
    expect(l.cantidadDocumentos).toBe(1);
  });
});

describe("documentoDaCreditoIva / dteNoValido", () => {
  it("solo la factura electrónica da crédito IVA (lo usa también el formulario de gastos)", () => {
    expect(documentoDaCreditoIva("factura_electronica")).toBe(true);
    for (const t of ["boleta", "voucher_transbank", "otro", "factura_exenta", "boleta_honorarios"] as const) {
      expect(documentoDaCreditoIva(t)).toBe(false);
    }
  });

  it("un documento manual (sin estadoDTE) es válido; emitiendo/error/rechazado no", () => {
    expect(dteNoValido(undefined)).toBe(false);
    expect(dteNoValido("aceptado")).toBe(false);
    expect(dteNoValido("pendiente")).toBe(false);
    expect(dteNoValido("emitiendo")).toBe(true);
    expect(dteNoValido("error")).toBe(true);
    expect(dteNoValido("rechazado")).toBe(true);
  });
});

describe("libroToCsv", () => {
  it("usa ; y BOM, y exporta la NC con signo negativo", () => {
    const l = buildLibroCompras("2026-09", [gasto({ razonSocial: 'Ferr; "Sur"' })], [], [nota()]);
    const csv = libroToCsv(l);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Ferr; ""Sur"""');
    expect(csv).toContain(";-1190");
    expect(csv.split("\r\n").pop()).toContain("TOTAL");
  });
});
