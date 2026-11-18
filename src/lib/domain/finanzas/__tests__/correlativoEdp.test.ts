import { describe, expect, it } from "vitest";
import { mayorNumeroEdp, siguienteNumeroEdp } from "../correlativoEdp";

describe("mayorNumeroEdp", () => {
  it("sin EDP devuelve 0", () => {
    expect(mayorNumeroEdp([])).toBe(0);
    expect(mayorNumeroEdp([undefined, null])).toBe(0);
  });

  it("toma el mayor entero positivo e ignora lo que no es un número de EDP", () => {
    expect(mayorNumeroEdp([3, 7, 5])).toBe(7);
    expect(mayorNumeroEdp([3, undefined, "9", null, -2, 2.5, NaN, "x", "", {}, 4])).toBe(9);
  });
});

describe("siguienteNumeroEdp", () => {
  const casos: [string, { ultimo?: unknown } | null | undefined, number, number][] = [
    // descripción, contador, mayor existente -> siguiente
    ["obra nueva: sin contador ni EDP", null, 0, 1],
    ["contador ausente (undefined)", undefined, 0, 1],
    ["siembra desde el mayor existente cuando no hay contador", null, 7, 8],
    ["contador al día: ultimo + 1", { ultimo: 4 }, 4, 5],
    ["contador atrasado respecto de los EDP existentes: no repite un número usado", { ultimo: 2 }, 5, 6],
    ["contador adelantado (hueco por un EDP borrado): no reutiliza números", { ultimo: 9 }, 5, 10],
    ["contador corrupto se ignora y manda el mayor existente", { ultimo: "abc" }, 3, 4],
    ["contador negativo se ignora", { ultimo: -5 }, 0, 1],
    ["contador decimal se ignora", { ultimo: 2.5 }, 1, 2],
    ["mayor existente inválido se ignora y manda el contador", { ultimo: 3 }, NaN, 4],
  ];
  it.each(casos)("%s", (_nombre, contador, mayor, esperado) => {
    expect(siguienteNumeroEdp(contador, mayor)).toBe(esperado);
  });
});
