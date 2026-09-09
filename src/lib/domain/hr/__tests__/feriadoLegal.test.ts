import { describe, it, expect } from "vitest";
import {
  diasFeriadoDevengados,
  saldoFeriado,
  DIAS_FERIADO_ANUAL,
  TOPE_DIAS_ACUMULABLES,
} from "../feriadoLegal";

/** Suma `dias` días de calendario usando aritmética de milisegundos, para
 * construir tramos EXACTOS múltiplos de 30 días — evita que un test "exacto"
 * dependa de en qué mes cae la fecha (28/29/30/31 días). */
function masDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getTime() + dias * 86_400_000);
}

describe("diasFeriadoDevengados", () => {
  const ingreso = new Date(2024, 0, 1);

  it("devuelve 0 el mismo día de ingreso", () => {
    expect(diasFeriadoDevengados(ingreso, ingreso)).toBe(0);
  });

  it("devuelve 0 si la fecha de corte es anterior al ingreso", () => {
    expect(diasFeriadoDevengados(ingreso, masDias(ingreso, -10))).toBe(0);
  });

  it("devenga 1,25 días exactos a los 30 días de servicio", () => {
    expect(diasFeriadoDevengados(ingreso, masDias(ingreso, 30))).toBeCloseTo(1.25, 6);
  });

  it("devenga 15 días exactos a los 360 días (12 meses de 30 días)", () => {
    expect(diasFeriadoDevengados(ingreso, masDias(ingreso, 360))).toBeCloseTo(15, 6);
  });

  it("devenga 30 días exactos a los 720 días (24 meses)", () => {
    expect(diasFeriadoDevengados(ingreso, masDias(ingreso, 720))).toBeCloseTo(30, 6);
  });

  it("sigue devengando linealmente más allá de 3 años", () => {
    expect(diasFeriadoDevengados(ingreso, masDias(ingreso, 1080))).toBeCloseTo(45, 6);
  });
});

describe("saldoFeriado", () => {
  const ingreso = new Date(2024, 0, 1);

  it("sin días usados, disponibles == floor(devengados)", () => {
    const corte = masDias(ingreso, 360); // 15 días devengados exactos
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 0 });
    expect(saldo.disponibles).toBe(15);
    expect(saldo.excedeTopeLegal).toBe(false);
    expect(saldo.advertencia).toBeNull();
  });

  it("descuenta los días usados del devengo", () => {
    const corte = masDias(ingreso, 360);
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 5 });
    expect(saldo.disponibles).toBe(10);
  });

  it("nunca devuelve disponibles negativos, aunque se hayan usado más de los devengados", () => {
    const corte = masDias(ingreso, 30); // 1,25 devengados
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 100 });
    expect(saldo.disponibles).toBe(0);
  });

  it("diasUsados inválido (NaN/negativo) se trata como 0, no rompe el cálculo", () => {
    const corte = masDias(ingreso, 360);
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: NaN });
    expect(saldo.disponibles).toBe(15);
    const saldoNeg = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: -5 });
    expect(saldoNeg.disponibles).toBe(15);
  });

  it("no excede el tope legal con exactamente 2 períodos acumulados", () => {
    const corte = masDias(ingreso, 720); // 30 días devengados exactos
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 0 });
    expect(saldo.disponibles).toBe(TOPE_DIAS_ACUMULABLES);
    expect(saldo.excedeTopeLegal).toBe(false);
  });

  it("excede el tope legal (Art. 70) por sobre 2 períodos sin usar", () => {
    const corte = masDias(ingreso, 1080); // 45 días devengados exactos, 0 usados
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 0 });
    expect(saldo.disponibles).toBe(45);
    expect(saldo.excedeTopeLegal).toBe(true);
    expect(saldo.advertencia).toContain("Art. 70");
  });

  it("un trabajador que sí usa su feriado regularmente no excede el tope", () => {
    const corte = masDias(ingreso, 1080); // 45 días devengados
    const devengados = diasFeriadoDevengados(ingreso, corte);
    const saldo = saldoFeriado({
      fechaIngreso: ingreso,
      fechaCorte: corte,
      diasUsados: Math.floor(devengados) - 10, // le quedan 10 disponibles
    });
    expect(saldo.disponibles).toBe(10);
    expect(saldo.excedeTopeLegal).toBe(false);
  });

  it("periodosAcumulados se expresa en unidades de DIAS_FERIADO_ANUAL", () => {
    const corte = masDias(ingreso, 720);
    const saldo = saldoFeriado({ fechaIngreso: ingreso, fechaCorte: corte, diasUsados: 0 });
    expect(saldo.periodosAcumulados).toBeCloseTo(30 / DIAS_FERIADO_ANUAL, 6);
  });
});
