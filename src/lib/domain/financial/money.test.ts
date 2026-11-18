import { describe, it, expect } from "vitest";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { desglosarBruto, ivaDesdeNeto, calcularSubtotal } from "./money";
import { IvaCalculator } from "@/lib/compliance/chile/tributario/IvaCalculator";
import { Money } from "@/lib/finance/domain/value-objects/Money";
import { calcularTotales } from "@/lib/services/sii/dteXml";
import { netoDesdeTotal } from "@/lib/services/sii/proveedores/mapeo";

describe("IVA unificado", () => {
  it("desglosarBruto cierra exacto (53 -> 45 + 8, no 9)", () => {
    expect(desglosarBruto(53)).toEqual({ neto: 45, iva: 8 });
  });
  it("ivaDesdeNeto usa IVA_TASA", () => {
    expect(ivaDesdeNeto(100_000)).toBe(Math.round(100_000 * IVA_TASA));
  });
  it("boleta (dteXml) coincide con desglosarBruto para muchos brutos", () => {
    for (let b = 1; b <= 3000; b++) {
      const t = calcularTotales(39, [{ nombre: "x", cantidad: 1, precioUnitario: b } as never]);
      const d = desglosarBruto(b);
      expect([t.neto, t.iva, t.total]).toEqual([d.neto, d.iva, b]);
    }
  });
  it("netoDesdeTotal mantiene neto base de desglosarBruto cuando no hay total exacto", () => {
    const r = netoDesdeTotal(3);
    expect(r.exacto).toBe(false);
    expect(r.neto).toBe(desglosarBruto(3).neto);
  });
  it("IvaCalculator usa IVA_TASA", () => {
    const { net, tax } = IvaCalculator.extractFromGross(new Money(119_000, "CLP"));
    expect(Math.round(net.amount)).toBe(Math.round(119_000 / (1 + IVA_TASA)));
    expect(tax).toBeDefined();
  });
  it("calcularSubtotal redondea a peso entero", () => {
    expect(calcularSubtotal(12.6, 185_000)).toBe(2_331_000);
    expect(calcularSubtotal(0.1, 0.2)).toBe(0);
  });
});
