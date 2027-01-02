import { describe, expect, it } from "vitest";
import { facturaNoCobrable, ingresosEdpEsperados, montoFlujoFactura } from "../flujoCajaCobros";
import { evaluarCobro, montoEsperadoCobro } from "../cobroEdp";
import { resumenFacturasVencidas } from "../cobranza";
import { edpToCxc } from "../edpToCxc";

describe("flujo de caja: factura de EDP entra por el líquido (sin retención de garantía)", () => {
  it("usa montoLiquidoCobro cuando existe", () => {
    expect(montoFlujoFactura({ tipo: "Emitida", monto: 1_190_000, montoLiquidoCobro: 1_130_500, montoRetencionGarantia: 59_500 })).toBe(1_130_500);
  });
  it("sin líquido pero con retención: total menos retención", () => {
    expect(montoFlujoFactura({ tipo: "Emitida", monto: 1_190_000, montoRetencionGarantia: 59_500 })).toBe(1_130_500);
  });
  it("factura antigua sin datos de retención: el total, como antes", () => {
    expect(montoFlujoFactura({ tipo: "Emitida", monto: 500_000 })).toBe(500_000);
  });
  it("una recibida (pago) no se toca", () => {
    expect(montoFlujoFactura({ tipo: "Recibida", monto: 700_000, montoRetencionGarantia: 70_000 })).toBe(700_000);
  });
});

describe("flujo de caja: EDP aprobados sin facturar son ingreso esperado", () => {
  const cuenta = (o: Record<string, unknown> = {}) => ({ id: "edp_p1_e1", edpId: "e1", numeroEdp: 3, nombreCorto: "Obra Norte", montoTotal: 1_190_000, estadoCobranza: "pendiente", ...o });

  it("aparece, rotulado como EDP, sin fecha si no existe (no se inventa)", () => {
    const r = ingresosEdpEsperados([cuenta()], []);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ referencia: "EDP N°3", monto: 1_190_000, fecha: null, retencion: 0 });
  });
  it("resta la retención cuando el dato existe", () => {
    const r = ingresosEdpEsperados([cuenta({ montoRetencionGarantia: 59_500 })], []);
    expect(r[0]).toMatchObject({ monto: 1_130_500, retencion: 59_500 });
    const r2 = ingresosEdpEsperados([cuenta({ montoLiquidoAPagar: 1_100_000 })], []);
    expect(r2[0]).toMatchObject({ monto: 1_100_000, retencion: 90_000 });
  });
  it("usa la fecha estimada solo si es una fecha real", () => {
    expect(ingresosEdpEsperados([cuenta({ fechaPagoEstimada: "2026-12-30" })], [])[0].fecha).toBe("2026-12-30");
    expect(ingresosEdpEsperados([cuenta({ fechaPagoEstimada: "mañana" })], [])[0].fecha).toBeNull();
  });
  it("no duplica: un EDP con factura vigente se cuenta por la factura; una anulada no lo cubre", () => {
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Pendiente" }])).toHaveLength(0);
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Pagada" }])).toHaveLength(0);
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Anulada" }])).toHaveLength(1);
  });
  it("una factura con DTE fallido o rechazado no cubre al EDP (sigue como ingreso esperado)", () => {
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Pendiente", estadoDTE: "error" }])).toHaveLength(1);
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Pendiente", estadoDTE: "rechazado" }])).toHaveLength(1);
    expect(ingresosEdpEsperados([cuenta()], [{ edpId: "e1", estado: "Pendiente", estadoDTE: "aceptado" }])).toHaveLength(0);
    expect(facturaNoCobrable({ estado: "Pendiente", estadoDTE: "pendiente" })).toBe(false);
    expect(facturaNoCobrable({ estado: "Anulada" })).toBe(true);
  });
  it("lo ya cobrado no entra", () => {
    expect(ingresosEdpEsperados([cuenta({ estadoCobranza: "cobrado" })], [])).toHaveLength(0);
  });
  it("los documentos antiguos (solo `monto`) se siguen leyendo", () => {
    const r = ingresosEdpEsperados([{ id: "x", monto: 300_000 }], []);
    expect(r[0]).toMatchObject({ monto: 300_000, referencia: "EDP", entidad: "Proyecto sin nombre" });
  });
  it("edpToCxc guarda retención y líquido para el flujo, y no los inventa si faltan", () => {
    const con = edpToCxc({ id: "e1", proyectoId: "p1", monto: 1, montoTotal: 1_190_000, montoRetencionGarantia: 59_500, montoLiquidoAPagar: 1_130_500 }, "m");
    expect(con).toMatchObject({ montoRetencionGarantia: 59_500, montoLiquidoAPagar: 1_130_500 });
    const sin = edpToCxc({ id: "e1", proyectoId: "p1", monto: 1 }, "m");
    expect(sin).not.toHaveProperty("montoRetencionGarantia");
    expect(sin).not.toHaveProperty("montoLiquidoAPagar");
  });
});

describe("cobro completo o parcial", () => {
  it("monto esperado: líquido > total-retención > líquido del EDP > total", () => {
    expect(montoEsperadoCobro({ montoLiquidoCobro: 95, monto: 100, montoRetencionGarantia: 5 })).toBe(95);
    expect(montoEsperadoCobro({ monto: 100, montoRetencionGarantia: 5 })).toBe(95);
    expect(montoEsperadoCobro({ monto: 100, edpMontoLiquidoAPagar: 90 })).toBe(90);
    expect(montoEsperadoCobro({ monto: 100 })).toBe(100);
  });
  it("evaluarCobro: sin monto es completo; menor al esperado es parcial; tolera $1", () => {
    expect(evaluarCobro(950_000)).toEqual({ completo: true, saldoPendiente: 0 });
    expect(evaluarCobro(950_000, 949_999).completo).toBe(true);
    expect(evaluarCobro(950_000, 500_000)).toEqual({ completo: false, saldoPendiente: 450_000 });
  });
});

describe("cobranza: facturas emitidas vencidas", () => {
  const hoy = "2026-12-16";
  it("cuenta solo emitidas pendientes ya vencidas, por el líquido, y da el mayor atraso", () => {
    const r = resumenFacturasVencidas(
      [
        { tipo: "Emitida", estado: "Pendiente", monto: 1_000_000, montoLiquidoCobro: 950_000, fechaVencimiento: "2026-12-01" },
        { tipo: "Emitida (Venta)", estado: "Pendiente", monto: 200_000, fechaVencimiento: "2026-12-15" },
        { tipo: "Emitida", estado: "Pendiente", monto: 999, fechaVencimiento: "2026-12-16" }, // vence hoy: no
        { tipo: "Emitida", estado: "Pagada", monto: 999, fechaVencimiento: "2026-01-01" },
        { tipo: "Emitida", estado: "Anulada", monto: 999, fechaVencimiento: "2026-01-01" },
        { tipo: "Recibida", estado: "Pendiente", monto: 999, fechaVencimiento: "2026-01-01" },
        { tipo: "Emitida", estado: "Pendiente", monto: 999, fechaVencimiento: "sin fecha" },
        { tipo: "Emitida", estado: "Pendiente", monto: 999, fechaVencimiento: "2026-01-01", esProyectado: true },
      ],
      hoy,
    );
    expect(r).toEqual({ cantidad: 2, monto: 1_150_000, diasMayorAtraso: 15 });
  });
  it("sin vencidas, cantidad 0", () => {
    expect(resumenFacturasVencidas([], hoy).cantidad).toBe(0);
  });
});
