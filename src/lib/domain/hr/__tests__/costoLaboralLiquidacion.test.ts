import { describe, expect, it } from "vitest";
import {
  SIN_PROYECTO_ID,
  debeEstimarCostoDeAsistencia,
  estimacionesARetirar,
  montosDeLiquidacion,
  planificarAjustesLedger,
  repartirCostoLiquidacion,
  ultimoDiaDelPeriodo,
  unirDestinos,
} from "../costoLaboralLiquidacion";
import type { LiquidacionSueldo } from "../remuneracionesTypes";

const presente = (partidaId?: string, proyectoId?: string) => ({ estado: "presente", partidaId, proyectoId });

describe("repartirCostoLiquidacion", () => {
  it("sin asistencia: todo el costo a la obra del trabajador, sin partida inventada", () => {
    expect(repartirCostoLiquidacion({ costoTotal: 1_000_000, proyectoLiquidacion: "p1", dias: [] })).toEqual([
      { obraId: "p1", monto: 1_000_000 },
    ]);
  });

  it("sin asistencia y sin proyecto: destino explícito «sin_proyecto»", () => {
    expect(repartirCostoLiquidacion({ costoTotal: 500_000, dias: [] })).toEqual([
      { obraId: SIN_PROYECTO_ID, monto: 500_000 },
    ]);
  });

  it("reparte por días presentes entre partidas y suma exactamente el costo", () => {
    const dias = [presente("A"), presente("A"), presente("B")];
    const r = repartirCostoLiquidacion({ costoTotal: 1_000_000, proyectoLiquidacion: "p1", dias });
    expect(r.reduce((s, d) => s + d.monto, 0)).toBe(1_000_000);
    expect(r.find((d) => d.partidaId === "A")!.monto).toBe(666_667);
    expect(r.find((d) => d.partidaId === "B")!.monto).toBe(333_333);
  });

  it("los días presentes sin partida van a la obra sin partida", () => {
    const r = repartirCostoLiquidacion({
      costoTotal: 1_000,
      proyectoLiquidacion: "p1",
      dias: [presente("A"), presente(undefined)],
    });
    expect(r).toEqual([
      { obraId: "p1", partidaId: "A", monto: 500 },
      { obraId: "p1", partidaId: undefined, monto: 500 },
    ]);
  });

  it("ausencias, licencias y vacaciones no pesan en el reparto", () => {
    const r = repartirCostoLiquidacion({
      costoTotal: 900,
      proyectoLiquidacion: "p1",
      dias: [presente("A"), { estado: "ausente", partidaId: "B" }, { estado: "licencia", partidaId: "B" }],
    });
    expect(r).toEqual([{ obraId: "p1", partidaId: "A", monto: 900 }]);
  });

  it("respeta el proyecto donde se imputó cada día (trabajó en dos obras)", () => {
    const r = repartirCostoLiquidacion({
      costoTotal: 1_000,
      proyectoLiquidacion: "p1",
      dias: [presente("A", "p1"), presente("Z", "p2")],
    });
    expect(r.map((d) => `${d.obraId}/${d.partidaId}/${d.monto}`).sort()).toEqual(["p1/A/500", "p2/Z/500"]);
  });

  it("costo cero o inválido no reparte nada", () => {
    expect(repartirCostoLiquidacion({ costoTotal: 0, dias: [] })).toEqual([]);
    expect(repartirCostoLiquidacion({ costoTotal: Number.NaN, dias: [] })).toEqual([]);
  });

  it("sin proyecto de ningún tipo, las partidas no aplican", () => {
    const r = repartirCostoLiquidacion({ costoTotal: 100, dias: [presente("A")] });
    expect(r).toEqual([{ obraId: SIN_PROYECTO_ID, partidaId: undefined, monto: 100 }]);
  });
});

describe("planificarAjustesLedger (idempotencia)", () => {
  const objetivo = [{ obraId: "p1", partidaId: "A", monto: 1_000 }];

  it("primera vez: un asiento por destino", () => {
    expect(planificarAjustesLedger([], objetivo)).toEqual([{ obraId: "p1", partidaId: "A", delta: 1_000 }]);
  });

  it("repetir con el mismo costo no escribe nada", () => {
    expect(planificarAjustesLedger([{ obraId: "p1", partidaId: "A", neto: 1_000 }], objetivo)).toEqual([]);
  });

  it("si el costo sube o baja, solo se escribe la diferencia", () => {
    expect(planificarAjustesLedger([{ obraId: "p1", partidaId: "A", neto: 800 }], objetivo)).toEqual([
      { obraId: "p1", partidaId: "A", delta: 200 },
    ]);
    expect(planificarAjustesLedger([{ obraId: "p1", partidaId: "A", neto: 1_500 }], objetivo)).toEqual([
      { obraId: "p1", partidaId: "A", delta: -500 },
    ]);
  });

  it("un asiento antiguo en la partida inexistente «mo_general» se compensa y el costo pasa al destino correcto", () => {
    const r = planificarAjustesLedger([{ obraId: "p1", partidaId: "mo_general", neto: 1_000 }], objetivo);
    expect(r).toContainEqual({ obraId: "p1", partidaId: "mo_general", delta: -1_000 });
    expect(r).toContainEqual({ obraId: "p1", partidaId: "A", delta: 1_000 });
  });

  it("varias entradas del mismo destino se suman con su signo", () => {
    const r = planificarAjustesLedger(
      [
        { obraId: "p1", partidaId: "A", neto: 1_000 },
        { obraId: "p1", partidaId: "A", neto: -200 },
      ],
      objetivo,
    );
    expect(r).toEqual([{ obraId: "p1", partidaId: "A", delta: 200 }]);
  });
});

describe("estimacionesARetirar (la liquidación manda)", () => {
  it("retira lo estimado por asistencia, por partida", () => {
    const r = estimacionesARetirar([
      { ref: "d1", obraId: "p1", partidaId: "A", costoImputado: 40_000, reemplazado: false },
      { ref: "d2", obraId: "p1", partidaId: "A", costoImputado: 40_000, reemplazado: false },
      { ref: "d3", obraId: "p1", partidaId: "B", costoImputado: 10_000, reemplazado: false },
    ]);
    expect(r.total).toBe(90_000);
    expect(r.porPartida).toEqual([
      { obraId: "p1", partidaId: "A", monto: 80_000 },
      { obraId: "p1", partidaId: "B", monto: 10_000 },
    ]);
  });

  it("lo ya reemplazado o sin costo no se vuelve a retirar (no resta dos veces)", () => {
    const r = estimacionesARetirar([
      { ref: "d1", obraId: "p1", partidaId: "A", costoImputado: 40_000, reemplazado: true },
      { ref: "d2", obraId: "p1", partidaId: "A", costoImputado: 0, reemplazado: false },
    ]);
    expect(r).toEqual({ porPartida: [], refs: [], total: 0 });
  });
});

describe("debeEstimarCostoDeAsistencia", () => {
  it("estima solo mientras el mes no tiene liquidación", () => {
    expect(debeEstimarCostoDeAsistencia({ previoReemplazado: false, liquidacionExiste: false })).toBe(true);
    expect(debeEstimarCostoDeAsistencia({ previoReemplazado: false, liquidacionExiste: true })).toBe(false);
    expect(debeEstimarCostoDeAsistencia({ previoReemplazado: true, liquidacionExiste: false })).toBe(false);
  });
});

describe("utilidades", () => {
  it("último día del período, incluso febrero bisiesto y diciembre", () => {
    expect(ultimoDiaDelPeriodo("2026-11")).toBe("2026-11-30");
    expect(ultimoDiaDelPeriodo("2028-02")).toBe("2028-02-29");
    expect(ultimoDiaDelPeriodo("2026-12")).toBe("2026-12-31");
    expect(() => ultimoDiaDelPeriodo("2026-1")).toThrow();
  });

  it("unirDestinos junta los repetidos", () => {
    expect(
      unirDestinos([
        { obraId: "p1", monto: 10 },
        { obraId: "p1", monto: 5 },
      ]),
    ).toEqual([{ obraId: "p1", monto: 15 }]);
  });

  it("montos de liquidación: costo sin doble SIS, líquido y Previred", () => {
    const m = montosDeLiquidacion({
      periodo: "2026-11",
      totalHaberes: 1_000_000,
      alcanceLiquido: 800_000,
      descuentoAFP: { monto: 100_000 },
      descuentoSalud: { monto: 70_000 },
      descuentoSeguroCesantia: 6_000,
      costoEmpleador: { sis: 10_000, mutual: 9_000, afcEmpleador: 24_000, ccaf: 0, reformaPrevisional: { total: 35_000 }, costoTotalEmpleador: 1_078_000 },
    } as unknown as LiquidacionSueldo);
    expect(m).toEqual({ costoEmpresa: 1_068_000, liquido: 800_000, previredTrabajador: 176_000, previredEmpleador: 68_000 });
  });

  it("liquidación antigua sin costo empleador: usa el total de haberes", () => {
    const m = montosDeLiquidacion({ periodo: "2026-03", totalHaberes: 900_000, alcanceLiquido: 700_000 } as unknown as LiquidacionSueldo);
    expect(m.costoEmpresa).toBe(900_000);
  });
});
