import { describe, expect, it } from "vitest";
import { ingresosEdpEsperados, montoFlujoFactura } from "../flujoCajaCobros";
import {
  consolidarCuentasPorCobrar,
  contarCobrosVencidos,
  cuentaEdpACobranza,
  esFacturaEmitida,
  facturaACobranza,
  resumirFilasCobranza,
} from "../cxcConsolidada";

const HOY = new Date(2026, 11, 29);
const facturas = [
  { id: "f1", tipo: "Emitida", estado: "Pendiente", monto: 100, fechaVencimiento: "2026-12-28" },
  { id: "hoy", tipo: "Emitida", estado: "Pendiente", monto: 100, fechaVencimiento: "2026-12-29" },
  { id: "f2", tipo: "Emitida", estado: "Pagada", monto: 100, fechaVencimiento: "2026-01-01" },
  { id: "f3", tipo: "Emitida", estado: "Anulada", monto: 100, fechaVencimiento: "2026-01-01", edpId: "e3" },
  { id: "f4", tipo: "Recibida", estado: "Pendiente", monto: 100, fechaVencimiento: "2026-01-01" },
  { id: "f5", tipo: "Emitida exenta", estado: "Pendiente", monto: 100, fechaVencimiento: "2026-01-01", edpId: "e1" },
];
const cuentas = [
  { id: "c1", edpId: "e1", estadoCobranza: "pendiente", fechaEmisionCxC: "2026-01-01T12:00:00.000Z" }, // ya facturado
  { id: "c2", edpId: "e2", estadoCobranza: "pendiente", fechaEmisionCxC: "2026-11-01" }, // vencido (30 días)
  { id: "c3", edpId: "e3", estadoCobranza: "pendiente", fechaEmisionCxC: "2026-12-20" }, // en plazo
];

describe("contarCobrosVencidos", () => {
  it("cuenta facturas y EDP en mora: f1, f5 y c2", () => {
    expect(contarCobrosVencidos(facturas, cuentas, HOY)).toBe(3);
  });
  it("da la misma cifra que arma la pantalla de cuentas por cobrar", () => {
    // Misma composición que finanzas/cxc/page.tsx, con todas las cuentas (también las cobradas).
    const pantalla = consolidarCuentasPorCobrar(
      facturas.filter(esFacturaEmitida).map((f) => ({ ...facturaACobranza(f), origen: "Factura" as "Factura" | "EDP Proyecto" })),
      [...cuentas, { id: "c9", edpId: "e9", estadoCobranza: "cobrado", fechaEmisionCxC: "2026-01-01" }].map((c) => ({
        ...cuentaEdpACobranza(c),
        anulada: undefined,
        origen: "EDP Proyecto" as "Factura" | "EDP Proyecto",
      })) as never[],
    );
    expect(resumirFilasCobranza(pantalla, HOY).cantidadVencida).toBe(contarCobrosVencidos(facturas, cuentas, HOY));
  });
});

describe("retención de garantía en cuentas por cobrar", () => {
  // EDP N° 1 del recorrido: neto 3.505.500, total 4.171.545, retención 5 % del neto = 175.275.
  const edp = {
    id: "c1", edpId: "e1", estadoCobranza: "pendiente", fechaEmisionCxC: "2026-12-30",
    monto: 3_505_500, montoNeto: 3_505_500, montoTotal: 4_171_545,
    montoRetencionGarantia: 175_275, montoLiquidoAPagar: 3_996_270,
  };
  it("lo exigible es el líquido y calza con el flujo de caja", () => {
    const fila = cuentaEdpACobranza(edp);
    expect(fila).toMatchObject({ monto: 3_996_270, retencion: 175_275 });
    expect(resumirFilasCobranza([fila], HOY).totalPorCobrar).toBe(3_996_270);
    expect(ingresosEdpEsperados([edp], [])[0]).toMatchObject({ monto: fila.monto, retencion: fila.retencion });
  });
  it("la factura del EDP también se cobra por su líquido", () => {
    const f = { id: "f", tipo: "Emitida", estado: "Pendiente", monto: 4_171_545, montoRetencionGarantia: 175_275, montoLiquidoCobro: 3_996_270 };
    expect(facturaACobranza(f)).toMatchObject({ monto: montoFlujoFactura(f), retencion: 175_275 });
  });
  it("documentos antiguos sin retención cobran el total", () => {
    expect(cuentaEdpACobranza({ id: "c", montoTotal: 119, monto: 100 })).toMatchObject({ monto: 119, retencion: 0 });
    expect(facturaACobranza({ id: "f", monto: 119 })).toMatchObject({ monto: 119, retencion: 0 });
  });
});
