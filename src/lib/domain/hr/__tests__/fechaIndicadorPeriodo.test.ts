import { describe, it, expect } from "vitest";
import {
  formatFechaISO,
  ultimoDiaDelPeriodo,
  fechaCorteDelPeriodo,
} from "../fechaIndicadorPeriodo";

describe("formatFechaISO", () => {
  it("formatea una fecha UTC como YYYY-MM-DD", () => {
    expect(formatFechaISO(new Date(Date.UTC(2026, 8, 16)))).toBe("2026-09-16");
  });

  it("rellena con ceros mes y día de un dígito", () => {
    expect(formatFechaISO(new Date(Date.UTC(2026, 0, 5)))).toBe("2026-01-05");
  });
});

describe("ultimoDiaDelPeriodo", () => {
  it("resuelve el último día de un mes de 31 días", () => {
    expect(formatFechaISO(ultimoDiaDelPeriodo("2026-08"))).toBe("2026-08-31");
  });

  it("resuelve el último día de un mes de 30 días", () => {
    expect(formatFechaISO(ultimoDiaDelPeriodo("2026-09"))).toBe("2026-09-30");
  });

  it("resuelve el último día de febrero en año bisiesto (2028)", () => {
    expect(formatFechaISO(ultimoDiaDelPeriodo("2028-02"))).toBe("2028-02-29");
  });

  it("resuelve el último día de febrero en año no bisiesto (2026)", () => {
    expect(formatFechaISO(ultimoDiaDelPeriodo("2026-02"))).toBe("2026-02-28");
  });

  it("resuelve diciembre sin saltar de año", () => {
    expect(formatFechaISO(ultimoDiaDelPeriodo("2026-12"))).toBe("2026-12-31");
  });
});

describe("fechaCorteDelPeriodo", () => {
  it("es equivalente a formatFechaISO(ultimoDiaDelPeriodo(periodo))", () => {
    expect(fechaCorteDelPeriodo("2026-09")).toBe(
      formatFechaISO(ultimoDiaDelPeriodo("2026-09")),
    );
  });
});
