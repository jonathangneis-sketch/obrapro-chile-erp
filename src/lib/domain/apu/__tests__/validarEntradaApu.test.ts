import { describe, expect, it } from "vitest";
import { validarEntradaApu, validarEntradaRecurso } from "../validarEntradaApu";

const linea = (extra: Record<string, unknown> = {}, recurso: Record<string, unknown> = {}) => ({
  id: "d1",
  rendimiento: 2,
  factorAjuste: 1.05,
  recurso: { recursoId: "r1", precioSnapshot: 1000, ...recurso },
  ...extra,
});

describe("validarEntradaApu", () => {
  it("acepta un cuerpo vacío y uno válido", () => {
    expect(validarEntradaApu({}).ok).toBe(true);
    expect(validarEntradaApu({ leyesSocialesPct: 0.45, detalles: [linea()] }).ok).toBe(true);
    expect(validarEntradaApu({ detalles: [linea({ rendimiento: 0 }, { precioSnapshot: 0 })] }).ok).toBe(true);
  });

  it.each([
    ["texto", "abc"],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["negativo", -0.1],
  ])("rechaza leyesSocialesPct %s", (_n, valor) => {
    const r = validarEntradaApu({ leyesSocialesPct: valor });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("leyesSocialesPct");
  });

  it("rechaza rendimiento inválido", () => {
    for (const v of ["x", -1, Number.NaN, undefined, null]) {
      const r = validarEntradaApu({ detalles: [linea({ rendimiento: v })] });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("rendimiento inválido");
    }
  });

  it("rechaza factorAjuste 0, negativo o no numérico", () => {
    for (const v of [0, -1, "1.05", Number.NaN]) {
      const r = validarEntradaApu({ detalles: [linea({ factorAjuste: v })] });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("factorAjuste inválido");
    }
  });

  it("rechaza precioSnapshot inválido o recurso ausente", () => {
    for (const v of ["1000", -5, Number.NaN, undefined]) {
      const r = validarEntradaApu({ detalles: [linea({}, { precioSnapshot: v })] });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("precioSnapshot inválido");
    }
    expect(validarEntradaApu({ detalles: [{ id: "d", rendimiento: 1, factorAjuste: 1 }] }).ok).toBe(false);
  });

  it("indica el número de línea y rechaza detalles que no son lista", () => {
    const r = validarEntradaApu({ detalles: [linea(), linea({ rendimiento: "z" })] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("detalle 2");
    expect(validarEntradaApu({ detalles: "x" }).ok).toBe(false);
    expect(validarEntradaApu({ detalles: [null] }).ok).toBe(false);
  });
});

describe("validarEntradaRecurso", () => {
  it("acepta precioBase válido o ausente", () => {
    expect(validarEntradaRecurso({ precioBase: 0 }).ok).toBe(true);
    expect(validarEntradaRecurso({ precioBase: 4800 }).ok).toBe(true);
    expect(validarEntradaRecurso({ descripcion: "x" }).ok).toBe(true);
  });

  it("rechaza precioBase texto, negativo, NaN o null", () => {
    for (const v of ["4800", -1, Number.NaN, Number.POSITIVE_INFINITY, null]) {
      const r = validarEntradaRecurso({ precioBase: v });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("precioBase inválido");
    }
  });
});
