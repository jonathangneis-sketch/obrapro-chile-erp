import { describe, expect, it } from "vitest";
import { casiIgual, extraerNumeros, numeroApareceEnTexto, parsearNumeroChileno } from "../numeros";

describe("parsearNumeroChileno", () => {
  it.each([
    ["1.500.000", 1_500_000],
    ["1.500", 1500],
    ["12.345.678", 12_345_678],
    ["1,5", 1.5],
    ["0,5", 0.5],
    ["0.5", 0.5],
    ["2.25", 2.25],
    ["12.345,67", 12_345.67],
    ["120", 120],
    ["  30 ", 30],
    ["-3,5", -3.5],
  ])("%s → %s", (txt, esperado) => {
    expect(parsearNumeroChileno(txt)).toBe(esperado);
  });

  it.each(["", "abc", "1,2,3", "1.2.3.4", "1.5.000,5", "$100", "1,", ",5", "1e5"])("rechaza %j", (txt) => {
    expect(parsearNumeroChileno(txt)).toBeNull();
  });
});

describe("extraerNumeros / numeroApareceEnTexto", () => {
  const t = "Se aplicará una multa de 5 por mil del monto del contrato (1.500 UF), con tope de 10% y 0,5 por día, 120 días.";
  it("extrae las cifras en orden", () => {
    expect(extraerNumeros(t)).toEqual([5, 1500, 10, 0.5, 120]);
  });
  it("no toma el punto final de la oración como decimal", () => {
    expect(extraerNumeros("el plazo es de 60 días. Luego 30.")).toEqual([60, 30]);
  });
  it("reconoce solo lo que dice el texto: 1.500 no es 15", () => {
    expect(numeroApareceEnTexto(1500, t)).toBe(true);
    expect(numeroApareceEnTexto(15, t)).toBe(false);
    expect(numeroApareceEnTexto(50, t)).toBe(false);
    expect(numeroApareceEnTexto(0.5, t)).toBe(true);
  });
  it("casiIgual tolera ruido de coma flotante pero no diferencias reales", () => {
    expect(casiIgual(0.1 + 0.2, 0.3)).toBe(true);
    expect(casiIgual(0.3, 0.31)).toBe(false);
  });
});
