/**
 * Ley 21.122 (obra o faena): días por mes según la fecha de celebración del
 * contrato (DT, art. 23 transitorio) y UF del tope de 90 UF = último día del
 * mes anterior al pago (DT, mod. 07-10-2021). Fuentes en finiquitoCalculos.ts.
 */
import { describe, it, expect } from "vitest";
import {
  ESCALA_LEY_21122,
  calcularIndemnizacionObraFaena,
  diasPorMesObraFaena,
  fechaUFTopeFiniquito,
} from "../finiquitoCalculos";

describe("diasPorMesObraFaena — escala por fecha de contrato", () => {
  it.each([
    [new Date(2018, 11, 31), 0],
    [new Date(2019, 0, 1), 1],
    [new Date(2020, 5, 30), 1],
    [new Date(2020, 6, 1), 1.5],
    [new Date(2021, 5, 30), 1.5],
    [new Date(2021, 6, 1), 2],
    [new Date(2021, 11, 31), 2],
    [new Date(2022, 0, 1), 2.5],
    [new Date(2026, 11, 11), 2.5],
  ])("contrato del %s -> %f días por mes", (fecha, dias) => {
    expect(diasPorMesObraFaena(fecha)).toBe(dias);
  });

  it("fecha inválida: 0", () => {
    expect(diasPorMesObraFaena(new Date("no"))).toBe(0);
  });

  it("la escala está ordenada de la más reciente a la más antigua", () => {
    const t = ESCALA_LEY_21122.map((e) => e.desde.getTime());
    expect([...t].sort((a, b) => b - a)).toEqual(t);
  });
});

describe("calcularIndemnizacionObraFaena con la escala", () => {
  // 3 meses exactos, remuneración 900.000 (base/30 = 30.000), sin tope práctico.
  const UF = 40_000;
  const calc = (inicio: Date) =>
    calcularIndemnizacionObraFaena(900_000, inicio, new Date(inicio.getFullYear(), inicio.getMonth() + 3, inicio.getDate()), UF);

  it("2019: 1 día por mes", () => expect(calc(new Date(2019, 2, 1))).toBe(90_000));
  it("jul-2020: 1,5 días por mes", () => expect(calc(new Date(2020, 6, 1))).toBe(135_000));
  it("jul-2021: 2 días por mes", () => expect(calc(new Date(2021, 6, 1))).toBe(180_000));
  it("2022 en adelante: 2,5 días por mes", () => expect(calc(new Date(2026, 0, 1))).toBe(225_000));

  it("antes de 2019 no corresponde", () => {
    expect(calc(new Date(2018, 5, 1))).toBe(0);
  });

  it("menos de un mes no corresponde", () => {
    expect(calcularIndemnizacionObraFaena(900_000, new Date(2026, 0, 1), new Date(2026, 0, 20), UF)).toBe(0);
  });

  it("fracción mayor a 15 días suma un mes; exactamente 15 no", () => {
    const ini = new Date(2026, 0, 1);
    // 2 meses + 15 días: no suma. 2 meses + 16 días: suma.
    expect(calcularIndemnizacionObraFaena(900_000, ini, new Date(2026, 2, 16), UF)).toBe(150_000);
    expect(calcularIndemnizacionObraFaena(900_000, ini, new Date(2026, 2, 17), UF)).toBe(225_000);
  });

  it("aplica el tope de 90 UF a la base", () => {
    const r = calcularIndemnizacionObraFaena(10_000_000, new Date(2026, 0, 1), new Date(2026, 3, 1), UF);
    expect(r).toBe(Math.round((90 * UF / 30) * 2.5 * 3));
  });
});

describe("fechaUFTopeFiniquito — UF del último día del mes anterior al pago", () => {
  it("día normal", () => {
    expect(fechaUFTopeFiniquito("2026-12-11")).toBe("2026-11-30");
    expect(fechaUFTopeFiniquito("2026-05-31")).toBe("2026-04-30");
    expect(fechaUFTopeFiniquito("2026-03-01")).toBe("2026-02-28");
  });

  it("pago en enero: cae en diciembre del año anterior", () => {
    expect(fechaUFTopeFiniquito("2027-01-01")).toBe("2026-12-31");
    expect(fechaUFTopeFiniquito("2027-01-31")).toBe("2026-12-31");
  });

  it("marzo de año bisiesto: 29 de febrero", () => {
    expect(fechaUFTopeFiniquito("2028-03-15")).toBe("2028-02-29");
  });

  it("acepta timestamps y rechaza fechas inválidas", () => {
    expect(fechaUFTopeFiniquito("2026-12-11T10:00:00Z")).toBe("2026-11-30");
    expect(fechaUFTopeFiniquito("2026-02-30")).toBeNull();
    expect(fechaUFTopeFiniquito("2026-13-01")).toBeNull();
    expect(fechaUFTopeFiniquito("")).toBeNull();
    expect(fechaUFTopeFiniquito("hoy")).toBeNull();
  });
});
