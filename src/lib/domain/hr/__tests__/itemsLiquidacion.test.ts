/**
 * Tests — Ítems configurables de haberes/descuentos y su adaptador de
 * retrocompatibilidad hacia liquidaciones con el esquema fijo anterior.
 */
import { describe, it, expect } from "vitest";
import {
  sumarItemsPorTipo,
  sumarHaberesImponibles,
  sumarHaberesNoImponibles,
  sumarDescuentosAdicionales,
  adaptarLegacyAItemsNoImponibles,
  adaptarLegacyAItemsDescuentos,
  resolverItemsNoImponibles,
  resolverItemsDescuentos,
  type ItemLiquidacion,
} from "../itemsLiquidacion";

const items: ItemLiquidacion[] = [
  { id: "1", concepto: "Bono término de obra", tipo: "haber_imponible", monto: 100_000 },
  { id: "2", concepto: "Asignación terreno peligroso", tipo: "haber_imponible", monto: 50_000 },
  { id: "3", concepto: "Viáticos", tipo: "haber_no_imponible", monto: 30_000 },
  { id: "4", concepto: "Anticipo del 2026-08-01", tipo: "descuento", monto: 80_000 },
];

describe("sumarItemsPorTipo / helpers específicos", () => {
  it("suma solo los items del tipo pedido", () => {
    expect(sumarItemsPorTipo(items, "haber_imponible")).toBe(150_000);
    expect(sumarHaberesImponibles(items)).toBe(150_000);
    expect(sumarHaberesNoImponibles(items)).toBe(30_000);
    expect(sumarDescuentosAdicionales(items)).toBe(80_000);
  });

  it("retorna 0 para un arreglo vacío", () => {
    expect(sumarHaberesImponibles([])).toBe(0);
  });

  it("ignora montos negativos (dato corrupto, nunca resta)", () => {
    const conNegativo: ItemLiquidacion[] = [{ id: "x", concepto: "Error", tipo: "descuento", monto: -1000 }];
    expect(sumarDescuentosAdicionales(conNegativo)).toBe(0);
  });
});

describe("adaptarLegacyAItemsNoImponibles", () => {
  it("reconstruye un item por cada campo fijo con monto > 0", () => {
    const out = adaptarLegacyAItemsNoImponibles({
      asignacionMovilizacion: 20_000,
      asignacionColacion: 15_000,
      viaticos: 10_000,
    });
    expect(out).toHaveLength(3);
    expect(out.map((i) => i.concepto)).toEqual([
      "Asignación de Movilización",
      "Asignación de Colación",
      "Viáticos",
    ]);
    expect(out.every((i) => i.tipo === "haber_no_imponible")).toBe(true);
  });

  it("omite los campos en 0 o ausentes", () => {
    expect(adaptarLegacyAItemsNoImponibles({})).toEqual([]);
    expect(adaptarLegacyAItemsNoImponibles({ asignacionMovilizacion: 0, viaticos: 0 })).toEqual([]);
  });
});

describe("adaptarLegacyAItemsDescuentos", () => {
  it("reconstruye un único item cuando otrosDescuentos > 0", () => {
    const out = adaptarLegacyAItemsDescuentos({ otrosDescuentos: 25_000 });
    expect(out).toHaveLength(1);
    expect(out[0].monto).toBe(25_000);
    expect(out[0].tipo).toBe("descuento");
  });

  it("retorna vacío cuando no hay otrosDescuentos", () => {
    expect(adaptarLegacyAItemsDescuentos({})).toEqual([]);
    expect(adaptarLegacyAItemsDescuentos({ otrosDescuentos: 0 })).toEqual([]);
  });
});

describe("resolverItemsNoImponibles / resolverItemsDescuentos (punto único de lectura)", () => {
  it("prioriza los items propios del esquema nuevo si existen", () => {
    const propios: ItemLiquidacion[] = [{ id: "a", concepto: "Bono especial", tipo: "haber_no_imponible", monto: 5000 }];
    const out = resolverItemsNoImponibles({ itemsHaberesNoImponibles: propios, asignacionMovilizacion: 20_000 });
    expect(out).toBe(propios);
  });

  it("reconstruye desde los campos legacy cuando no hay items propios", () => {
    const out = resolverItemsNoImponibles({ asignacionMovilizacion: 20_000, viaticos: 0, asignacionColacion: 0 });
    expect(out).toHaveLength(1);
    expect(out[0].concepto).toBe("Asignación de Movilización");
  });

  it("reconstruye desde legacy cuando itemsHaberesNoImponibles viene vacío (no solo ausente)", () => {
    const out = resolverItemsNoImponibles({ itemsHaberesNoImponibles: [], asignacionMovilizacion: 10_000 });
    expect(out).toHaveLength(1);
  });

  it("resolverItemsDescuentos sigue la misma regla", () => {
    const propios: ItemLiquidacion[] = [{ id: "d1", concepto: "Anticipo", tipo: "descuento", monto: 10_000 }];
    expect(resolverItemsDescuentos({ itemsDescuentosAdicionales: propios, otrosDescuentos: 5000 })).toBe(propios);
    expect(resolverItemsDescuentos({ otrosDescuentos: 5000 })[0].monto).toBe(5000);
    expect(resolverItemsDescuentos({})).toEqual([]);
  });
});
