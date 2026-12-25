import { describe, it, expect } from "vitest";
import { montoEsperadoCobro, evaluarCobro } from "../cobroEdp";

describe("montoEsperadoCobro — el IVA forma parte de lo que el mandante paga", () => {
  it("cuenta por cobrar de un EDP: neto en `monto`, total en `montoTotal` → se espera el TOTAL", () => {
    // EDP neto $100M, IVA $19M, sin retención: el mandante transfiere $119M.
    expect(montoEsperadoCobro({ monto: 100_000_000, montoTotal: 119_000_000 })).toBe(119_000_000);
  });

  it("descuenta la retención de garantía del TOTAL (no del neto)", () => {
    expect(
      montoEsperadoCobro({
        monto: 100_000_000,
        montoTotal: 119_000_000,
        montoRetencionGarantia: 5_000_000,
      }),
    ).toBe(114_000_000);
  });

  it("el líquido del documento sigue mandando sobre todo lo demás", () => {
    expect(
      montoEsperadoCobro({ montoLiquidoCobro: 114_000_000, monto: 100_000_000, montoTotal: 119_000_000 }),
    ).toBe(114_000_000);
  });

  it("un documento antiguo que solo trae `monto` cobra ese monto, como antes", () => {
    expect(montoEsperadoCobro({ monto: 50_000 })).toBe(50_000);
    expect(montoEsperadoCobro({ monto: 50_000, montoRetencionGarantia: 5_000 })).toBe(45_000);
  });

  it("un abono sin IVA ya NO se considera cobro completo", () => {
    const esperado = montoEsperadoCobro({ monto: 100_000_000, montoTotal: 119_000_000 });
    const r = evaluarCobro(esperado, 100_000_000);
    expect(r.completo).toBe(false);
    expect(r.saldoPendiente).toBe(19_000_000);
  });
});
