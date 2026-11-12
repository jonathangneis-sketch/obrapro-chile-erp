import { describe, expect, it } from "vitest";
import { consolidarCuentasPorCobrar } from "../cxcConsolidada";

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
});
