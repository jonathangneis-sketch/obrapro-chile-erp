/**
 * Tests de vencimiento y mora de cuentas por cobrar.
 *
 * El caso central que blindan: una cuenta por cobrar originada en un Estado de
 * Pago trae fecha de EMISIÓN, no de vencimiento. Tratarla como vencimiento
 * (el bug corregido el 07-ago-2026) hacía que apareciera en mora al día
 * siguiente de crearse.
 *
 * `hoy` se inyecta en todos los casos para que los tests no dependan de la
 * fecha en que se ejecuten.
 */

import { describe, it, expect } from "vitest";
import {
  calcularFechaVencimiento,
  calcularEstadoCobranza,
  calcularResumenCobranza,
  PLAZO_LEGAL_PAGO_DIAS,
  type FilaCobrable,
} from "../vencimientoCobranza";

const HOY = new Date(2026, 7, 7); // 07-ago-2026

describe("calcularFechaVencimiento", () => {
  it("suma el plazo legal de 30 días por defecto", () => {
    expect(calcularFechaVencimiento("2026-08-01")).toBe("2026-08-31");
  });

  it("respeta un plazo pactado distinto", () => {
    expect(calcularFechaVencimiento("2026-08-01", 60)).toBe("2026-09-30");
  });

  it("cruza correctamente el fin de mes", () => {
    expect(calcularFechaVencimiento("2026-01-31", 30)).toBe("2026-03-02");
  });

  it("devuelve null con fecha inválida en vez de una fecha inventada", () => {
    expect(calcularFechaVencimiento("")).toBeNull();
    expect(calcularFechaVencimiento("no-es-fecha")).toBeNull();
  });

  it("el plazo legal es 30 días (Ley 21.131)", () => {
    expect(PLAZO_LEGAL_PAGO_DIAS).toBe(30);
  });
});

describe("calcularEstadoCobranza", () => {
  it("un documento que vence en el futuro NO está vencido", () => {
    const e = calcularEstadoCobranza("2026-09-15", HOY);
    expect(e?.vencida).toBe(false);
    expect(e?.diasMora).toBe(0);
    expect(e?.diasParaVencer).toBe(39);
  });

  it("marca 'por_vencer' dentro de los 7 días previos", () => {
    expect(calcularEstadoCobranza("2026-08-12", HOY)?.severidad).toBe("por_vencer");
    expect(calcularEstadoCobranza("2026-09-30", HOY)?.severidad).toBe("vigente");
  });

  it("cuenta los días de mora de un documento vencido", () => {
    const e = calcularEstadoCobranza("2026-07-28", HOY);
    expect(e?.vencida).toBe(true);
    expect(e?.diasMora).toBe(10);
    expect(e?.severidad).toBe("vencida");
  });

  it("escala a 'critica' pasado el doble del plazo legal", () => {
    const e = calcularEstadoCobranza("2026-06-01", HOY);
    expect(e?.diasMora).toBe(67);
    expect(e?.severidad).toBe("critica");
  });

  it("el día exacto del vencimiento todavía no es mora", () => {
    const e = calcularEstadoCobranza("2026-08-07", HOY);
    expect(e?.vencida).toBe(false);
    expect(e?.diasMora).toBe(0);
  });

  it("devuelve null con fecha inválida", () => {
    expect(calcularEstadoCobranza("", HOY)).toBeNull();
  });
});

describe("calcularResumenCobranza — el bug corregido", () => {
  it("un EDP emitido HOY no aparece vencido (era el bug)", () => {
    const filas: FilaCobrable[] = [
      { monto: 5_000_000, cobrado: false, fechaEmision: "2026-08-07" },
    ];
    const r = calcularResumenCobranza(filas, HOY);
    expect(r.cantidadVencida).toBe(0);
    expect(r.montoVencido).toBe(0);
    expect(r.totalPorCobrar).toBe(5_000_000);
  });

  it("un EDP emitido hace 45 días SÍ está vencido (15 días de mora)", () => {
    const filas: FilaCobrable[] = [
      { monto: 5_000_000, cobrado: false, fechaEmision: "2026-06-23" },
    ];
    const r = calcularResumenCobranza(filas, HOY);
    expect(r.cantidadVencida).toBe(1);
    expect(r.montoVencido).toBe(5_000_000);
    expect(r.diasMoraMaximo).toBe(15);
  });

  it("prioriza el vencimiento explícito sobre la emisión", () => {
    const filas: FilaCobrable[] = [
      {
        monto: 1_000_000,
        cobrado: false,
        fechaEmision: "2026-01-01", // vencería hace mucho
        fechaVencimiento: "2026-12-31", // pero se pactó a diciembre
      },
    ];
    expect(calcularResumenCobranza(filas, HOY).cantidadVencida).toBe(0);
  });

  it("excluye los documentos ya cobrados", () => {
    const filas: FilaCobrable[] = [
      { monto: 3_000_000, cobrado: true, fechaEmision: "2026-01-01" },
      { monto: 2_000_000, cobrado: false, fechaEmision: "2026-08-01" },
    ];
    const r = calcularResumenCobranza(filas, HOY);
    expect(r.cantidadPendiente).toBe(1);
    expect(r.totalPorCobrar).toBe(2_000_000);
    expect(r.cantidadVencida).toBe(0);
  });

  it("acumula monto vencido y reporta la mora más alta", () => {
    const filas: FilaCobrable[] = [
      { monto: 1_000_000, cobrado: false, fechaEmision: "2026-06-01" }, // 37 días mora
      { monto: 2_000_000, cobrado: false, fechaEmision: "2026-06-20" }, // 18 días mora
      { monto: 4_000_000, cobrado: false, fechaEmision: "2026-08-05" }, // vigente
    ];
    const r = calcularResumenCobranza(filas, HOY);
    expect(r.cantidadVencida).toBe(2);
    expect(r.montoVencido).toBe(3_000_000);
    expect(r.diasMoraMaximo).toBe(37);
    expect(r.totalPorCobrar).toBe(7_000_000);
  });

  it("ignora filas sin ninguna fecha en vez de contarlas como vencidas", () => {
    const filas: FilaCobrable[] = [{ monto: 900_000, cobrado: false }];
    const r = calcularResumenCobranza(filas, HOY);
    expect(r.cantidadVencida).toBe(0);
    expect(r.totalPorCobrar).toBe(900_000);
  });
});
