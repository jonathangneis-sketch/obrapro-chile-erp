import { describe, it, expect } from "vitest";
import {
  DIAS_RETROCESO_MAXIMO,
  diasDeAtraso,
  esDatoDesactualizado,
  esDatoDelDiaExacto,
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

describe("dato desactualizado (último valor conocido)", () => {
  it("retrocede hasta 15 días", () => expect(DIAS_RETROCESO_MAXIMO).toBe(15));
  it("diasDeAtraso cuenta días de calendario y nunca es negativo", () => {
    expect(diasDeAtraso("2026-12-09", "2026-12-04")).toBe(5);
    expect(diasDeAtraso("2026-12-09", "2026-12-09")).toBe(0);
    expect(diasDeAtraso("2026-12-01", "2026-12-09")).toBe(0);
  });
  it("tolera 1 día de atraso; más que eso es desactualizado", () => {
    expect(esDatoDesactualizado("2026-12-09", "2026-12-09")).toBe(false);
    expect(esDatoDesactualizado("2026-12-09", "2026-12-08")).toBe(false);
    expect(esDatoDesactualizado("2026-12-09", "2026-12-07")).toBe(true);
  });
  it("un documento de la fecha exacta (p. ej. anticipado) no es desactualizado; uno anterior de varios días sí", () => {
    // El cron guarda la UF de 2026-12-31 el 10-dic con `anticipado: true`: al pedir esa fecha se lee ese documento.
    expect(esDatoDesactualizado("2026-12-31", "2026-12-31")).toBe(false);
    // Sin ese documento, retroceder hasta el último valor conocido sigue marcándose desactualizado.
    expect(esDatoDesactualizado("2026-12-31", "2026-12-10")).toBe(true);
  });
  it("un dato de otro mes cuenta como desactualizado (la UTM cambia cada mes)", () => {
    expect(esDatoDesactualizado("2026-12-01", "2026-11-30")).toBe(true);
  });
  it("sin fecha de dato es desactualizado", () => {
    expect(esDatoDesactualizado("2026-12-09", null)).toBe(true);
    expect(esDatoDesactualizado("2026-12-09", undefined)).toBe(true);
  });
});

describe("esDatoDelDiaExacto (Previred: sin tolerancia)", () => {
  it("solo la fecha idéntica cuenta; un día antes, que esDatoDesactualizado tolera, no", () => {
    expect(esDatoDelDiaExacto("2026-10-31", "2026-10-31")).toBe(true);
    expect(esDatoDelDiaExacto("2026-10-31", "2026-10-30")).toBe(false);
    expect(esDatoDesactualizado("2026-10-31", "2026-10-30")).toBe(false);
    expect(esDatoDelDiaExacto("2026-10-31", "2026-11-01")).toBe(false);
  });
  it("sin fecha de dato o con formato raro, nunca", () => {
    expect(esDatoDelDiaExacto("2026-10-31", null)).toBe(false);
    expect(esDatoDelDiaExacto("2026-10-31", undefined)).toBe(false);
    expect(esDatoDelDiaExacto("2026-10-31", "")).toBe(false);
    expect(esDatoDelDiaExacto("x", "x")).toBe(false);
  });
});
