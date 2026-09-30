import { describe, it, expect } from "vitest";
import { validarThreeWayMatch, validarThreeWayMatchBatch } from "../threeWayMatch";
import type { OrdenCompra, ItemOC } from "@/types/abastecimiento";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";

function item(over: Partial<ItemOC> = {}): ItemOC {
  return {
    id: "i1",
    descripcion: "Cemento",
    unidad: "saco",
    cantidad: 10,
    precioUnitario: 1000,
    descuento: 0,
    total: 10000,
    cantidadRecibidaAcumulada: 10,
    ...over,
  };
}

function oc(over: Partial<OrdenCompra> = {}): OrdenCompra {
  return {
    id: "oc1",
    organizationId: "org",
    proyectoId: "p1",
    proveedorId: "prov",
    proveedorNombre: "Proveedor SpA",
    numero: "OC-2026-0001",
    estado: "RECEPCIONADA",
    items: [item({ id: "i1" }), item({ id: "i2", descripcion: "Fierro" })],
    subtotal: 20000,
    iva: 3800,
    total: 23800,
    moneda: "CLP",
    condicionesPago: "30 días",
    fechaEntregaEsperada: null,
    observaciones: "",
    aprobadoPor: null,
    creadoPor: "u",
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    ...over,
  };
}

function factura(over: Partial<FacturaFinanzas> = {}): FacturaFinanzas {
  return {
    id: "f1",
    organizationId: "org",
    numeroFactura: "123",
    entidad: "Proveedor SpA",
    tipo: "Recibida (Compra)",
    monto: 23800,
    fechaEmision: "2026-09-01",
    fechaVencimiento: "2026-10-01",
    estado: "Pendiente",
    ocId: "oc1",
    ...over,
  };
}

describe("validarThreeWayMatch", () => {
  it("factura sin OC: válida y marcada como no aplicable", () => {
    const r = validarThreeWayMatch(factura({ ocId: undefined }), null);
    expect(r.valido).toBe(true);
    expect(r.severidadMaxima).toBe("ok");
  });

  it("OC referenciada que no existe: error", () => {
    const r = validarThreeWayMatch(factura(), null);
    expect(r.valido).toBe(false);
    expect(r.severidadMaxima).toBe("error");
  });

  it("OC anulada: error", () => {
    const r = validarThreeWayMatch(factura(), oc({ estado: "ANULADA" }));
    expect(r.valido).toBe(false);
  });

  it("OC completa, recibida y factura igual al total: ok", () => {
    const r = validarThreeWayMatch(factura(), oc());
    expect(r.valido).toBe(true);
    expect(r.severidadMaxima).toBe("ok");
    expect(r.montoOC).toBe(23800);
  });

  it("factura que excede la OC en más de 2%: error", () => {
    const r = validarThreeWayMatch(factura({ monto: 26000 }), oc());
    expect(r.valido).toBe(false);
    expect(r.issues.some((i) => i.dimension === "monto" && i.severity === "error")).toBe(true);
  });

  it("factura dentro de la tolerancia del 2%: no es error", () => {
    const r = validarThreeWayMatch(factura({ monto: 24000 }), oc());
    expect(r.valido).toBe(true);
  });

  it("nada recibido en bodega: error (la factura llega antes que la mercadería)", () => {
    const sinRecibir = oc({
      items: [
        item({ id: "i1", cantidadRecibidaAcumulada: 0 }),
        item({ id: "i2", cantidadRecibidaAcumulada: 0 }),
      ],
    });
    const r = validarThreeWayMatch(factura(), sinRecibir);
    expect(r.valido).toBe(false);
    expect(r.issues.some((i) => i.dimension === "cantidad" && i.severity === "error")).toBe(true);
  });

  it("recepción parcial con factura por lo recibido: advertencia, no error", () => {
    const parcial = oc({
      estado: "RECEPCIONADA_PARCIAL",
      items: [
        item({ id: "i1", cantidadRecibidaAcumulada: 10 }),
        item({ id: "i2", cantidadRecibidaAcumulada: 0 }),
      ],
    });
    // 10 × 1000 neto = 10.000 → 11.900 con IVA
    const r = validarThreeWayMatch(factura({ monto: 11900 }), parcial);
    expect(r.valido).toBe(true);
    expect(r.severidadMaxima).toBe("warning");
    expect(r.montoRecibido).toBe(11900);
  });

  it("recepción parcial pero factura por el total de la OC: error por exceder lo recibido", () => {
    const parcial = oc({
      estado: "RECEPCIONADA_PARCIAL",
      items: [
        item({ id: "i1", cantidadRecibidaAcumulada: 10 }),
        item({ id: "i2", cantidadRecibidaAcumulada: 0 }),
      ],
    });
    const r = validarThreeWayMatch(factura({ monto: 23800 }), parcial);
    expect(r.valido).toBe(false);
  });

  it("aplica el descuento del ítem al valorizar lo recibido", () => {
    const conDescuento = oc({
      items: [item({ id: "i1", descuento: 10, cantidadRecibidaAcumulada: 10 })],
      total: 10710, // 10×1000×0,9 = 9000 neto → 10.710 con IVA
    });
    const r = validarThreeWayMatch(factura({ monto: 10710 }), conDescuento);
    expect(r.valido).toBe(true);
    expect(r.montoRecibido).toBe(10710);
  });
});

describe("validarThreeWayMatchBatch", () => {
  it("resuelve la OC de cada factura por su ocId", () => {
    const mapa = new Map([["oc1", oc()]]);
    const res = validarThreeWayMatchBatch(
      [factura({ id: "a" }), factura({ id: "b", ocId: "inexistente" })],
      mapa,
    );
    expect(res.get("a")?.valido).toBe(true);
    expect(res.get("b")?.valido).toBe(false);
  });
});
