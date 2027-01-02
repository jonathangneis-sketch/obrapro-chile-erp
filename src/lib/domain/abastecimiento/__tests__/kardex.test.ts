import { describe, expect, it } from "vitest";
import { KARDEX_MAX_MOVIMIENTOS, filasKardex, kardexTruncado } from "../kardex";

const mov = (tipo: "ENTRADA" | "SALIDA" | "AJUSTE", ms: number) => ({
  fecha: { toMillis: () => ms } as never,
  itemNombre: "Cemento",
  tipo,
  cantidad: 5,
  stockAnterior: 10,
  stockResultante: 15,
  responsableNombre: "Ana",
});

describe("filasKardex", () => {
  it("usa la etiqueta del tipo (un ajuste ya no sale como «Salida») y ordena del más nuevo al más antiguo", () => {
    const filas = filasKardex([mov("ENTRADA", 1), mov("AJUSTE", 3), mov("SALIDA", 2)], () => "f");
    expect(filas.map((f) => f[2])).toEqual(["Ajuste", "Salida", "Entrada"]);
  });
});

describe("kardexTruncado", () => {
  it("avisa cuando la lectura llegó al tope", () => {
    expect(kardexTruncado(KARDEX_MAX_MOVIMIENTOS)).toBe(true);
    expect(kardexTruncado(120)).toBe(false);
  });
});
