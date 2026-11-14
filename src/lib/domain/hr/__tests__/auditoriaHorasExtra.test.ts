import { describe, it, expect } from "vitest";
import {
  auditarHorasExtraLiquidacion,
  auditarHorasExtraPeriodo,
  JORNADA_LEGAL_MINIMA,
} from "../auditoriaHorasExtra";
import { valorHoraOrdinaria } from "../costoManoObra";

const liq = (over: Record<string, unknown> = {}) => ({
  id: "l1",
  periodo: "2026-10",
  estado: "emitida" as const,
  trabajadorNombre: "Juan Perez",
  trabajadorRut: "12345678-5",
  sueldoBase: 900_000,
  horasExtrasMonto: 0,
  horasExtrasHoras: undefined as number | undefined,
  ...over,
});

describe("auditarHorasExtraLiquidacion", () => {
  it("sin horas extra no hay nada que auditar", () => {
    expect(auditarHorasExtraLiquidacion(liq()).estado).toBe("sin_horas_extra");
  });

  it("el ejemplo oficial: 900.000 a 42 h → hora extra 7.500; 10 horas = 75.000 es correcto", () => {
    const r = auditarHorasExtraLiquidacion(liq({ horasExtrasHoras: 10, horasExtrasMonto: 75_000 }));
    expect(r.estado).toBe("correcta");
    expect(r.montoLegalMinimo).toBe(75_000);
    expect(r.excedenteMinimo).toBe(0);
  });

  it("el error conocido (monto ×4) se marca sobrepagada, con razón ≈ 4 y el excedente", () => {
    const r = auditarHorasExtraLiquidacion(liq({ horasExtrasHoras: 10, horasExtrasMonto: 300_000 }));
    expect(r.estado).toBe("sobrepagada");
    expect(r.razon).toBe(4);
    expect(r.excedenteProbable).toBe(225_000);
    // incluso con la jornada más corta posible (40 h) el legal máximo es 78.750
    expect(r.montoLegalMaximo).toBe(78_750);
    expect(r.excedenteMinimo).toBe(300_000 - 78_750);
  });

  it("un monto que solo se explica por una jornada menor queda en 'revisar jornada', no sobrepagada", () => {
    // 10 h a jornada de 40 h → 78.750: sobre el de 42 h (75.000) pero legal si la jornada pactada era 40
    const r = auditarHorasExtraLiquidacion(liq({ horasExtrasHoras: 10, horasExtrasMonto: 78_750 }));
    expect(r.estado).toBe("revisar_jornada");
    expect(r.excedenteMinimo).toBe(0);
  });

  it("monto tecleado a mano sin horas registradas: no verificable (no se da por bueno)", () => {
    expect(auditarHorasExtraLiquidacion(liq({ horasExtrasMonto: 120_000 })).estado).toBe("no_verificable");
    expect(auditarHorasExtraLiquidacion(liq({ horasExtrasMonto: 120_000, horasExtrasHoras: 0 })).estado).toBe(
      "no_verificable",
    );
  });

  it("absorbe el redondeo al peso", () => {
    const exacto = Math.round(7 * valorHoraOrdinaria(850_000, 42) * 1.5);
    expect(
      auditarHorasExtraLiquidacion(liq({ sueldoBase: 850_000, horasExtrasHoras: 7, horasExtrasMonto: exacto + 1 })).estado,
    ).toBe("correcta");
  });

  it("usa el tope de jornada del período: en marzo de 2026 era 44 h", () => {
    const r = auditarHorasExtraLiquidacion(
      liq({ periodo: "2026-03", horasExtrasHoras: 10, horasExtrasMonto: 71_591 }),
    );
    // 900.000/30*28/(44*4)*1,5 = 7.159,09 por hora
    expect(r.montoLegalMinimo).toBe(71_591);
    expect(r.estado).toBe("correcta");
  });

  it("la jornada mínima legal es 40", () => {
    expect(JORNADA_LEGAL_MINIMA).toBe(40);
  });
});

describe("auditarHorasExtraPeriodo", () => {
  it("clasifica, ordena por excedente y suma los totales; ignora borradores", () => {
    const r = auditarHorasExtraPeriodo([
      liq({ id: "ok", horasExtrasHoras: 10, horasExtrasMonto: 75_000 }),
      liq({ id: "grande", horasExtrasHoras: 20, horasExtrasMonto: 600_000 }),
      liq({ id: "chica", horasExtrasHoras: 10, horasExtrasMonto: 300_000 }),
      liq({ id: "jornada", horasExtrasHoras: 10, horasExtrasMonto: 78_750 }),
      liq({ id: "manual", horasExtrasMonto: 50_000 }),
      liq({ id: "borrador", estado: "borrador", horasExtrasHoras: 10, horasExtrasMonto: 300_000 }),
      liq({ id: "sin" }),
    ]);
    expect(r.sobrepagadas.map((h) => h.liquidacionId)).toEqual(["grande", "chica"]);
    expect(r.revisarJornada.map((h) => h.liquidacionId)).toEqual(["jornada"]);
    expect(r.noVerificables.map((h) => h.liquidacionId)).toEqual(["manual"]);
    expect(r.totalExcedenteProbable).toBe(450_000 + 225_000);
    expect(r.totalExcedenteMinimo).toBe(600_000 - 157_500 + (300_000 - 78_750));
  });

  it("sin liquidaciones devuelve todo vacío", () => {
    expect(auditarHorasExtraPeriodo([])).toEqual({
      sobrepagadas: [],
      revisarJornada: [],
      noVerificables: [],
      totalExcedenteMinimo: 0,
      totalExcedenteProbable: 0,
    });
  });
});
