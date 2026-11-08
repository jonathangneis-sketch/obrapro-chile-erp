import { describe, expect, it } from "vitest";
import {
  agruparCubicacionParaPresupuesto,
  aLineaConciliable,
  conciliarCubicacionPresupuesto,
  normalizarUnidad,
  type LineaConciliable,
} from "../conciliacionCubicacion";
import type { LineaCubicacion } from "@/types/cubicacion";
import type { PartidaPresupuesto } from "../tipos";

const partida = (id: string, cantidad: number, unidad = "m2", pu = 10_000): PartidaPresupuesto => ({
  id,
  codigo: id.toUpperCase(),
  descripcion: `Partida ${id}`,
  unidad,
  cantidad,
  precioUnitario: pu,
  subtotal: cantidad * pu,
});
const linea = (id: string, partidaId: string, cantidadNeta: number, extra: Partial<LineaConciliable> = {}): LineaConciliable => ({
  id,
  partidaId,
  estado: "APROBADO",
  unidad: "m2",
  cantidadNeta,
  ...extra,
});

describe("normalizarUnidad", () => {
  it("unifica las formas de escribir una unidad", () => {
    expect(normalizarUnidad("M²")).toBe("m2");
    expect(normalizarUnidad(" mt2 ")).toBe("m2");
    expect(normalizarUnidad("ml")).toBe("m");
    expect(normalizarUnidad("c/u")).toBe("un");
    expect(normalizarUnidad("GLB")).toBe("gl");
  });
});

describe("conciliarCubicacionPresupuesto", () => {
  it("cuadra dentro de la tolerancia y valoriza la diferencia al PU", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 100)], [linea("l1", "a", 60), linea("l2", "a", 41)]);
    expect(r.filas[0].estado).toBe("CUADRA");
    expect(r.filas[0].cantidadAprobada).toBe(101);
    expect(r.filas[0].impacto).toBe(10_000);
  });

  it("clasifica sobre y bajo cubicado y suma faltante y sobrante", () => {
    const r = conciliarCubicacionPresupuesto(
      [partida("a", 100), partida("b", 100)],
      [linea("l1", "a", 120), linea("l2", "b", 90)],
    );
    expect(r.filas.map((f) => f.estado)).toEqual(["SOBRE_CUBICADO", "BAJO_CUBICADO"]);
    expect(r.resumen.faltante).toBe(200_000);
    expect(r.resumen.sobrante).toBe(100_000);
  });

  it("solo lo aprobado respalda cantidad; lo demás queda en proceso", () => {
    const r = conciliarCubicacionPresupuesto(
      [partida("a", 100)],
      [linea("l1", "a", 100, { estado: "EN_REVISION" }), linea("l2", "a", 50, { estado: "OBSOLETO" })],
    );
    expect(r.filas[0].estado).toBe("SIN_CUBICAR");
    expect(r.filas[0].cantidadEnProceso).toBe(100);
    expect(r.filas[0].impacto).toBe(0);
    expect(r.resumen.coberturaMonto).toBe(0);
  });

  it("ignora líneas eliminadas", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 100)], [linea("l1", "a", 100, { eliminada: true })]);
    expect(r.filas[0].estado).toBe("SIN_CUBICAR");
  });

  it("no suma líneas en otra unidad y lo informa", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 10, "m3")], [linea("l1", "a", 10, { unidad: "m2" })]);
    expect(r.filas[0].cantidadAprobada).toBe(0);
    expect(r.hallazgos.map((h) => h.tipo)).toEqual(["UNIDAD_INCOMPATIBLE"]);
  });

  it("acepta la misma unidad escrita distinto", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 10, "m³")], [linea("l1", "a", 10, { unidad: "m3" })]);
    expect(r.filas[0].estado).toBe("CUADRA");
    expect(r.hallazgos).toHaveLength(0);
  });

  it("informa líneas huérfanas sin asociarlas por texto", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 10)], [linea("l1", "zz", 10), linea("l2", "", 3)]);
    expect(r.hallazgos.filter((h) => h.tipo === "LINEA_HUERFANA")).toHaveLength(2);
    expect(r.filas[0].estado).toBe("SIN_CUBICAR");
  });

  it("detecta posible doble conteo por misma referencia planimétrica", () => {
    const r = conciliarCubicacionPresupuesto(
      [partida("a", 100)],
      [
        linea("l1", "a", 50, { referencia: "E-305·Rev.04·N5·M12" }),
        linea("l2", "a", 50, { referencia: "E-305·Rev.04·N5·M12" }),
        linea("l3", "a", 10, { referencia: "E-305·Rev.04·N5·M13" }),
      ],
    );
    const dc = r.hallazgos.filter((h) => h.tipo === "DOBLE_CONTEO");
    expect(dc).toHaveLength(1);
    expect(dc[0].lineaIds).toEqual(["l1", "l2"]);
  });

  it("rechaza cantidades no válidas", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 10)], [linea("l1", "a", -5), linea("l2", "a", Number.NaN)]);
    expect(r.hallazgos.filter((h) => h.tipo === "CANTIDAD_INVALIDA")).toHaveLength(2);
  });

  it("partida sin cantidad presupuestada no se clasifica como desviada", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 0)], [linea("l1", "a", 5)]);
    expect(r.filas[0].estado).toBe("SIN_CANTIDAD");
    expect(r.filas[0].diferenciaPct).toBeNull();
  });

  it("tolerancia configurable", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 100)], [linea("l1", "a", 104)], { tolerancia: 0.05 });
    expect(r.filas[0].estado).toBe("CUADRA");
  });

  it("cobertura por monto considera solo partidas con respaldo aprobado", () => {
    const r = conciliarCubicacionPresupuesto(
      [partida("a", 100, "m2", 30_000), partida("b", 100, "m2", 10_000)],
      [linea("l1", "a", 100)],
    );
    expect(r.resumen.coberturaMonto).toBeCloseTo(0.75, 6);
  });
});

describe("vínculo por claveCubicacion y descripción heredada", () => {
  it("asocia por claveCubicacion antes que por descripción", () => {
    const pA = { ...partida("p1", 10, "m3"), claveCubicacion: "hormigon_pilares" };
    const r = conciliarCubicacionPresupuesto([pA], [linea("l1", "hormigon_pilares", 10, { unidad: "m3" })]);
    expect(r.filas[0].estado).toBe("CUADRA");
  });
  it("acepta partidas antiguas cuya descripción es la clave", () => {
    const pA = { ...partida("p1", 10, "m3"), descripcion: "hormigon_pilares" };
    const r = conciliarCubicacionPresupuesto([pA], [linea("l1", "hormigon_pilares", 10, { unidad: "m3" })]);
    expect(r.filas[0].estado).toBe("CUADRA");
  });
  it("estadosQueRespaldan permite usar borradores cuando no hay flujo de aprobación", () => {
    const r = conciliarCubicacionPresupuesto([partida("a", 10)], [linea("l1", "a", 10, { estado: "BORRADOR" })], {
      estadosQueRespaldan: ["APROBADO", "BORRADOR"],
    });
    expect(r.filas[0].estado).toBe("CUADRA");
  });
});

describe("agruparCubicacionParaPresupuesto", () => {
  it("suma todas las líneas de una clave con la cantidad neta", () => {
    const r = agruparCubicacionParaPresupuesto([
      linea("l1", "hormigon_pilares", 2.5, { unidad: "m3" }),
      linea("l2", "hormigon_pilares", 1.25, { unidad: "m³" }),
      linea("l3", "moldaje", 40),
    ]);
    const pil = r.grupos.find((g) => g.clave === "hormigon_pilares");
    expect(pil?.cantidadNeta).toBe(3.75);
    expect(pil?.lineaIds).toEqual(["l1", "l2"]);
    expect(r.unidadesMixtas).toEqual([]);
  });
  it("no suma una clave con unidades mezcladas", () => {
    const r = agruparCubicacionParaPresupuesto([linea("l1", "x", 1, { unidad: "m3" }), linea("l2", "x", 1, { unidad: "m2" })]);
    expect(r.grupos).toHaveLength(0);
    expect(r.unidadesMixtas).toEqual(["x"]);
  });
  it("omite obsoletas, eliminadas y cantidades no válidas", () => {
    const r = agruparCubicacionParaPresupuesto([
      linea("l1", "x", 1, { estado: "OBSOLETO" }),
      linea("l2", "x", 1, { eliminada: true }),
      linea("l3", "x", Number.NaN),
    ]);
    expect(r.grupos).toHaveLength(0);
  });
});

describe("aLineaConciliable", () => {
  const base = {
    id: "c1",
    partidaId: "hormigon_pilares",
    estado: "BORRADOR",
    resultadoNeto: { unidadNormativa: "m3", cantidadNeta: 2, precision: 3, cantidadCompra: 2.1 },
  };
  it("usa la cantidad neta, no la de compra", () => {
    const l = aLineaConciliable({
      ...base,
      referencia: { documentoId: "DOC-CALC", revisionId: "REV-0", tagElemento: "ELEMENTO" },
    } as unknown as LineaCubicacion);
    expect(l.cantidadNeta).toBe(2);
    expect(l.referencia).toBeUndefined();
  });
  it("arma la clave de referencia solo con un plano real", () => {
    const l = aLineaConciliable({
      ...base,
      referencia: { documentoId: "E-305", revisionId: "Rev.04", ubicacionSnapshot: "Nivel 5", tagElemento: "P-12" },
    } as unknown as LineaCubicacion);
    expect(l.referencia).toBe("E-305·Rev.04·Nivel 5·P-12");
  });
});
