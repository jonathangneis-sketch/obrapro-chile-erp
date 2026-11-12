/**
 * Tests — Horas extraordinarias (Art. 30-32 CT). Valores esperados
 * calculados a mano y verificados contra un script Node independiente antes
 * de fijarlos en el test, siguiendo el criterio de previredIndicadores.test.ts.
 */
import { describe, it, expect } from "vitest";
import {
  calcularHorasExtra,
  TOPE_HORAS_EXTRA_DIARIO,
} from "../horasExtraCalculos";
import { RECARGO_HORA_EXTRA } from "../costoManoObra";

const JORNADA_TEST = 42;

describe("calcularHorasExtra", () => {
  it("calcula el valor hora ordinaria y extra desde el sueldo base y la jornada", () => {
    // DT: (1.000.000 / 30) × 28 ÷ (42 × 4) = 5.555,555...
    const r = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 10,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    expect(r.valorHoraOrdinaria).toBeCloseTo(5555.56, 1);
    expect(r.valorHoraExtra).toBeCloseTo(8333.33, 1);
    expect(r.monto).toBe(83_333);
  });

  it("usa el recargo legal de 50% (Art. 32 CT) sobre la hora ordinaria", () => {
    const r = calcularHorasExtra({
      sueldoBase: 900_000,
      horasExtras: 1,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    expect(r.valorHoraExtra).toBeCloseTo(
      r.valorHoraOrdinaria * (1 + RECARGO_HORA_EXTRA),
      6,
    );
  });

  it("respeta una jornada semanal distinta a la ordinaria (jornada parcial)", () => {
    const jornada44 = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 1,
      jornadaSemanalHoras: 44,
    });
    const jornada42 = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 1,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    // Jornada más larga → valor hora menor (mismo sueldo repartido en más horas).
    expect(jornada44.valorHoraOrdinaria).toBeLessThan(
      jornada42.valorHoraOrdinaria,
    );
  });

  it("no rechaza horas sobre el tope legal, pero las señala con excedeTopeLegal", () => {
    const r = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 15,
      diasTrabajados: 5,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    // Tope: 2h × 5 días = 10h. 15h > 10h.
    expect(r.topeHorasPeriodo).toBe(TOPE_HORAS_EXTRA_DIARIO * 5);
    expect(r.excedeTopeLegal).toBe(true);
    expect(r.horasExtras).toBe(15); // no recorta las horas
    expect(r.monto).toBeGreaterThan(0);
  });

  it("no marca alerta cuando las horas están dentro del tope legal del periodo", () => {
    const r = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 10,
      diasTrabajados: 30,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    expect(r.topeHorasPeriodo).toBe(60);
    expect(r.excedeTopeLegal).toBe(false);
  });

  it("retorna monto 0 si no hay horas extraordinarias", () => {
    const r = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: 0,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    expect(r.monto).toBe(0);
    expect(r.horasExtras).toBe(0);
  });

  it("retorna monto 0 si el sueldo base es 0 o negativo, sin lanzar", () => {
    expect(
      calcularHorasExtra({
        sueldoBase: 0,
        horasExtras: 10,
        jornadaSemanalHoras: JORNADA_TEST,
      }).monto,
    ).toBe(0);
    expect(
      calcularHorasExtra({
        sueldoBase: -100,
        horasExtras: 10,
        jornadaSemanalHoras: JORNADA_TEST,
      }).monto,
    ).toBe(0);
  });

  it("ignora horas extraordinarias negativas (dato corrupto, nunca resta)", () => {
    const r = calcularHorasExtra({
      sueldoBase: 1_000_000,
      horasExtras: -5,
      jornadaSemanalHoras: JORNADA_TEST,
    });
    expect(r.horasExtras).toBe(0);
    expect(r.monto).toBe(0);
  });
});
