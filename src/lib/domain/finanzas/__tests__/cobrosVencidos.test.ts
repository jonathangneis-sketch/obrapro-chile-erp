import { describe, expect, it } from "vitest";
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
