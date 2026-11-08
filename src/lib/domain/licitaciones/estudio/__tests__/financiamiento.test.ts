import { describe, it, expect } from "vitest";
import { avanceMensual, evaluarFinanciamiento, validarSupuestos, type SupuestosFinanciamiento } from "../financiamiento";

const base: SupuestosFinanciamiento = {
  precioNeto: 1_200_000,
  costoPropio: 1_000_000,
  plazoMeses: 4,
  curva: "LINEAL",
  anticipoPct: 0,
  retencionPct: 0,
  mesesLiberacionRetencion: 0,
  diasPago: 30,
  garantiaFielCumplimientoPct: 0,
  mesesGarantiaPostObra: 0,
  costoGarantiaAnualPct: 0,
  tasaFinanciamientoAnualPct: 0,
};

describe("avanceMensual", () => {
  it("suma 1 en ambas curvas y la S concentra el gasto al medio", () => {
    for (const c of ["LINEAL", "EN_S"] as const) {
      expect(avanceMensual(6, c).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    }
    const s = avanceMensual(4, "EN_S");
    expect(s[0]).toBeLessThan(s[1]);
    expect(s[3]).toBeLessThan(s[2]);
    expect(avanceMensual(4, "LINEAL")).toEqual([0.25, 0.25, 0.25, 0.25]);
  });
});

describe("evaluarFinanciamiento", () => {
  it("sin anticipo ni retención el déficit es un mes de gasto y la utilidad es precio − costo", () => {
    const r = evaluarFinanciamiento(base);
    // Gasto 250.000 al mes; se cobra 300.000 un mes después: el mes 1 queda en −250.000 y el 2 en −200.000.
    expect(r.errores).toEqual([]);
    expect(r.capitalDeTrabajo).toBe(250_000);
    expect(r.mesDelPico).toBe(1);
    expect(r.utilidadNeta).toBe(200_000);
    expect(r.flujo[r.flujo.length - 1].acumulado).toBe(200_000);
    expect(r.flujo).toHaveLength(6); // meses 0..5 (plazo 4 + 1 de pago)
  });

  it("el anticipo reduce el capital de trabajo y se devuelve vía amortización", () => {
    const sin = evaluarFinanciamiento(base);
    const con = evaluarFinanciamiento({ ...base, anticipoPct: 20 });
    expect(con.capitalDeTrabajo).toBeLessThan(sin.capitalDeTrabajo);
    expect(con.flujo[con.flujo.length - 1].acumulado).toBe(sin.flujo[sin.flujo.length - 1].acumulado); // el total cobrado es el mismo
  });

  it("la retención profundiza y alarga el déficit, y la devolución llega al final", () => {
    const sin = evaluarFinanciamiento(base);
    const r = evaluarFinanciamiento({ ...base, retencionPct: 10, mesesLiberacionRetencion: 2 });
    expect(r.flujo[4].acumulado).toBeLessThan(sin.flujo[4].acumulado); // −190.000 contra −100.000
    expect(r.flujo[4].acumulado).toBe(-190_000);
    expect(r.flujo).toHaveLength(8); // 0..7
    expect(r.flujo[7].cobro).toBe(120_000); // 10 % de 1.200.000
    expect(r.flujo[r.flujo.length - 1].acumulado).toBe(200_000);
  });

  it("un pago más lento aumenta el capital de trabajo", () => {
    const lento = evaluarFinanciamiento({ ...base, diasPago: 90 });
    expect(lento.capitalDeTrabajo).toBeGreaterThan(evaluarFinanciamiento(base).capitalDeTrabajo);
  });

  it("calcula el costo de financiamiento y de garantías y la utilidad neta", () => {
    const r = evaluarFinanciamiento({
      ...base,
      tasaFinanciamientoAnualPct: 12, // 1 % mensual
      garantiaFielCumplimientoPct: 10,
      mesesGarantiaPostObra: 8, // 12 meses de vigencia en total
      costoGarantiaAnualPct: 2,
    });
    // Déficit acumulado: mes1 −250.000, mes2 −200.000, mes3 −150.000, mes4 −100.000, mes5 +200.000 (no cuenta)
    expect(r.costoFinanciamiento).toBe(7_000); // (250+200+150+100) mil × 1 %
    expect(r.montoGarantia).toBe(120_000);
    expect(r.costoGarantias).toBe(2_400); // 120.000 × 2 % × 12/12
    expect(r.utilidadNeta).toBe(200_000 - 7_000 - 2_400);
    expect(r.margenNetoPct).toBeCloseTo(((200_000 - 9_400) / 1_200_000) * 100, 9);
  });

  it("compara con la liquidez disponible", () => {
    expect(evaluarFinanciamiento({ ...base, liquidezDisponible: 300_000 }).cubiertoPorLiquidez).toBe(true);
    const corto = evaluarFinanciamiento({ ...base, liquidezDisponible: 100_000 });
    expect(corto.cubiertoPorLiquidez).toBe(false);
    expect(corto.faltaLiquidez).toBe(150_000);
    expect(evaluarFinanciamiento(base).cubiertoPorLiquidez).toBeNull();
  });

  it("rechaza supuestos inválidos sin calcular", () => {
    expect(validarSupuestos({ ...base, plazoMeses: 0 })).not.toEqual([]);
    expect(evaluarFinanciamiento({ ...base, anticipoPct: 120 }).flujo).toEqual([]);
    expect(evaluarFinanciamiento({ ...base, precioNeto: 0 }).errores[0]).toMatch(/precio/);
    expect(evaluarFinanciamiento({ ...base, plazoMeses: 2.5 }).errores.length).toBeGreaterThan(0);
  });
});
