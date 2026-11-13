import { describe, it, expect } from "vitest";
import { costoDirectoDePartidas, costoPropioDesde, costoPropioDesdeCierre } from "../costo";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "../../../economia/defaults";
import type { ConfiguracionEconomica } from "../../../economia/tipos";

const p = (id: string, subtotal: number) => ({ id, codigo: id, descripcion: id, unidad: "m2", cantidad: 1, precioUnitario: subtotal, subtotal });

describe("costo propio desde presupuesto", () => {
  it("suma las partidas y cuenta las inválidas", () => {
    const r = costoDirectoDePartidas([p("a", 1000), p("b", 2500.4), p("c", Number.NaN), p("d", -5)]);
    expect(r).toEqual({ costoDirecto: 3500, partidas: 2, invalidas: 2 });
  });

  it("cae a cantidad × precio si falta el subtotal", () => {
    const sin = { ...p("x", 0), subtotal: Number.NaN, cantidad: 4, precioUnitario: 250 };
    expect(costoDirectoDePartidas([sin]).costoDirecto).toBe(1000);
  });

  it("aplica GG e imprevistos sobre el costo directo, sin utilidad", () => {
    expect(costoPropioDesde(1_000_000, 12, 3).costoPropio).toBe(1_150_000);
    expect(costoPropioDesde(1_000_000, 0, 0).costoPropio).toBe(1_000_000);
  });

  it("rechaza sin costo directo o con porcentajes inválidos", () => {
    expect(costoPropioDesde(0, 10, 2).error).toBe("SIN_COSTO_DIRECTO");
    expect(costoPropioDesde(100, -1, 2).error).toBe("PORCENTAJE_INVALIDO");
    expect(costoPropioDesde(100, 10, Number.NaN).error).toBe("PORCENTAJE_INVALIDO");
    expect(costoPropioDesde(100, 101, 0).error).toBe("PORCENTAJE_INVALIDO");
  });

  describe("desde la configuración económica", () => {
    const base: ConfiguracionEconomica = { ...CONFIGURACION_ECONOMICA_DEFAULT, actualizadoPor: "u1" };

    it("sin desglose: GG + imprevistos, sin utilidad ni costos indirectos", () => {
      const r = costoPropioDesdeCierre(1_000_000, base);
      expect(r.detalle).toEqual({ costoDirecto: 1_000_000, costosIndirectos: 0, gastosGenerales: 120_000, imprevistos: 30_000 });
      expect(r.costoPropio).toBe(1_150_000);
      expect(r.configuracion).toEqual({ version: 1, ambito: "global" });
    });

    it("con desglose: costos indirectos y gastos generales por separado", () => {
      const cfg: ConfiguracionEconomica = {
        ...base,
        desgloseIndirectosYGG: [
          { id: "a", grupo: "indirectos_obra", descripcion: "Jefe de obra", modo: "global", monto: 50_000, cantidad: 1 },
          { id: "b", grupo: "gg_oficina_central", descripcion: "Oficina", modo: "pct_cd", pct: 5 },
        ],
      };
      const r = costoPropioDesdeCierre(1_000_000, cfg);
      expect(r.detalle?.costosIndirectos).toBe(50_000);
      expect(r.detalle?.gastosGenerales).toBe(50_000);
      expect(r.costoPropio).toBe(1_000_000 + 50_000 + 50_000 + 30_000);
    });

    it("excluye la utilidad aunque la configuración la tenga", () => {
      const r = costoPropioDesdeCierre(1_000_000, { ...base, utilidad: { pct: 40, base: "CD" } });
      expect(r.costoPropio).toBe(1_150_000);
    });

    it("marca la configuración semilla del sistema", () => {
      expect(costoPropioDesdeCierre(1_000_000, CONFIGURACION_ECONOMICA_DEFAULT).esSemilla).toBe(true);
      expect(costoPropioDesdeCierre(1_000_000, base).esSemilla).toBe(false);
    });

    it("rechaza sin costo directo o con configuración inválida", () => {
      expect(costoPropioDesdeCierre(0, base).error).toBe("SIN_COSTO_DIRECTO");
      expect(costoPropioDesdeCierre(1_000, { ...base, ivaPct: 7 }).error).toBe("CONFIGURACION_INVALIDA");
    });
  });
});
