import { describe, expect, it } from "vitest";
import { consolidarCuentasPorCobrar, contarCobrosVencidos, facturaACobranza } from "../cxcConsolidada";

describe("consolidarCuentasPorCobrar", () => {
  it("un EDP ya facturado no se cuenta dos veces: queda solo la factura", () => {
    const r = consolidarCuentasPorCobrar(
      [{ id: "f1", origen: "Factura", edpId: "e1" }],
      [
        { id: "c1", origen: "EDP Proyecto", edpId: "e1" },
        { id: "c2", origen: "EDP Proyecto", edpId: "e2" },
      ],
    );
    expect(r.map((x) => x.id)).toEqual(["f1", "c2"]);
  });

  it("si la factura del EDP se anula, la cuenta del EDP vuelve a quedar por cobrar", () => {
    const r = consolidarCuentasPorCobrar(
      [{ id: "f1", origen: "Factura", edpId: "e1", anulada: true }],
      [{ id: "c1", origen: "EDP Proyecto", edpId: "e1" }],
    );
    expect(r.map((x) => x.id)).toEqual(["c1"]);
  });

  it("una factura con DTE fallido o rechazado no es cobrable y no cubre al EDP", () => {
    for (const estadoDTE of ["error", "rechazado"]) {
      const f = facturaACobranza({ id: "f1", tipo: "Emitida", estado: "Pendiente", monto: 119_000, edpId: "e1", estadoDTE });
      expect(f.anulada).toBe(true);
      const r = consolidarCuentasPorCobrar(
        [{ id: f.id, origen: "Factura", edpId: f.edpId, anulada: f.anulada }],
        [{ id: "c1", origen: "EDP Proyecto", edpId: "e1" }],
      );
      expect(r.map((x) => x.id)).toEqual(["c1"]);
    }
    // Pendiente o aceptado por el SII: sí se cobra.
    expect(facturaACobranza({ id: "f2", estado: "Pendiente", estadoDTE: "pendiente" }).anulada).toBe(false);
    expect(facturaACobranza({ id: "f3", estado: "Pendiente", estadoDTE: "aceptado" }).anulada).toBe(false);
    expect(facturaACobranza({ id: "f4", estado: "Pendiente" }).anulada).toBe(false);
  });

  it("contarCobrosVencidos no cuenta facturas vencidas con DTE rechazado", () => {
    const hoy = new Date(2026, 11, 31);
    const vencida = { id: "f1", tipo: "Emitida", estado: "Pendiente", monto: 100_000, fechaVencimiento: "2026-10-01" };
    expect(contarCobrosVencidos([vencida], [], hoy)).toBe(1);
    expect(contarCobrosVencidos([{ ...vencida, estadoDTE: "rechazado" }], [], hoy)).toBe(0);
  });
});
